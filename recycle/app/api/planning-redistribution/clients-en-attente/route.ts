import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/planning-redistribution/clients-en-attente:
 *   get:
 *     tags: [Planning Redistribution]
 *     summary: Clients en zone tampon, filtrables par date
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Filtre par date de tournée. Sans paramètre — tous les clients en attente
 *     responses:
 *       200:
 *         description: Liste des clients en attente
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
 *                       tourneeId:
 *                         type: string
 *                         format: uuid
 *                       motif:
 *                         type: string
 *                       date:
 *                         type: string
 *                         format: date
 *       500:
 *         description: Erreur base de données
 */

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const date = searchParams.get("date");

        const rows = date ? await sql`
      SELECT
        te.entreprise,
        e.raison_sociale,
        e.adresse_lat,
        e.adresse_lng,
        e.nb_seaux_theorique_22l,
        te.tournee_id,
        te.motif_attente,
        te.date,
        t.date AS tournee_date
      FROM tourneeentreprise te
      JOIN entreprise e ON e.entreprise = te.entreprise
      JOIN tournee t ON t.tournee_id = te.tournee_id
      WHERE te.en_attente = TRUE
        AND t.date = ${date}::date
      ORDER BY te.date DESC
    ` : await sql`
      SELECT
        te.entreprise,
        e.raison_sociale,
        e.adresse_lat,
        e.adresse_lng,
        e.nb_seaux_theorique_22l,
        te.tournee_id,
        te.motif_attente,
        te.date,
        t.date AS tournee_date
      FROM tourneeentreprise te
      JOIN entreprise e ON e.entreprise = te.entreprise
      JOIN tournee t ON t.tournee_id = te.tournee_id
      WHERE te.en_attente = TRUE
      ORDER BY t.date DESC
    `;

        const clients = rows.map(r => ({
            id:            r.entreprise as string,
            nom:           r.raison_sociale as string,
            lat:           r.adresse_lat as number,
            lng:           r.adresse_lng as number,
            seaux:         Number(r.nb_seaux_theorique_22l) || 1,
            tourneeId:     r.tournee_id as string,
            motif:         r.motif_attente as string,
            date:          r.tournee_date instanceof Date
                ? r.tournee_date.toISOString().slice(0, 10)
                : String(r.tournee_date).slice(0, 10),
        }));

        return NextResponse.json({ success: true, clients });
    } catch (error: any) {
        console.error("[API clients-en-attente]", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}