import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/redistribution/creer-tournee-exceptionnelle:
 *   post:
 *     tags: [Redistribution]
 *     summary: Crée une tournée exceptionnelle pour les clients non assignés
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [date, clients]
 *             properties:
 *               date:
 *                 type: string
 *                 format: date
 *               collecteurId:
 *                 type: string
 *                 format: uuid
 *                 description: Optionnel — à assigner plus tard
 *               clients:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                     seaux:
 *                       type: integer
 *     responses:
 *       200:
 *         description: Tournée exceptionnelle créée
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 tourneeId:
 *                   type: string
 *                   format: uuid
 *                 tourneeIndex:
 *                   type: integer
 *                 nbClients:
 *                   type: integer
 *       400:
 *         description: Paramètres manquants
 *       500:
 *         description: Erreur base de données
 */

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { date, collecteurId, clients } = body;

        if (!date || !clients?.length) {
            return NextResponse.json(
                { success: false, error: "Paramètres manquants" },
                { status: 400 }
            );
        }

        // Prochain tournee_index pour ce jour
        const indexResult = await sql`
            SELECT COALESCE(MAX(tournee_index), 0) + 1 AS next_index
            FROM tournee
            WHERE date = ${date}
        `;
        const nextIndex = Number(indexResult[0]?.next_index ?? 1);

        // INSERT tournee exceptionnelle
        const tourneeResult = await sql`
            INSERT INTO tournee (date, tournee_index, tournee_exceptionnelle)
            VALUES (${date}::date, ${nextIndex}, true)
                RETURNING tournee_id
        `;
        const tourneeId = tourneeResult[0]?.tournee_id as string;
        if (!tourneeId) throw new Error("Échec création tournée");

        // INSERT collecteurtournee — optionnel si pas de collecteur choisi
        if (collecteurId) {
            await sql`
                INSERT INTO collecteurtournee (tournee_id, collecteur_id)
                VALUES (${tourneeId}::uuid, ${collecteurId}::uuid)
            `;
        }

        // INSERT tourneeentreprise pour chaque client — boucle simple
        for (let i = 0; i < clients.length; i++) {
            await sql`
                INSERT INTO tourneeentreprise (
                    entreprise, tournee_id, collecteur_id,
                    tournee_entreprise_index, date,
                    commentaire_gestionnaire, commentaire_collecteur,
                    nb_seaux_effectif_5l, nb_seaux_effectif_22l, nb_seaux_effectif_120l,
                    is_entreprise_ouverte, incident_archived
                ) VALUES (
                    ${clients[i].id}::uuid,
                    ${tourneeId}::uuid,
                    ${collecteurId || null},
                    ${i}::smallint,
                    ${date}::date,
                    '[TOURNEE EXCEPTIONNELLE] Débordement redistribution',
                    '',
                    -1, -1, -1,
                    true, false
                )
                ON CONFLICT (entreprise, tournee_id, collecteur_id) DO NOTHING
            `;
        }

        console.log(`[creer-tournee-exceptionnelle] tournée ${tourneeId} créée — ${clients.length} clients`);

        return NextResponse.json({
            success: true,
            tourneeId,
            tourneeIndex: nextIndex,
            nbClients: clients.length,
        });

    } catch (error: any) {
        console.error("[API creer-tournee-exceptionnelle]", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}