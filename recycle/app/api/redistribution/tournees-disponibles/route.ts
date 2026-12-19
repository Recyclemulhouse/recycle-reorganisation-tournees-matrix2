import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";
import type { TourneeDisponible } from "@/types/redistribution";
import { getJoursFeries } from "@/lib/joursFeries";

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

const CAPACITE_DEFAUT = 90;

const prochainJourOuvre = (decalage: number, desde?: string): string => {
    let count = 0;
    let date: Date;

    if (desde) {
        const [y, m, d] = desde.split("-").map(Number);
        // ⚡ CORRECTIÓN: On force 12h pour eviter les decalement horraires 
        date = new Date(y, m - 1, d, 12, 0, 0);
    } else {
        const now = new Date();
        const localDate = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
        date = new Date(localDate.getFullYear(), localDate.getMonth(), localDate.getDate(), 12, 0, 0);
    }

    while (count < decalage) {
        date.setDate(date.getDate() + 1);
        const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        const jour = date.getDay();
        // On saute les dimanches, samedi et jour festifs 
        if (jour !== 0 && jour !== 6 && !getJoursFeries(date.getFullYear()).includes(dateStr)) {
            count++;
        }
    }
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const anteriorJourOuvre = (decalage: number, desde: string): string => {
    let count = 0;
    const [y, m, d] = desde.split("-").map(Number);
    // ⚡ CORRECTIÓN: On force 12h ici aussi 
    let date = new Date(y, m - 1, d, 12, 0, 0);

    while (count < decalage) {
        date.setDate(date.getDate() - 1);
        const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        const jour = date.getDay();
        if (jour !== 0 && jour !== 6 && !getJoursFeries(date.getFullYear()).includes(dateStr)) {
            count++;
        }
    }
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/**
 * @swagger
 * /api/redistribution/tournees-disponibles:
 *   get:
 *     tags: [Redistribution]
 *     summary: Tournées disponibles pour redistribution
 *     parameters:
 *       - in: query
 *         name: horizon
 *         schema:
 *           type: string
 *           enum: [J-1, J+1, J+2]
 *           default: J+1
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Date directe — prioritaire sur horizon
 *       - in: query
 *         name: tournee_annulee_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Exclut cette tournée des résultats
 *       - in: query
 *         name: tournee_annulee_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Date de référence pour calculer J+1/J+2 (utilisé quand pas de tournee_annulee_id)
 *     responses:
 *       200:
 *         description: Tournées disponibles avec capacités et stops initiaux
 *       500:
 *         description: Erreur base de données
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const horizon = (searchParams.get("horizon") ?? "J+1") as "J-1" | "J+1" | "J+2";
        const tourneeAnnuleeId = searchParams.get("tournee_annulee_id");
        const dateParam = searchParams.get("date");
        const tourneeAnnuleeDate = searchParams.get("tournee_annulee_date");

        let dateTourneeAnnulee: string | undefined;

        // Cas 1 : on a un tournee_annulee_id → chercher sa date en BDD
        if (tourneeAnnuleeId && !dateParam) {
            const row = await sql`
                SELECT TO_CHAR(date, 'YYYY-MM-DD') AS date
                FROM tournee
                WHERE tournee_id = ${tourneeAnnuleeId}::uuid
                    LIMIT 1
            `;
            dateTourneeAnnulee = row[0]?.date as string | undefined;
        }

        // Cas 2 : on a une date directe (journée entière) → l'utiliser comme référence
        if (!tourneeAnnuleeId && tourneeAnnuleeDate) {
            dateTourneeAnnulee = tourneeAnnuleeDate;
        }

        let dateStr: string;
        if (dateParam) {
            dateStr = dateParam;
        } else if (horizon === "J-1" && dateTourneeAnnulee) {
            dateStr = anteriorJourOuvre(1, dateTourneeAnnulee);
        } else {
            dateStr = prochainJourOuvre(horizon === "J+2" ? 2 : 1, dateTourneeAnnulee);
        }

        // Le lien collecteur ↔ tournée passe désormais par tourneeentreprise.collecteur_id
        // (l'ancienne table collecteurtournee n'est plus alimentée)
        const tournees = tourneeAnnuleeId
            ? await sql`
                    SELECT
                        t.tournee_id,
                        t.tournee_index,
                        u.name AS collecteur_nom,
                        u.collecteur_id,
                        t.date,
                        t.duree_estimee_minutes,
                        t.distance_estimee_km,
                        COALESCE(v.capacite, ${CAPACITE_DEFAUT}) AS capacite_vehicule,
                        v.nom AS vehicule_nom
                    FROM tournee t
                             JOIN (
                        SELECT DISTINCT tournee_id, collecteur_id
                        FROM tourneeentreprise
                        WHERE date = ${dateStr}
                          AND collecteur_id IS NOT NULL
                    ) ct ON ct.tournee_id = t.tournee_id
                             JOIN users u ON u.collecteur_id = ct.collecteur_id
                             LEFT JOIN vehicule v ON v.id = t.vehicule_id
                    WHERE t.date = ${dateStr}
                      AND t.statut_tournee IS DISTINCT FROM 'annulée'
                        AND t.tournee_id != ${tourneeAnnuleeId}::uuid
                    ORDER BY t.tournee_id
            `
            : await sql`
                    SELECT
                        t.tournee_id,
                        t.tournee_index,
                        u.name AS collecteur_nom,
                        u.collecteur_id,
                        t.date,
                        t.duree_estimee_minutes,
                        t.distance_estimee_km,
                        COALESCE(v.capacite, ${CAPACITE_DEFAUT}) AS capacite_vehicule,
                        v.nom AS vehicule_nom
                    FROM tournee t
                             JOIN (
                        SELECT DISTINCT tournee_id, collecteur_id
                        FROM tourneeentreprise
                        WHERE date = ${dateStr}
                          AND collecteur_id IS NOT NULL
                    ) ct ON ct.tournee_id = t.tournee_id
                             JOIN users u ON u.collecteur_id = ct.collecteur_id
                             LEFT JOIN vehicule v ON v.id = t.vehicule_id
                    WHERE t.date = ${dateStr}
                      AND t.statut_tournee IS DISTINCT FROM 'annulée'
                    ORDER BY t.tournee_id
            `;

        if (tournees.length === 0) {
            return NextResponse.json({
                success: false,
                error: `Aucune tournée disponible pour le ${dateStr}`,
                tourneesDisponibles: [],
                clientsInitiaux: {},
            });
        }

        const tourneeIds = tournees.map((t) => t.tournee_id as string);

        const seauxRows = await sql`
            SELECT
                te.tournee_id,
                COALESCE(SUM(
                                 GREATEST(0, COALESCE(e.nb_seaux_theorique_5l, 0)) +
                                 GREATEST(0, COALESCE(e.nb_seaux_theorique_22l, 0)) +
                                 GREATEST(0, COALESCE(e.nb_seaux_theorique_120l, 0))
                         ), 0) AS seaux_theoriques
            FROM tourneeentreprise te
                     JOIN entreprise e ON e.entreprise = te.entreprise
            WHERE te.tournee_id = ANY(${tourneeIds}::uuid[])
              AND te.date = ${dateStr}
              AND e.archived = FALSE
              AND e.adresse_lat IS NOT NULL
              AND e.adresse_lat <> 0
            GROUP BY te.tournee_id
        `;

        const seauxParTournee = new Map<string, number>();
        seauxRows.forEach((r) => {
            seauxParTournee.set(r.tournee_id as string, Number(r.seaux_theoriques) || 0);
        });

        const clientsRows = await sql`
            SELECT
                te.tournee_id,
                e.entreprise,
                e.raison_sociale,
                e.adresse_lat,
                e.adresse_lng,
                e.nb_seaux_theorique_5l,
                e.nb_seaux_theorique_22l,
                e.nb_seaux_theorique_120l,
                te.tournee_entreprise_index
            FROM tourneeentreprise te
                     JOIN entreprise e ON e.entreprise = te.entreprise
            WHERE te.tournee_id = ANY(${tourneeIds}::uuid[])
              AND te.date = ${dateStr}
              AND e.archived = FALSE
              AND e.adresse_lat IS NOT NULL
              AND e.adresse_lng IS NOT NULL
              AND e.adresse_lat <> 0
              AND e.adresse_lng <> 0
            ORDER BY te.tournee_id, te.tournee_entreprise_index ASC
        `;

        const clientsInitiaux: Record<string, Array<{
            id: string; nom: string; seaux: number; isNew: boolean; lat?: number; lng?: number;
        }>> = {};
        tourneeIds.forEach((id) => { clientsInitiaux[id] = []; });

        clientsRows.forEach((row) => {
            const seaux =
                Math.max(0, row.nb_seaux_theorique_5l ?? 0) +
                Math.max(0, row.nb_seaux_theorique_22l ?? 0) +
                Math.max(0, row.nb_seaux_theorique_120l ?? 0);

            clientsInitiaux[row.tournee_id as string]?.push({
                id: row.entreprise as string,
                nom: (row.raison_sociale as string) ?? "Entreprise",
                seaux: Math.max(1, seaux),
                isNew: false,
                lat: (row.adresse_lat as number) ?? undefined,
                lng: (row.adresse_lng as number) ?? undefined,
            });
        });

        const tourneesDisponibles: TourneeDisponible[] = tournees.map((t) => {
            const seauxDejaPlaces = seauxParTournee.get(t.tournee_id as string) ?? 0;
            const cap = (t.capacite_vehicule as number) ?? CAPACITE_DEFAUT;
            return {
                id: t.tournee_id as string,
                collecteurNom: t.collecteur_nom as string,
                collecteurId: t.collecteur_id as string,
                date: dateStr,
                horizon,
                vehiculeNom: t.vehicule_nom ? (t.vehicule_nom as string) : "Véhicule Borée",
                capaciteVehicule: cap,
                seauxDejaPlaces,
                capaciteRestante: Math.max(0, cap - seauxDejaPlaces),
                tourneeIndex: (t.tournee_index as number) ?? undefined,
            };
        });

        // Durée et distance déjà calculées en BDD
        const dureeParTournee: Record<string, number> = {};
        const distanceParTournee: Record<string, number> = {};
        tournees.forEach((t) => {
            const id = t.tournee_id as string;
            if (t.duree_estimee_minutes) dureeParTournee[id] = t.duree_estimee_minutes as number;
            if (t.distance_estimee_km) distanceParTournee[id] = t.distance_estimee_km as number;
        });

        return NextResponse.json({
            success: true,
            date: dateStr,
            horizon,
            tourneesDisponibles,
            clientsInitiaux,
            dureeParTournee,
            distanceParTournee,
        });

    } catch (error: any) {
        console.error("[API tournees-disponibles]", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}