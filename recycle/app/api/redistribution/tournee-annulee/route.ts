import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ClientRow = {
    entreprise: string;
    raison_sociale: string | null;
    adresse_lat: number | null;
    adresse_lng: number | null;
    nb_seaux_theorique_5l: number | null;
    nb_seaux_theorique_22l: number | null;
    nb_seaux_theorique_120l: number | null;
    tournee_date: string | null;
    collecteur_nom: string | null;
    date_affichage: string | null;
};

/**
 * @swagger
 * /api/redistribution/tournee-annulee:
 *   get:
 *     tags: [Redistribution]
 *     summary: Clients d'une tournée annulée spécifique
 *     parameters:
 *       - in: query
 *         name: tournee_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Clients et métadonnées de la tournée annulée
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 clients:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       nom:
 *                         type: string
 *                       seaux:
 *                         type: integer
 *                       lat:
 *                         type: number
 *                       lng:
 *                         type: number
 *                 tourneeDate:
 *                   type: string
 *                   format: date
 *                 collecteurNom:
 *                   type: string
 *       400:
 *         description: tournee_id manquant
 *       404:
 *         description: Tournée introuvable
 *       500:
 *         description: Erreur base de données
 */

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const tourneeId = searchParams.get("tournee_id");

        if (!tourneeId) {
            return NextResponse.json(
                { success: false, error: "tournee_id requis", clients: [] },
                { status: 400 }
            );
        }

        if (!UUID_REGEX.test(tourneeId)) {
            return NextResponse.json(
                { success: false, error: "tournee_id invalide — UUID attendu", clients: [] },
                { status: 422 }
            );
        }

        const rows = await sql`
            SELECT
                e.entreprise,
                e.raison_sociale,
                e.adresse_lat,
                e.adresse_lng,
                e.nb_seaux_theorique_5l,
                e.nb_seaux_theorique_22l,
                e.nb_seaux_theorique_120l,
                TO_CHAR(t.date, 'YYYY-MM-DD')  AS tournee_date,
                TO_CHAR(t.date, 'DD/MM/YYYY')  AS date_affichage,
                u.name                          AS collecteur_nom
            FROM tourneeentreprise te
                     JOIN entreprise e  ON e.entreprise   = te.entreprise
                     JOIN tournee t     ON t.tournee_id   = te.tournee_id
                     JOIN collecteurtournee ct ON ct.tournee_id = t.tournee_id
                     JOIN users u       ON u.collecteur_id = ct.collecteur_id
            WHERE te.tournee_id = ${tourneeId}::uuid
        AND e.archived = FALSE
        AND e.adresse_lat  IS NOT NULL
        AND e.adresse_lng  IS NOT NULL
        AND e.adresse_lat  <> 0
        AND e.adresse_lng  <> 0
            ORDER BY te.tournee_entreprise_index ASC
        ` as unknown as ClientRow[];

        const tourneeDate      = rows[0]?.tournee_date ?? null;
        const dateAffichage    = rows[0]?.date_affichage ?? null;
        const collecteurNom    = rows[0]?.collecteur_nom ?? null;

        const clients = rows.map((row) => {
            const seaux =
                Math.max(0, row.nb_seaux_theorique_5l ?? 0) +
                Math.max(0, row.nb_seaux_theorique_22l ?? 0) +
                Math.max(0, row.nb_seaux_theorique_120l ?? 0);
            return {
                id: row.entreprise,
                nom: row.raison_sociale ?? "Entreprise",
                seaux: Math.max(1, seaux),
                isNew: true,
                lat: row.adresse_lat ?? undefined,
                lng: row.adresse_lng ?? undefined,
            };
        });

        return NextResponse.json({
            success: true,
            clients,
            tourneeDate,       // "2026-05-04" — pour les périmètres journee/semaine
            dateAffichage,     // "04/05/2026" — pour l'affichage UI
            collecteurNom,     // "Martin Dupont" — pour les chips
        });

    } catch (error: any) {
        console.error("[API tournee-annulee]", error);
        return NextResponse.json(
            { success: false, error: "Erreur chargement clients", clients: [] },
            { status: 500 }
        );
    }
}