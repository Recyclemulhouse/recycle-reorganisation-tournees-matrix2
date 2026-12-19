import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";
import { getJoursFeries } from "@/lib/joursFeries";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

function prochainJourOuvre(depuis: Date): string {
    const date = new Date(depuis);
    date.setDate(date.getDate() + 1);
    while (true) {
        const dow = date.getDay();
        const str = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
        if (dow !== 0 && dow !== 6 && !getJoursFeries(date.getFullYear()).includes(str)) return str;
        date.setDate(date.getDate() + 1);
    }
}

/**
 * @swagger
 * /api/redistribution/tournees-annulees:
 *   get:
 *     tags: [Redistribution]
 *     summary: Liste des tournées annulées récentes
 *     parameters:
 *       - in: query
 *         name: jours
 *         schema:
 *           type: integer
 *           default: 14
 *           maximum: 90
 *         description: Fenêtre temporelle en jours
 *     responses:
 *       200:
 *         description: Liste des tournées annulées
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 tournees:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       date:
 *                         type: string
 *                         format: date
 *                       dateAffichage:
 *                         type: string
 *                         example: "04/05/2026"
 *                       collecteurNom:
 *                         type: string
 *                       nbClients:
 *                         type: integer
 *                       totalSeaux:
 *                         type: integer
 *                       nbTourneesDispoJ1:
 *                         type: integer
 *                       dejaRedistribuee:
 *                         type: boolean
 *       500:
 *         description: Erreur base de données
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const jours = Math.min(90, Math.max(1, parseInt(searchParams.get("jours") ?? "14", 10)));

        // On as mis un left join 
        const rows = await sql`
            SELECT
                t.tournee_id,
                t.tournee_index,
                t.date,
                TO_CHAR(t.date, 'DD/MM/YYYY')  AS date_affichage,
                TO_CHAR(t.date, 'Day')         AS jour_semaine,
                COALESCE(u.name, 'Tournée Sans Collecteur') AS collecteur_nom,
                u.collecteur_id,
                t.redistribution_validee       AS deja_redistribuee,
                (SELECT r.id FROM redistribution r
                  WHERE t.tournee_id = ANY(r.tournees_annulees) AND r.annulee_le IS NULL
                  ORDER BY r.cree_le DESC LIMIT 1) AS redistribution_id,
                COUNT(DISTINCT te.entreprise)  AS nb_clients,
                COALESCE(SUM(
                                 GREATEST(0, COALESCE(e.nb_seaux_theorique_5l,   0)) +
                                 GREATEST(0, COALESCE(e.nb_seaux_theorique_22l,  0)) +
                                 GREATEST(0, COALESCE(e.nb_seaux_theorique_120l, 0))
                         ), 0) AS total_seaux
            FROM tournee t
                     -- Usamos LEFT JOIN para que no desaparezca si faltan estos registros
                     LEFT JOIN collecteurtournee ct      ON ct.tournee_id   = t.tournee_id
                     LEFT JOIN users u                   ON u.collecteur_id = ct.collecteur_id
                     LEFT JOIN tourneeentreprise te ON te.tournee_id   = t.tournee_id
                     LEFT JOIN entreprise e         ON e.entreprise    = te.entreprise
            WHERE t.statut_tournee = 'annulée'
              AND t.date >= CURRENT_DATE - make_interval(days => ${jours})
            GROUP BY t.tournee_id, t.tournee_index, t.date, u.name, u.collecteur_id, t.redistribution_validee
            -- ⚡ ELIMINADO: Ya no filtramos por "HAVING COUNT > 0" para que puedas volver a entrar si quedan vacías
            ORDER BY t.date DESC, u.name ASC
        `;

        const dispoDates = [...new Set(rows.map((r) => r.date as string))];

        const dispoRows = dispoDates.length > 0 ? await sql`
            SELECT
                t.date,
                COUNT(*) AS nb_tournees_dispo
            FROM tournee t
            WHERE t.date = ANY(${dispoDates.map((d) => prochainJourOuvre(new Date(d)))}::date[])
              AND t.statut_tournee IS DISTINCT FROM 'annulée'
            GROUP BY t.date
        ` : [];

        const dispoParDate = new Map<string, number>();
        rows.forEach((r) => {
            const dateAnnulee = r.date as string;
            const dateJ1 = prochainJourOuvre(new Date(dateAnnulee));
            const found = dispoRows.find((d) => {
                const dStr = d.date instanceof Date
                    ? d.date.toISOString().slice(0, 10)
                    : String(d.date).slice(0, 10);
                return dStr === dateJ1;
            });
            dispoParDate.set(dateAnnulee, Number(found?.nb_tournees_dispo ?? 0));
        });

        const tournees = rows.map((r) => {
            const dateAnnulee = r.date instanceof Date
                ? r.date.toISOString().slice(0, 10)
                : String(r.date).slice(0, 10);
            const dateJ1 = prochainJourOuvre(new Date(dateAnnulee));
            const [yy, mm, dd] = dateJ1.split("-");
            
            //  on determine si c'est redistribue par la bdd ou si l'utilisateur  a bougé ses clients 
            const esRedistribuee = Boolean(r.deja_redistribuee) || Number(r.nb_clients) === 0;

            return {
                id:                r.tournee_id as string,
                date:              dateAnnulee,
                dateAffichage:     r.date_affichage as string,
                jourSemaine:       (r.jour_semaine as string).trim(),
                collecteurNom:     r.collecteur_nom as string,
                collecteurId:      r.collecteur_id as string,
                nbClients:         Number(r.nb_clients),
                totalSeaux:        Number(r.total_seaux),
                nbTourneesDispoJ1: dispoParDate.get(dateAnnulee) ?? 0,
                dateJ1Affichage:   `${dd}/${mm}/${yy}`,
                dejaRedistribuee:  esRedistribuee,
                redistributionId:  (r.redistribution_id as string | null) ?? null,
                label:             `${(r.collecteur_nom as string).split(" ")[0]} · ${r.date_affichage}`,
            };
        });

        return NextResponse.json({ success: true, tournees });
    } catch (error: any) {
        console.error("[API tournees-annulees]", error);
        return NextResponse.json(
            { success: false, error: error.message, tournees: [] },
            { status: 500 }
        );
    }
}