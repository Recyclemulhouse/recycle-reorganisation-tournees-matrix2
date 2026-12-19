import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/planning-redistribution/mettre-en-attente:
 *   post:
 *     tags: [Planning Redistribution]
 *     summary: Met des clients en zone tampon avec un motif
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [clients, tourneeId, date]
 *             properties:
 *               clients:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                     nom:
 *                       type: string
 *                     seaux:
 *                       type: integer
 *               motif:
 *                 type: string
 *                 enum:
 *                   - Capacité insuffisante
 *                   - Véhicule indisponible
 *                   - Collecteur indisponible
 *                   - À traiter manuellement
 *                 default: Capacité insuffisante
 *               tourneeId:
 *                 type: string
 *                 format: uuid
 *               date:
 *                 type: string
 *                 format: date
 *     responses:
 *       200:
 *         description: Clients mis en attente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 count:
 *                   type: integer
 *       400:
 *         description: Paramètres manquants
 *       500:
 *         description: Erreur base de données
 */

export async function POST(request: NextRequest) {
    try {
        const { clients, motif, tourneeId, date } = await request.json();
        // clients = [{ id: string, nom: string, seaux: number }]

        if (!clients?.length || !tourneeId || !date) {
            return NextResponse.json(
                { success: false, error: "Paramètres manquants" },
                { status: 400 }
            );
        }

        // Met à jour les lignes existantes ou insère
        for (const client of clients) {
            await sql`
        UPDATE tourneeentreprise
        SET en_attente = TRUE,
            motif_attente = ${motif ?? 'Capacité insuffisante'}
        WHERE entreprise = ${client.id}::uuid
          AND tournee_id = ${tourneeId}::uuid
      `;
        }

        console.log(`[API mettre-en-attente] ${clients.length} clients mis en attente`);
        return NextResponse.json({ success: true, count: clients.length });

    } catch (error: any) {
        console.error("[API mettre-en-attente]", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}