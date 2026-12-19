import { NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/planning-redistribution/vehicules:
 *   get:
 *     tags: [Planning Redistribution]
 *     summary: Liste des véhicules actifs
 *     responses:
 *       200:
 *         description: Liste des véhicules
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 vehicules:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                         example: 1
 *                       nom:
 *                         type: string
 *                         example: "Jumpy 1"
 *                       capacite:
 *                         type: integer
 *                         example: 100
 *                       activo:
 *                         type: boolean
 *       500:
 *         description: Erreur base de données
 */

export async function GET() {
    try {
        const [vehiculeRows, assignationRows] = await Promise.all([
            sql`
                SELECT id, nom, capacite, activo
                FROM vehicule
                WHERE activo = true
                ORDER BY id
            `,
            sql`
                SELECT tournee_id, vehicule_id
                FROM tournee
                WHERE vehicule_id IS NOT NULL
                  AND date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '2 months'
                  AND date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '7 months'
            `,
        ]);

        // Map tournee_id → vehicule_id
        const assignations: Record<string, number> = {};
        assignationRows.forEach((r: any) => {
            assignations[r.tournee_id] = r.vehicule_id;
        });

        return NextResponse.json({ success: true, vehicules: vehiculeRows, assignations });
    } catch (error: any) {
        console.error("[API vehicules]", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}