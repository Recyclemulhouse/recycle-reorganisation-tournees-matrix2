import { sendIncidentEmail } from "./sendEmail";
import { sql } from "../app/lib/db";

const IMMEDIATE_TYPES = new Set(["deborde"]);
const RECURRENT_TYPES = new Set(["trop_lourd", "hyper_lourd", "vide", "etablissement_ferme"]);
const SUPPORTED_TYPES = new Set([...IMMEDIATE_TYPES, ...RECURRENT_TYPES]);

/** Messages par défaut adaptés au type d'incident — destinés au CLIENT */
const MESSAGES_PAR_TYPE: Record<string, string> = {
  deborde: `Bonjour,\n\nLors de nos collectes dans votre établissement, nous avons constaté à plusieurs reprises que les seaux débordaient. Nous vous rappelons que cela engendre des risques sanitaires et complique le travail de notre collecteur.\n\nNous pourrions adapter le nombre de seaux mis à votre disposition pour faciliter votre gestion des biodéchets.\n\nAuriez-vous un moment pour échanger par téléphone sur ce sujet ?\n\nCordialement,\nL'équipe Recycle`,

  trop_lourd: `Bonjour,\n\nLors de nos collectes dans votre établissement, nous avons constaté à plusieurs reprises que les seaux étaient trop lourds. Nous vous rappelons que cela engendre des risques pour la santé de notre collecteur.\n\nNous pourrions adapter le nombre de seaux mis à votre disposition afin de mieux répartir le poids et faciliter votre gestion.\n\nAuriez-vous un moment pour échanger par téléphone sur ce sujet ?\n\nCordialement,\nL'équipe Recycle`,

  hyper_lourd: `Bonjour,\n\nLors de nos collectes dans votre établissement, nous avons constaté à plusieurs reprises que les seaux étaient excessivement lourds. Cette situation présente un risque important pour la santé de notre collecteur et ne peut pas perdurer.\n\nNous vous proposons d'adapter le nombre de seaux mis à votre disposition afin de mieux répartir le poids.\n\nPourriez-vous nous contacter rapidement pour que nous trouvions ensemble une solution ?\n\nCordialement,\nL'équipe Recycle`,

  vide: `Bonjour,\n\nLors de nos passages dans votre établissement, nous avons constaté à plusieurs reprises que les seaux étaient vides. Afin d'optimiser nos tournées de collecte, nous souhaiterions faire le point avec vous sur vos besoins actuels.\n\nSerait-il possible d'échanger par téléphone pour adapter la fréquence de collecte si nécessaire ?\n\nCordialement,\nL'équipe Recycle`,

  etablissement_ferme: `Bonjour,\n\nLors de nos passages dans votre établissement, nous avons constaté à plusieurs reprises que celui-ci était fermé aux horaires de collecte prévus. Ces passages sans collecte perturbent l'organisation de nos tournées.\n\nPourriez-vous nous communiquer vos horaires d'ouverture actualisés afin que nous puissions adapter notre planning en conséquence ?\n\nCordialement,\nL'équipe Recycle`,
};

const LABELS_TYPE: Record<string, string> = {
  deborde: "seaux débordants",
  trop_lourd: "seaux trop lourds",
  hyper_lourd: "seaux excessivement lourds",
  vide: "seaux vides",
  etablissement_ferme: "établissement fermé",
};

function shouldCreatePending(type: string, count: number) {
  if (IMMEDIATE_TYPES.has(type)) {
    return count > 0;
  }
  if (RECURRENT_TYPES.has(type)) {
    return count % 3 === 0 && count > 0;
  }
  return false;
}

