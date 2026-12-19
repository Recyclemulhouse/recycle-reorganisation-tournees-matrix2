import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/planning-redistribution/retirer-attente:
 *   post:
 *     tags: [Planning Redistribution]
 *     summary: Retire un client de la zone tampon
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [clientId, tourneeId]
 *             properties:
 *               clientId:
 *                 type: string
 *                 format: uuid
 *               tourneeId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Client retiré de la zone tampon
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *       500:
 *         description: Erreur base de données
 */

export async function POST(request: NextRequest) {
    try {
        const { clientId, tourneeId } = await request.json();

        await sql`
      UPDATE tourneeentreprise
      SET en_attente = FALSE,
          motif_attente = NULL
      WHERE entreprise = ${clientId}::uuid
        AND tournee_id = ${tourneeId}::uuid
    `;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("[API retirer-attente]", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}