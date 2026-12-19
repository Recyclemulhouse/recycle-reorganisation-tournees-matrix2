import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type ClientRow = {
  entreprise: string;
  raison_sociale: string | null;
  nb_seaux_theorique_5l: number | null;
  nb_seaux_theorique_22l: number | null;
  nb_seaux_theorique_120l: number | null;
};
/**
 * @swagger
 * /api/redistribution/clients:
 *   get:
 *     tags: [Redistribution]
 *     summary: Liste des clients éligibles à la redistribution
 *     responses:
 *       200:
 *         description: Liste des clients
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
 *       500:
 *         description: Erreur base de données
 */


export async function GET() {
  try {
    const result = await sql<ClientRow>`
      SELECT entreprise, raison_sociale, nb_seaux_theorique_5l, nb_seaux_theorique_22l, nb_seaux_theorique_120l
      FROM entreprise
      WHERE archived = FALSE
        AND adresse_lat IS NOT NULL
        AND adresse_lng IS NOT NULL
        AND adresse_lat <> 0
        AND adresse_lng <> 0
      ORDER BY raison_sociale ASC
      LIMIT 80
    `;

    const clients = result.rows.map((row) => {
      const seaux =
        (row.nb_seaux_theorique_5l ?? 0) +
        (row.nb_seaux_theorique_22l ?? 0) +
        (row.nb_seaux_theorique_120l ?? 0);

      return {
        id: row.entreprise,
        nom: row.raison_sociale ?? "Entreprise",
        seaux,
        isNew: true,
      };
    });

    return NextResponse.json({ success: true, clients });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: "Erreur chargement clients",
      },
      { status: 500 }
    );
  }
}
