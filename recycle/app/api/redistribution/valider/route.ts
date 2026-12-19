import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import postgres from "postgres";

export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const {
            tourneeAnnuleeId,
            tourneeAnnuleeIds,
            clientsParTournee,
            tourneesDisponibles,
            dureeParTournee,
            distanceParTournee,
        } = body;

        const idsAnnules: string[] = tourneeAnnuleeIds?.length
            ? tourneeAnnuleeIds
            : tourneeAnnuleeId
                ? [tourneeAnnuleeId]
                : [];

        if (idsAnnules.length === 0 || !clientsParTournee || !tourneesDisponibles) {
            return NextResponse.json(
                { success: false, error: "Paramètres manquants" },
                { status: 400 }
            );
        }

        // Construction des lignes — TOUS les clients dans l'ordre VROOM/Kanban
        const lignes: Array<{
            entreprise: string;
            tournee_id: string;
            collecteur_id: string;
            date: string;
            idx: number;
            isNew: boolean;
            tourneeOrigine: string | null;
        }> = [];

        for (const [tourneeId, clients] of Object.entries(clientsParTournee) as [string, any[]][]) {
            const tourneeInfo = tourneesDisponibles.find((t: any) => t.id === tourneeId);
            if (!tourneeInfo) continue;

            clients.forEach((client: any, i: number) => {
                lignes.push({
                    entreprise: client.id,
                    tournee_id: tourneeId,
                    collecteur_id: tourneeInfo.collecteurId,
                    date: tourneeInfo.date,
                    idx: i,
                    isNew: client.isNew,
                    tourneeOrigine: client.isNew ? (client.tourneeOrigine ?? idsAnnules[0]) : null,
                });
            });
        }

        if (!lignes.some(l => l.isNew)) {
            return NextResponse.json(
                { success: false, error: "Aucun client redistribué à valider" },
                { status: 400 }
            );
        }

        await sql.begin(async (tx) => {
            const tourneesCibles = [...new Set(lignes.map(l => l.tournee_id))];

            // 1. Marquer les tournées annulées
            for (const annuleeId of idsAnnules) {
                await tx`
                    UPDATE tournee
                    SET statut_tournee = 'annulee',
                        redistribution_validee = TRUE
                    WHERE tournee_id = ${annuleeId}::uuid
                `;
            }

            // 2. Sauvegarder les données historiques avant l'écrasement
            // On récupère les commentaires et stats des stops déjà existants dans les tournées cibles
            let donneesHistoriques: any[] = [];
            if (tourneesCibles.length > 0) {
                donneesHistoriques = await tx`
                    SELECT entreprise, tournee_id, commentaire_gestionnaire, 
                           commentaire_collecteur, nb_seaux_effectif_5l, 
                           nb_seaux_effectif_22l, nb_seaux_effectif_120l, 
                           is_entreprise_ouverte, incident_archived,
                           tournee_entreprise_index as index_avant_redistribution,
                           tournee_id_origine
                    FROM tourneeentreprise
                    WHERE tournee_id = ANY(${tourneesCibles}::uuid[])
                `;
            }

            // 3. ÉCRASEMENT TOTAL : On supprime toutes les entreprises des tournées annulées et cibles
            const toutesLesTourneesASupprimer = [...idsAnnules, ...tourneesCibles];
            if (toutesLesTourneesASupprimer.length > 0) {
                await tx`
                    DELETE FROM tourneeentreprise
                    WHERE tournee_id = ANY(${toutesLesTourneesASupprimer}::uuid[])
                `;
            }

            // 4. RE-INSERTION DE L'ÉTAT DU KANBAN
            for (const ligne of lignes) {
                let commentaire_gestionnaire = '';
                let commentaire_collecteur = '';
                let nb_seaux_5l = -1;
                let nb_seaux_22l = -1;
                let nb_seaux_120l = -1;
                let is_ouverte = true;
                let incident_archived = false;
                let index_avant = null;
                let id_origine = ligne.tourneeOrigine;

                if (ligne.isNew) {
                    commentaire_gestionnaire = `[REDISTRIBUTION] Depuis tournée annulée ${idsAnnules.join(', ')}`;
                } else {
                    // Si c'est un client historique, on restaure ses données sauvegardées à l'étape 2
                    // On cherche s'il était déjà dans la base (peu importe la tournée cible, s'il a été bougé)
                    const donneesExistantes = donneesHistoriques.find(d => d.entreprise === ligne.entreprise);

                    if (donneesExistantes) {
                        commentaire_gestionnaire = donneesExistantes.commentaire_gestionnaire ?? '';
                        commentaire_collecteur = donneesExistantes.commentaire_collecteur ?? '';
                        nb_seaux_5l = donneesExistantes.nb_seaux_effectif_5l ?? -1;
                        nb_seaux_22l = donneesExistantes.nb_seaux_effectif_22l ?? -1;
                        nb_seaux_120l = donneesExistantes.nb_seaux_effectif_120l ?? -1;
                        is_ouverte = donneesExistantes.is_entreprise_ouverte ?? true;
                        incident_archived = donneesExistantes.incident_archived ?? false;

                        // Gestion de l'historique d'origine (fallback)
                        index_avant = donneesExistantes.index_avant_redistribution;

                        // Si on le déplace vers une NOUVELLE tournée, on garde la trace d'où il venait
                        if (donneesExistantes.tournee_id !== ligne.tournee_id && !donneesExistantes.tournee_id_origine) {
                            id_origine = donneesExistantes.tournee_id;
                        } else {
                            id_origine = donneesExistantes.tournee_id_origine;
                        }
                    }
                }

                // Insertion finale et propre
                await tx`
                    INSERT INTO tourneeentreprise (
                        entreprise, tournee_id, collecteur_id,
                        tournee_entreprise_index, date,
                        commentaire_gestionnaire, commentaire_collecteur,
                        nb_seaux_effectif_5l, nb_seaux_effectif_22l, nb_seaux_effectif_120l,
                        is_entreprise_ouverte, incident_archived,
                        index_avant_redistribution, tournee_id_origine
                    ) VALUES (
                        ${ligne.entreprise}::uuid,
                        ${ligne.tournee_id}::uuid,
                        ${ligne.collecteur_id}::uuid,
                        ${ligne.idx}::smallint,
                        ${ligne.date}::date,
                        ${commentaire_gestionnaire},
                        ${commentaire_collecteur},
                        ${nb_seaux_5l}::smallint, 
                        ${nb_seaux_22l}::smallint, 
                        ${nb_seaux_120l}::smallint,
                        ${is_ouverte}::boolean, 
                        ${incident_archived}::boolean,
                        ${index_avant}::smallint,
                        ${id_origine}::uuid
                    )
                `;
            }

            // 5. Persister durée + distance par tournée cible
            for (const tid of tourneesCibles) {
                const duree    = dureeParTournee?.[tid] ?? null;
                const distance = distanceParTournee?.[tid] ?? null;
                if (duree !== null || distance !== null) {
                    await tx`
                        UPDATE tournee
                        SET duree_estimee_minutes = ${duree},
                            distance_estimee_km   = ${distance}
                        WHERE tournee_id = ${tid}::uuid
                    `;
                }
            }
        });

        revalidatePath("/planning");
        revalidatePath("/redistribution");

        const nbNew = lignes.filter(l => l.isNew).length;
        const nbMoved = lignes.filter(l => !l.isNew).length;
        console.log(`[API valider] ${nbNew} nouveaux insérés, ${nbMoved} historiques repositionnés, tournées ${idsAnnules.join(', ')} annulées via Delete & Insert`);

        return NextResponse.json({
            success: true,
            insertedCount: nbNew,
            movedCount: nbMoved,
            message: `${nbNew} client(s) redistribués, ${nbMoved} repositionnés (Ecrasement total)`,
        });

    } catch (error: any) {
        console.error("[API valider]", error);
        return NextResponse.json(
            { success: false, error: "Erreur lors de la validation" },
            { status: 500 }
        );
    }
}