export async function enregistrerIncidentEtMettreEnAttente(params: {
  entrepriseId: string;
  collecteurId: string;
  tourneeId?: string | null;
  type: string;
  commentaire?: string | null;
}) {
  const { entrepriseId, collecteurId, tourneeId, type, commentaire } = params;
  const incidentType = type?.trim();

  if (!incidentType || incidentType === "rien") {
    return { skipped: true, reason: "no_type" };
  }

  if (!SUPPORTED_TYPES.has(incidentType)) {
    return { skipped: true, reason: "unsupported_type" };
  }

  if (tourneeId) {
    const existing = await sql`
      SELECT id
      FROM incident_entreprise
      WHERE entreprise = ${entrepriseId} AND tournee_id = ${tourneeId} AND type = ${incidentType}
        LIMIT 1
    `;

    if (existing.rows.length > 0) {
      return { skipped: true, reason: "duplicate" };
    }
  }

  const inserted = await sql`
    INSERT INTO incident_entreprise (entreprise, collecteur_id, type, commentaire, tournee_id)
    VALUES (${entrepriseId}, ${collecteurId}, ${incidentType}, ${commentaire || ""}, ${tourneeId || null})
      RETURNING id
  `;

  const incidentId = inserted.rows[0]?.id;

  const result = await sql`
    SELECT COUNT(*)::int AS count
    FROM incident_entreprise
    WHERE entreprise = ${entrepriseId}
      AND type = ${incidentType}
      AND created_at >= NOW() - INTERVAL '3 months'
  `;

  const count = result.rows[0]?.count ?? 0;
  if (incidentId && shouldCreatePending(incidentType, count)) {
    await sql`
      UPDATE incident_entreprise
      SET notify_status = 'en_attente',
          notify_created_at = NOW()
      WHERE id = ${incidentId}
    `;
    return { count, pending: true, incidentId };
  }

  return { count, pending: false, incidentId };
}

function escapeHtml(value: string) {
  return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
}

export async function approuverEnvoiIncident(incidentId: string, customMessage?: string) {
  const incidentResult = await sql`
    SELECT ie.id, ie.entreprise, ie.type, ie.notify_status, e.raison_sociale, e.email_principal
    FROM incident_entreprise ie
           JOIN entreprise e ON e.entreprise = ie.entreprise
    WHERE ie.id = ${incidentId}
      LIMIT 1
  `;

  const incident = incidentResult.rows[0];
  if (!incident) {
    return { sent: false, reason: "not_found" };
  }

  if (incident.notify_status !== "en_attente") {
    return { sent: false, reason: "not_pending" };
  }

  const managerResult = await sql`
    SELECT id, email, name
    FROM users
    WHERE role = 'gestionnaire'
    ORDER BY id ASC
      LIMIT 1
  `;

  const manager = managerResult.rows[0];
  const managerEmail = manager?.email || "";
  const clientEmail = incident.email_principal || "";
  const nom = incident.raison_sociale || "Entreprise";
  const incidentType = incident.type as string;

  if (!clientEmail) {
    await sql`
      UPDATE incident_entreprise
      SET notify_error = 'Email principal manquant',
          notify_status = 'en_attente'
      WHERE id = ${incidentId}
    `;
    return { sent: false, reason: "missing_client_email" };
  }

  const to = managerEmail ? `${clientEmail},${managerEmail}` : clientEmail;
  const labelType = LABELS_TYPE[incidentType] || incidentType;
  const sujet = `Recycle — Constat de collecte (${labelType}) — ${nom}`;

  const message = (customMessage || "").trim() || MESSAGES_PAR_TYPE[incidentType] || MESSAGES_PAR_TYPE["trop_lourd"]!;
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br />");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px; color: #333;">
      <div style="border-bottom: 3px solid #166534; padding-bottom: 12px; margin-bottom: 20px;">
        <h2 style="color: #166534; margin: 0; font-size: 18px;">Recycle — Collecte de biodéchets</h2>
      </div>
      <p style="line-height: 1.6; font-size: 14px;">${safeMessage}</p>
      <div style="margin-top: 24px; padding-top: 12px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280;">
        Ce message est envoyé automatiquement suite à un constat récurrent de notre équipe de collecte.
      </div>
    </div>
  `;

  try {
    await sendIncidentEmail(to, sujet, html);

    const logMessage = `Email envoyé à ${nom} (${clientEmail}) — incident "${labelType}" — ${new Date().toLocaleDateString("fr-FR")}`;

    await sql`
      UPDATE incident_entreprise
      SET notify_status = 'envoye',
          notify_sent_at = NOW(),
          notify_actor_id = ${manager?.id || null},
          notify_log_message = ${logMessage},
          notify_error = NULL
      WHERE id = ${incidentId}
    `;

    return { sent: true, logMessage };
  } catch (error) {
    await sql`
      UPDATE incident_entreprise
      SET notify_error = ${String(error)},
          notify_status = 'en_attente'
      WHERE id = ${incidentId}
    `;
    return { sent: false, reason: "send_failed" };
  }
}