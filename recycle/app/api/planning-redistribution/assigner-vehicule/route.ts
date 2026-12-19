import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/planning-redistribution/assigner-vehicule:
 *   post:
 *     tags: [Planning Redistribution]
 *     summary: Assigne ou désassigne un véhicule à une tournée
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tourneeId]
 *             properties:
 *               tourneeId:
 *                 type: string
 *                 format: uuid
 *               vehiculeId:
 *                 type: integer
 *                 nullable: true
 *                 description: null pour retirer le véhicule
 *                 example: 1
 *     responses:
 *       200:
 *         description: Assignation enregistrée
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *       400:
 *         description: tourneeId manquant
 *       500:
 *         description: Erreur base de données
 */

export async function POST(request: NextRequest) {
    try {
        const { tourneeId, vehiculeId } = await request.json();

        if (!tourneeId) {
            return NextResponse.json({ success: false, error: "tourneeId manquant" }, { status: 400 });
        }

        await sql`
      UPDATE tournee
      SET vehicule_id = ${vehiculeId ?? null}
      WHERE tournee_id = ${tourneeId}::uuid
    `;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("[API assigner-vehicule]", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}