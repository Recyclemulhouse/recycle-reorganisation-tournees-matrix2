import { NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/redistribution/collecteurs:
 *   get:
 *     tags: [Redistribution]
 *     summary: Liste des collecteurs disponibles
 *     responses:
 *       200:
 *         description: Liste des collecteurs
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 collecteurs:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       nom:
 *                         type: string
 *       500:
 *         description: Erreur base de données
 */

export async function GET() {
    try {
        const rows = await sql`
            SELECT collecteur_id, name
            FROM users
            WHERE role = 'collecteur'
              AND collecteur_id IS NOT NULL
            ORDER BY name ASC
        `;

        const collecteurs = rows.map((r) => ({
            id:  r.collecteur_id as string,
            nom: r.name as string,
        }));

        return NextResponse.json({ success: true, collecteurs });
    } catch (error: any) {
        console.error("[API collecteurs]", error);
        return NextResponse.json(
            { success: false, collecteurs: [], error: error.message },
            { status: 500 }
        );
    }
}