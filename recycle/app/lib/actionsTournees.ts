'use server'
/**
 * OPTIMISATION TEMPORELLE DES ÉCRITURES
 *
 * Pour éviter les timeouts lors de l'écriture d'une trop grande quantité de données :
 *
 * - Les modifications de tournées futures sont limitées à 6 mois maximum
 * - Cette limitation est appliquée via getAllFutureTourneeFromContext() dans tourneeContexte.tsx
 * - Les fonctions suivantes sont automatiquement limitées :
 *   * updateTourneeEntreprise() - modification de tournées
 *   * deleteCurrentAndFutureTourneesEntreprise() - suppression de tournées
 *   * addNewTourneeEntreprise() - ajout de tournées
 *
 * - Job mensuel manuel recommandé pour synchronisation au-delà de 6 mois si nécessaire
 * - Données au-delà de 6 mois doivent être gérées manuellement si besoin
 *
 * Voir documentation complète dans Documentation_Recycle.md
 */
// https://nextjs.org/learn/dashboard-app/mutating-data
import { sql } from '@/app/lib/db';
import { TourneeEntreprise } from './definition';
import { revalidatePath } from 'next/cache';
import { enregistrerIncidentEtMettreEnAttente } from '@/lib/actionsIncident';

// Fonction pour calculer le numéro de semaine ISO
function getWeekNumber(date: Date): number {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}


//TOURNEE

export async function updateTournee(
    date: Date, 
    tournee_id: string,
    tournee_index: number,
    tournee_exceptionnelle: boolean,
    statut_tournee: 'en_cours' | 'non_collecte' | 'terminee',
    heure_debut_tournee: Date | null,
    heure_fin_tournee: Date | null,
  ) {
    try {
      await sql.query(
        `
        UPDATE tournee
        SET 
          date = $1,
          tournee_index = $2,
          tournee_exceptionnelle = $3,
          statut_tournee = $4,
          heure_debut_tournee = $5,
          heure_fin_tournee = $6
        WHERE tournee_id = $7
        `,
        [date, tournee_index, tournee_exceptionnelle, statut_tournee, heure_debut_tournee, heure_fin_tournee, tournee_id]
      );
  
      revalidatePath('/dashboard', 'layout');
      console.log(`La tournée ${tournee_id} a été mise à jour avec succès.`);
    } catch (error) {
      console.error(error);
      throw new Error('Échec de la mise à jour de la tournée : ' + error);
    }
  }

//TOURNEE ENTREPRISE
export async function updateEntrepriseIsOpen(
    tourneeEntrepriseId: string,
    entrepriseId: string,
    collecteurId: string,
    value: boolean
  ) {
    try {
      await sql.query(
        `
          UPDATE tourneeentreprise
          SET is_entreprise_ouverte = $1
          WHERE tournee_id = $2 AND entreprise = $3 AND collecteur_id = $4
        `,
        [value, tourneeEntrepriseId, entrepriseId, collecteurId]
      );

            if (value === false) {
                await enregistrerIncidentEtMettreEnAttente({
                    entrepriseId,
                    collecteurId,
                    tourneeId: tourneeEntrepriseId,
                    type: 'etablissement_ferme',
                    commentaire: null,
                });
            }

      revalidatePath('/dashboard/tournee', 'page');
      console.log(`La tournée entreprise ${tourneeEntrepriseId} pour l'entreprise ${entrepriseId} a été mise à jour avec succès.`);
    } catch (error) {
      console.error(error);
      throw new Error('Échec de la mise à jour de la tournée entreprise : ' + error);
    }
  }
  
// Fonction pour supprimer les tournées entreprises
export async function deleteCurrentAndFutureTourneesEntreprise(entreprise: string, collecteurId: string, tourneeIds: string[]) {
    try {
        const result = await sql.query(  `
      DELETE FROM tourneeentreprise
      WHERE entreprise = $1
        AND collecteur_id = $2
        AND tournee_id = ANY($3::uuid[])
      `, [entreprise, collecteurId, tourneeIds]);

        revalidatePath('/dashboard', 'layout');
        console.log(`${result.rows.length} tournées entreprises supprimées avec succès.`);
        return { success: true, message: `${result.rows.length} tournées supprimées avec succès`, count: result.rows.length };
    } catch (error) {
        console.error('Erreur deleteCurrentAndFutureTourneesEntreprise:', error);
        return { success: false, message: 'Échec de la suppression : ' + (error instanceof Error ? error.message : 'Erreur inconnue') };
    }
}

// Fonction pour supprimer les tournées entreprises
export async function deleteTourneeEntreprise(entreprise: string, tournee_id: string, collecteurId: string) {
    try {
        await sql.query(`
            DELETE FROM tourneeentreprise
            WHERE entreprise = $1
              AND tournee_id = $2
              AND collecteur_id = $3
        `, 
        [entreprise, tournee_id, collecteurId]);

        revalidatePath('/dashboard/tournee', 'page');
        console.log(`Tournée entreprise supprimée avec succès.`);
        return { success: true, message: 'Tournée supprimée avec succès' };
    } catch (error) {
        console.error('Erreur deleteTourneeEntreprise:', error);
        return { success: false, message: 'Échec de la suppression : ' + (error instanceof Error ? error.message : 'Erreur inconnue') };
    }
}

// Fonction pour ajouter les tournées entreprises
export async function addNewTourneeEntreprise(
    entreprise: string,
    table_tournee_id: string[],
    table_tournee_entreprise_index: number[],
    table_date: string[],
    table_commentaire_gestionnaire: string[],
    table_commentaire_collecteur: string[],
    table_nb_seaux_effectif_5l: number[],
    table_nb_seaux_effectif_22l: number[],
    table_nb_seaux_effectif_120l: number[],
    collecteurId: string
  ) {
    try {
      await sql.query(`
        INSERT INTO tourneeentreprise (
          entreprise,
          tournee_id,
          tournee_entreprise_index,
          date,
          commentaire_gestionnaire,
          commentaire_collecteur,
          nb_seaux_effectif_5l,
          nb_seaux_effectif_22l,
          nb_seaux_effectif_120l,
          collecteur_id
        )
        SELECT
          $1::uuid                   AS entreprise,
          data_table.new_tournee_id,
          data_table.new_tournee_entreprise_index,
          data_table.new_date,
          data_table.new_commentaire_gestionnaire,
          data_table.new_commentaire_collecteur,
          data_table.new_nb_seaux_effectif_5l,
          data_table.new_nb_seaux_effectif_22l,
          data_table.new_nb_seaux_effectif_120l,
          $10::uuid                 AS collecteur_id
        FROM (
          SELECT
            unnest($2::uuid[])                AS new_tournee_id,
            unnest($3::smallint[])        AS new_tournee_entreprise_index,
            unnest($4::date[])              AS new_date,
            unnest($5::text[])        AS new_commentaire_gestionnaire,
            unnest($6::text[])          AS new_commentaire_collecteur,
            unnest($7::smallint[])            AS new_nb_seaux_effectif_5l,
            unnest($8::smallint[])           AS new_nb_seaux_effectif_22l,
            unnest($9::smallint[])          AS new_nb_seaux_effectif_120l
        ) AS data_table
        WHERE data_table.new_date <= CURRENT_DATE + INTERVAL '6 months';
      `, [entreprise, table_tournee_id, table_tournee_entreprise_index, table_date,
          table_commentaire_gestionnaire, table_commentaire_collecteur,
          table_nb_seaux_effectif_5l, table_nb_seaux_effectif_22l, table_nb_seaux_effectif_120l,
          collecteurId]);

      console.log(`${table_tournee_id.length} tournées entreprises ont été ajoutées avec succès.`);
      revalidatePath('/dashboard', 'layout');
      return { success: true, message: `${table_tournee_id.length} tournées ajoutées avec succès`, count: table_tournee_id.length };
    } catch (error) {
      console.error('Erreur addNewTourneeEntreprise:', error);
      return { success: false, message: "Échec de l'ajout : " + (error instanceof Error ? error.message : 'Erreur inconnue') };
    }
  }
  


export async function updateTourneeEntreprise(
    entreprise: string,
    table_anciennes_futures_tournees: string[],
    table_tournee_id: string[],
    table_tournee_entreprise_index: number[],
    table_date: string[],
    table_nouveaux_collecteur_id: string[]
  ) {
    try {
        const result = await sql.query(`
            UPDATE tourneeEntreprise
            SET
                tournee_id = data_table.new_tournee_id,
                tournee_entreprise_index = data_table.new_tournee_entreprise_index,
                date = data_table.new_date,
                collecteur_id = data_table.new_collecteur_id
            FROM (
                SELECT
                    unnest($2::uuid[]) as anciennes_futures_tournees,
                    unnest($3::uuid[]) as new_tournee_id,
                    unnest($4::smallint[]) as new_tournee_entreprise_index,
                    unnest($5::date[]) as new_date,
                    unnest($6::uuid[]) as new_collecteur_id
            ) as data_table
            WHERE tourneeEntreprise.entreprise = $1::uuid
            AND tourneeEntreprise.tournee_id = data_table.anciennes_futures_tournees
            AND tourneeEntreprise.collecteur_id = data_table.new_collecteur_id
            AND tourneeEntreprise.date <= CURRENT_DATE + INTERVAL '6 months';
        `, [entreprise, table_anciennes_futures_tournees, table_tournee_id,
            table_tournee_entreprise_index, table_date, table_nouveaux_collecteur_id]);

        revalidatePath('/dashboard', 'layout')
        console.log(`${result.rows.length} tournées entreprises mises à jour avec succès.`);
        return { success: true, message: `${result.rows.length} tournées mises à jour avec succès`, count: result.rows.length };
    } catch (error) {
        console.error('Erreur updateTourneeEntreprise:', error);
        return { success: false, message: 'Échec de la mise à jour : ' + (error instanceof Error ? error.message : 'Erreur inconnue') };
    }
}

// Fonction pour mettre à jour les index tournées entreprises
export async function updateIndexTourneeEntreprise(
    table_tournee_id: string[],
    table_tournee_entreprise_index: number[],
    table_entreprise: string[],
    table_collecteur_id: string[]
)  {
    try {
        const totalRows = table_tournee_id.length;
        console.log(`🔍 updateIndexTourneeEntreprise: ${totalRows} lignes à mettre à jour`);

        // Si plus de 200 lignes, traiter par batches pour éviter les timeouts
        const BATCH_SIZE = 200;
        let totalRowsUpdated = 0;

        if (totalRows > BATCH_SIZE) {
            console.log(`📦 Traitement par batches de ${BATCH_SIZE} lignes...`);

            for (let i = 0; i < totalRows; i += BATCH_SIZE) {
                const end = Math.min(i + BATCH_SIZE, totalRows);
                const batch_tournee_id = table_tournee_id.slice(i, end);
                const batch_entreprise = table_entreprise.slice(i, end);
                const batch_collecteur_id = table_collecteur_id.slice(i, end);
                const batch_index = table_tournee_entreprise_index.slice(i, end);

                console.log(`  Batch ${Math.floor(i / BATCH_SIZE) + 1}: lignes ${i} à ${end}`);

                const result = await sql.query(`
                    WITH updates AS (
                        SELECT
                            unnest($1::uuid[]) as tournee_id,
                            unnest($2::uuid[]) as entreprise,
                            unnest($3::uuid[]) as collecteur_id,
                            unnest($4::smallint[]) as new_tournee_entreprise_index
                    )
                    UPDATE tourneeEntreprise te
                    SET tournee_entreprise_index = u.new_tournee_entreprise_index
                    FROM updates u
                    WHERE te.tournee_id = u.tournee_id
                      AND te.entreprise = u.entreprise
                      AND te.collecteur_id = u.collecteur_id
                      AND te.date <= CURRENT_DATE + INTERVAL '6 months';
                `, [batch_tournee_id, batch_entreprise, batch_collecteur_id, batch_index]);

                totalRowsUpdated += result.rows.length || 0;
            }
        } else {
            // Requête normale si moins de BATCH_SIZE lignes
            const result = await sql.query(`
                WITH updates AS (
                    SELECT
                        unnest($1::uuid[]) as tournee_id,
                        unnest($2::uuid[]) as entreprise,
                        unnest($3::uuid[]) as collecteur_id,
                        unnest($4::smallint[]) as new_tournee_entreprise_index
                )
                UPDATE tourneeEntreprise te
                SET tournee_entreprise_index = u.new_tournee_entreprise_index
                FROM updates u
                WHERE te.tournee_id = u.tournee_id
                  AND te.entreprise = u.entreprise
                  AND te.collecteur_id = u.collecteur_id
                  AND te.date <= CURRENT_DATE + INTERVAL '6 months';
            `, [table_tournee_id, table_entreprise, table_collecteur_id, table_tournee_entreprise_index]);

            totalRowsUpdated = result.rows.length || 0;
        }

        // Revalidation agressive pour s'assurer que toutes les semaines futures sont rechargées
        revalidatePath('/dashboard', 'layout')

        const expectedUpdates = totalRows;

        // Si certaines entreprises n'existaient pas dans certaines semaines, log l'information
        if (totalRowsUpdated < expectedUpdates) {
            const missingCount = expectedUpdates - totalRowsUpdated;
            console.warn(`⚠️ ${missingCount} entreprises n'existent pas dans certaines semaines futures et n'ont pas pu être mises à jour`);
        }

        console.log(`✅ Tous les index des tournées entreprises ont été mis à jour avec succès (${totalRowsUpdated}/${expectedUpdates} tournées).`);

        // Identifier les entreprises manquantes si nécessaire
        let missingDetails = null;
        if (totalRowsUpdated < expectedUpdates) {
            // Récupérer les détails complets des entreprises manquantes
            // IMPORTANT : On ne vérifie que les tournées qui existent réellement dans la base
            const checkQuery = await sql.query(`
                SELECT
                    input.entreprise,
                    input.tournee_id,
                    input.collecteur_id,
                    input.index,
                    e.raison_sociale as entreprise_nom,
                    t.date as tournee_date
                FROM unnest($1::uuid[], $2::uuid[], $3::uuid[], $4::smallint[])
                    AS input(tournee_id, entreprise, collecteur_id, index)
                INNER JOIN Tournee t ON t.tournee_id = input.tournee_id
                LEFT JOIN tourneeEntreprise te
                  ON te.tournee_id = input.tournee_id
                  AND te.entreprise = input.entreprise
                  AND te.collecteur_id = input.collecteur_id
                LEFT JOIN Entreprise e ON e.entreprise = input.entreprise
                WHERE te.entreprise IS NULL
                  AND t.date >= CURRENT_DATE;
            `, [table_tournee_id, table_entreprise, table_collecteur_id, table_tournee_entreprise_index]);

            missingDetails = checkQuery.rows.map(row => ({
                entrepriseId: row.entreprise,
                entrepriseNom: row.entreprise_nom || 'Entreprise inconnue',
                tourneeId: row.tournee_id,
                collecteurId: row.collecteur_id,
                tourneeDate: row.tournee_date,
                position: row.index
            }));

            // Log détaillé dans la console
            console.warn('📋 Détails des entreprises manquantes:');
            missingDetails.forEach(detail => {
                const dateStr = detail.tourneeDate ? new Date(detail.tourneeDate).toLocaleDateString('fr-FR') : 'Date inconnue';
                const dayName = detail.tourneeDate ? new Date(detail.tourneeDate).toLocaleDateString('fr-FR', { weekday: 'long' }) : 'jour inconnu';
                console.warn(`  • ${detail.entrepriseNom} : ${dayName} ${dateStr}, position ${detail.position}, tournee_id: ${detail.tourneeId}`);
            });
        }

        return {
            success: true,
            count: totalRowsUpdated,
            expectedCount: expectedUpdates,
            missingCount: expectedUpdates - totalRowsUpdated,
            missingDetails
        };
    } catch (error) {
        console.error('❌ Erreur updateIndexTourneeEntreprise:', error);
        // Ne plus throw, retourner l'erreur de manière gracieuse
        return {
            success: false,
            count: 0,
            expectedCount: table_tournee_id.length,
            missingCount: table_tournee_id.length,
            error: error instanceof Error ? error.message : 'Erreur inconnue'
        };
    }
}


// Fonction pour créer les entreprises manquantes dans certaines semaines
export async function createMissingTourneeEntreprises(
    missingCompanies: Array<{
        entrepriseId: string;
        entrepriseNom: string;
        tourneeId: string;
        collecteurId: string;
        tourneeDate: Date;
        position: number;
    }>
) {
    try {
        if (!missingCompanies || missingCompanies.length === 0) {
            return { success: false, error: 'Aucune entreprise à créer' };
        }

        console.log(`🔧 Création de ${missingCompanies.length} entrées manquantes...`);

        // Préparer les arrays pour l'insertion batch
        const table_entreprise: string[] = [];
        const table_tournee_id: string[] = [];
        const table_collecteur_id: string[] = [];
        const table_index: number[] = [];
        const table_date: string[] = [];

        missingCompanies.forEach(company => {
            table_entreprise.push(company.entrepriseId);
            table_tournee_id.push(company.tourneeId);
            table_collecteur_id.push(company.collecteurId);
            table_index.push(company.position);
            table_date.push(new Date(company.tourneeDate).toISOString().split('T')[0]);
        });

        // Insertion batch avec valeurs par défaut
        // IMPORTANT : On récupère la date depuis la table Tournee pour éviter les problèmes de fuseau horaire
        const result = await sql.query(`
            WITH input_data AS (
                SELECT
                    unnest($1::uuid[]) as entreprise,
                    unnest($2::uuid[]) as tournee_id,
                    unnest($3::uuid[]) as collecteur_id,
                    unnest($4::smallint[]) as tournee_entreprise_index
            )
            INSERT INTO tourneeEntreprise (
                entreprise,
                tournee_id,
                collecteur_id,
                tournee_entreprise_index,
                date,
                commentaire_gestionnaire,
                commentaire_collecteur,
                incident_archived,
                incident_archived_at,
                nb_seaux_effectif_5l,
                nb_seaux_effectif_22l,
                nb_seaux_effectif_120l,
                is_entreprise_ouverte,
                statut_tournee_entreprise,
                heure_debut_tournee_entreprise,
                heure_fin_tournee_entreprise
            )
            SELECT
                input_data.entreprise,
                input_data.tournee_id,
                input_data.collecteur_id,
                input_data.tournee_entreprise_index,
                t.date,
                '' as commentaire_gestionnaire,
                '' as commentaire_collecteur,
                false as incident_archived,
                NULL as incident_archived_at,
                -1 as nb_seaux_effectif_5l,
                -1 as nb_seaux_effectif_22l,
                -1 as nb_seaux_effectif_120l,
                true as is_entreprise_ouverte,
                NULL as statut_tournee_entreprise,
                NULL as heure_debut_tournee_entreprise,
                NULL as heure_fin_tournee_entreprise
            FROM input_data
            INNER JOIN Tournee t ON t.tournee_id = input_data.tournee_id
            ON CONFLICT (entreprise, tournee_id, collecteur_id) DO NOTHING;
        `, [table_entreprise, table_tournee_id, table_collecteur_id, table_index]);

        revalidatePath('/dashboard', 'layout');

        console.log(`✅ ${result.rows.length} entrées créées avec succès`);

        return {
            success: true,
            count: result.rows.length,
            message: `${result.rows.length} entreprise${result.rows.length > 1 ? 's' : ''} créée${result.rows.length > 1 ? 's' : ''} avec succès`
        };
    } catch (error) {
        console.error('❌ Erreur createMissingTourneeEntreprises:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Erreur inconnue'
        };
    }
}

export async function ajoutCommentaireGestionnaireTourneeEntreprise(tourneeEntreprise: TourneeEntreprise, commentaire_gestionnaire: string) {
    try {


            await sql.query(`
            UPDATE tourneeEntreprise
            SET commentaire_gestionnaire = $1
            WHERE entreprise = $2
                AND tournee_id = $3
                AND collecteur_id = $4
            `,[commentaire_gestionnaire,
                 tourneeEntreprise.entreprise,
                 tourneeEntreprise.tournee_id,
                tourneeEntreprise.collecteur_id]);

            revalidatePath('/dashboard/tournee', 'page')
        console.log(`Toutes les tournées entreprises pour ${tourneeEntreprise.entreprise} ont été mises à jour avec succès.`);
    } catch (error) {
        console.error(error);
        throw new Error('Échec de la mise à jour de la tournée entreprise : ' + error);
    }
}


export async function collecteurModifTourneeEntreprise(collecteurModif : Partial<TourneeEntreprise>) {
    const {
        entreprise,
        tournee_id,
        collecteur_id,
        commentaire_collecteur,
        nb_seaux_effectif_5l,
        nb_seaux_effectif_22l,
        nb_seaux_effectif_120l,
        cas_recurrent,
                is_entreprise_ouverte,
        statut_tournee_entreprise,
        heure_fin_tournee_entreprise
      } = collecteurModif;
    try {

            await sql.query(
            `
             UPDATE tourneeEntreprise
             SET 
                commentaire_collecteur = $1,
                nb_seaux_effectif_5l = $2,
                nb_seaux_effectif_22l = $3,
                nb_seaux_effectif_120l = $4,
                cas_recurrent = $5,
                statut_tournee_entreprise = $6,
                heure_fin_tournee_entreprise = $7
             WHERE entreprise = $8
                 AND tournee_id = $9
                 AND collecteur_id = $10
            `,
            [
                commentaire_collecteur ?? null,
                nb_seaux_effectif_5l ?? null,
                nb_seaux_effectif_22l ?? null,
                nb_seaux_effectif_120l ?? null,
                cas_recurrent ?? null,
                statut_tournee_entreprise ?? null,
                heure_fin_tournee_entreprise ?? null,
                entreprise,
                tournee_id,
                collecteur_id
            ]
            );

            if (entreprise && collecteur_id && cas_recurrent) {
                await enregistrerIncidentEtMettreEnAttente({
                    entrepriseId: entreprise,
                    collecteurId: collecteur_id,
                    tourneeId: tournee_id || null,
                    type: cas_recurrent,
                    commentaire: commentaire_collecteur || null,
                });
            }

            if (entreprise && collecteur_id && is_entreprise_ouverte === false) {
                await enregistrerIncidentEtMettreEnAttente({
                    entrepriseId: entreprise,
                    collecteurId: collecteur_id,
                    tourneeId: tournee_id || null,
                    type: 'etablissement_ferme',
                    commentaire: commentaire_collecteur || null,
                });
            }

            revalidatePath('/dashboard', 'layout')
            revalidatePath('/collecteur', 'page')
        console.log(`Toutes les tournées entreprises pour ${entreprise} ont été mises à jour avec succès.`);
    } catch (error) {
        console.error(error);
        throw new Error('Échec de la mise à jour de la tournée entreprise : ' + error);
    }
}

export async function collecteurModifInitNextTourneeEntreprise(initEntrepriseTournee : Partial<TourneeEntreprise>) {
    const {
        entreprise,
        tournee_id,
        collecteur_id,
        statut_tournee_entreprise,
        heure_debut_tournee_entreprise
      } = initEntrepriseTournee;
    try {

            await sql.query(
            `
            UPDATE tourneeEntreprise
            SET 
                statut_tournee_entreprise = $1,
                heure_debut_tournee_entreprise = $2
            WHERE entreprise = $3
                AND tournee_id = $4
                AND collecteur_id = $5
            `,
            [
                statut_tournee_entreprise ?? null,
                heure_debut_tournee_entreprise ?? null,
                entreprise,
                tournee_id,
                collecteur_id
            ]
            );

            revalidatePath('/dashboard', 'layout')
            revalidatePath('/collecteur', 'page')
        console.log(`Toutes les tournées entreprises pour ${entreprise} ont été mises à jour avec succès.`);
    } catch (error) {
        console.error(error);
        throw new Error('Échec de la mise à jour de la tournée entreprise : ' + error);
    }
}

// Marquer ou dé-marquer un incident comme archivé
export async function setIncidentArchived(
  tourneeId: string,
  entrepriseId: string,
  archived: boolean
) {
  try {
    await sql.query(`
        UPDATE tourneeEntreprise
        SET incident_archived = $1,
            incident_archived_at = CASE
              WHEN $1 = TRUE THEN NOW()
              ELSE NULL
            END
        WHERE tournee_id = $2
          AND entreprise = $3

      `, [archived, tourneeId, entrepriseId]
    );

    revalidatePath('/dashboard/tournee', 'page');
    console.log(
      `Incident (${tourneeId}, ${entrepriseId}) → archived = ${archived}`
    );
  } catch (error) {
    console.error(error);
    throw new Error("Échec de la mise à jour de l'archive incident : " + error);
  }
}


export async function updateTourneeExceptionnelle(
    table_tournee_id: string[],
    table_tournee_exceptionnelle: boolean[]
) {
  try {
    if (table_tournee_id.length !== table_tournee_exceptionnelle.length) {
      throw new Error('Les tableaux table_tournee_id et table_tournee_exceptionnelle doivent avoir la même taille.');
    }
    const cleanedIds = table_tournee_id.map(id => id.replace(/['"]+/g, ''));
    await sql.query(
      `
      UPDATE tournee
      SET tournee_exceptionnelle = data_table.new_tournee_exceptionnelle
      FROM (
        SELECT
          unnest($1::uuid[]) AS tournee_id,
          unnest($2::boolean[]) AS new_tournee_exceptionnelle
        ) AS data_table
      WHERE tournee.tournee_id = data_table.tournee_id
      `,
      [table_tournee_id, table_tournee_exceptionnelle]
    );


        revalidatePath('/dashboard', 'layout');
    console.log(`Les tournées ont été mises à jour avec succès.`);
  } catch (error) {
    console.error(error);
    throw new Error('Échec de la mise à jour de la tournée entreprise : ' + error);
  }
}

// Fonction pour transférer une tournée entreprise d'un collecteur à un autre
export async function transfererTourneeEntrepriseBatch(
    entreprise: string,
    tourneeIds: string[],
    collecteurSource: string,
    collecteurDestination: string
) {
    try {
        if (tourneeIds.length === 0) {
            return { success: true, message: 'Aucune tournée à transférer' };
        }

        // 1. Récupérer toutes les tournées entreprises à transférer
        const tourneesActuelles = await sql.query(`
            SELECT * FROM TourneeEntreprise 
            WHERE entreprise = $1 AND collecteur_id = $2 AND tournee_id = ANY($3)
        `, [entreprise, collecteurSource, tourneeIds]);

        if (tourneesActuelles.rows.length === 0) {
            return {
                success: false,
                message: 'Aucune tournée entreprise trouvée'
            };
        }

        // 2. Récupérer les tournee_index des tournées sources
        const tourneesSources = await sql.query(`
            SELECT tournee_id, tournee_index, date
            FROM Tournee 
            WHERE tournee_id = ANY($1)
        `, [tourneeIds]);

        // 3. Vérifier que le collecteur de destination existe
        const collecteurExiste = await sql.query(`
            SELECT collecteur_id FROM users WHERE collecteur_id = $1 AND role = 'collecteur'
        `, [collecteurDestination]);
        
        if (collecteurExiste.rows.length === 0) {
            return {
                success: false,
                message: `Le collecteur de destination ${collecteurDestination} n'existe pas ou n'est pas un collecteur`
            };
        }

        // 4. Pour chaque tournée, trouver ou créer la tournée correspondante
        const transferData = [];
        
        for (const tourneeSource of tourneesSources.rows) {
            const tourneeData = tourneesActuelles.rows.find(t => t.tournee_id === tourneeSource.tournee_id);
            if (!tourneeData) continue;

            // Chercher la tournée correspondante
            let tourneeCorrespondante = await sql.query(`
                SELECT t.tournee_id 
                FROM Tournee t
                JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
                WHERE ct.collecteur_id = $1 
                AND t.date = $2 
                AND t.tournee_index = $3
            `, [collecteurDestination, tourneeData.date, tourneeSource.tournee_index]);

            // Si pas trouvée, créer la tournée
            if (tourneeCorrespondante.rows.length === 0) {
                const nouvelleTournee = await sql.query(`
                    INSERT INTO Tournee (tournee_id, date, tournee_index, tournee_exceptionnelle, statut_tournee)
                    VALUES (gen_random_uuid(), $1, $2, false, 'non_collecte')
                    RETURNING tournee_id
                `, [tourneeData.date, tourneeSource.tournee_index]);
                
                const nouvelleTourneeId = nouvelleTournee.rows[0].tournee_id;
                
                await sql.query(`
                    INSERT INTO CollecteurTournee (collecteur_id, tournee_id)
                    VALUES ($1, $2)
                `, [collecteurDestination, nouvelleTourneeId]);
                
                tourneeCorrespondante.rows = [{ tournee_id: nouvelleTourneeId }];
            }

            // Calculer le nouvel index
            const tourneesExistantes = await sql.query(`
                SELECT COUNT(*) as count 
                FROM TourneeEntreprise 
                WHERE tournee_id = $1 AND collecteur_id = $2
            `, [tourneeCorrespondante.rows[0].tournee_id, collecteurDestination]);

            const nouvelIndex = parseInt(tourneesExistantes.rows[0].count);

            transferData.push({
                tourneeIdSource: tourneeSource.tournee_id,
                tourneeIdDestination: tourneeCorrespondante.rows[0].tournee_id,
                nouvelIndex,
                tourneeData
            });
        }

        // 5. Effectuer tous les transferts en une seule transaction
        await sql.query('BEGIN');
        
        try {
            // Insérer toutes les nouvelles tournées entreprises
            for (const data of transferData) {
                await sql.query(`
                    INSERT INTO TourneeEntreprise (
                        entreprise, tournee_id, collecteur_id, tournee_entreprise_index, date,
                        commentaire_gestionnaire, commentaire_collecteur, nb_seaux_effectif_5l,
                        nb_seaux_effectif_22l, nb_seaux_effectif_120l, is_entreprise_ouverte,
                        statut_tournee_entreprise, heure_debut_tournee_entreprise, heure_fin_tournee_entreprise,
                        incident_archived, incident_archived_at
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
                    )
                `, [
                    entreprise,
                    data.tourneeIdDestination,
                    collecteurDestination,
                    data.nouvelIndex,
                    data.tourneeData.date,
                    data.tourneeData.commentaire_gestionnaire,
                    data.tourneeData.commentaire_collecteur,
                    data.tourneeData.nb_seaux_effectif_5l,
                    data.tourneeData.nb_seaux_effectif_22l,
                    data.tourneeData.nb_seaux_effectif_120l,
                    data.tourneeData.is_entreprise_ouverte,
                    data.tourneeData.statut_tournee_entreprise,
                    data.tourneeData.heure_debut_tournee_entreprise,
                    data.tourneeData.heure_fin_tournee_entreprise,
                    data.tourneeData.incident_archived,
                    data.tourneeData.incident_archived_at
                ]);
            }

            // Supprimer toutes les anciennes tournées entreprises
            await sql.query(`
                DELETE FROM TourneeEntreprise 
                WHERE entreprise = $1 AND collecteur_id = $2 AND tournee_id = ANY($3)
            `, [entreprise, collecteurSource, tourneeIds]);

            await sql.query('COMMIT');
        } catch (error) {
            await sql.query('ROLLBACK');
            return {
                success: false,
                message: 'Erreur lors de la transaction : ' + (error instanceof Error ? error.message : 'Erreur inconnue')
            };
        }

        revalidatePath('/dashboard', 'layout');
        
        return {
            success: true,
            message: `Transfert effectué avec succès (${transferData.length} tournées transférées)`,
            transferCount: transferData.length
        };

    } catch (error) {
        console.error('Erreur lors du transfert batch:', error);
        return {
            success: false,
            message: 'Échec du transfert batch : ' + (error instanceof Error ? error.message : 'Erreur inconnue')
        };
    }
}

export async function transfererTourneeEntreprise(
    entreprise: string,
    tourneeId: string,
    collecteurSource: string,
    collecteurDestination: string
) {
    try {
        // 1. Récupérer la tournée entreprise actuelle
        const tourneeActuelle = await sql.query(`
            SELECT * FROM TourneeEntreprise 
            WHERE entreprise = $1 AND tournee_id = $2 AND collecteur_id = $3
        `, [entreprise, tourneeId, collecteurSource]);

        if (tourneeActuelle.rows.length === 0) {
            return {
                success: false,
                message: 'Tournée entreprise non trouvée'
            };
        }

        const tourneeData = tourneeActuelle.rows[0];

        // 2. Trouver la tournée correspondante du collecteur de destination (même jour, même tournee_index)
        
        // D'abord, récupérer le tournee_index de la tournée source
        const tourneeSource = await sql.query(`
            SELECT tournee_index 
            FROM Tournee 
            WHERE tournee_id = $1
        `, [tourneeId]);

        if (tourneeSource.rows.length === 0) {
            return {
                success: false,
                message: 'Tournée source non trouvée'
            };
        }

        const tourneeIndexSource = tourneeSource.rows[0].tournee_index;
        
        // Utiliser la date exactement comme elle est stockée, sans aucune conversion
        const dateFormatee = tourneeData.date;
        

                // Vérifier que le collecteur de destination existe
                const collecteurExiste = await sql.query(`
                    SELECT collecteur_id FROM users WHERE collecteur_id = $1 AND role = 'collecteur'
                `, [collecteurDestination]);
                
                if (collecteurExiste.rows.length === 0) {
                    return {
                        success: false,
                        message: `Le collecteur de destination ${collecteurDestination} n'existe pas ou n'est pas un collecteur`
                    };
                }

                // Chercher la tournée correspondante
                const tourneeCorrespondante = await sql.query(`
                    SELECT t.tournee_id 
                    FROM Tournee t
                    JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
                    WHERE ct.collecteur_id = $1 
                    AND t.date = $2 
                    AND t.tournee_index = $3
                `, [collecteurDestination, dateFormatee, tourneeIndexSource]);

                if (tourneeCorrespondante.rows.length === 0) {
                    // Vérifier s'il y a des tournées pour cette date spécifique
                    const debugDate = await sql.query(`
                        SELECT t.tournee_id, t.date, t.tournee_index, ct.collecteur_id
                        FROM Tournee t
                        JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
                        WHERE ct.collecteur_id = $1 AND t.date = $2
                    `, [collecteurDestination, dateFormatee]);
                    
                    // Si aucune tournée n'existe pour cette date, créer la tournée manquante
                    if (debugDate.rows.length === 0) {
                        // Créer la tournée
                        const nouvelleTournee = await sql.query(`
                            INSERT INTO Tournee (tournee_id, date, tournee_index, tournee_exceptionnelle, statut_tournee)
                            VALUES (gen_random_uuid(), $1, $2, false, 'non_collecte')
                            RETURNING tournee_id
                        `, [dateFormatee, tourneeIndexSource]);
                        
                        const nouvelleTourneeId = nouvelleTournee.rows[0].tournee_id;
                        
                        // Assigner la tournée au collecteur
                        await sql.query(`
                            INSERT INTO CollecteurTournee (collecteur_id, tournee_id)
                            VALUES ($1, $2)
                        `, [collecteurDestination, nouvelleTourneeId]);
                        
                        // Utiliser cette nouvelle tournée
                        const nouvelleTourneeCorrespondante = { tournee_id: nouvelleTourneeId };
                        tourneeCorrespondante.rows = [nouvelleTourneeCorrespondante];
                    } else {
                        return {
                            success: false,
                            message: `Aucune tournée correspondante trouvée pour le collecteur de destination. 
                                Collecteur: ${collecteurDestination}, 
                                Date: ${dateFormatee}, 
                                TourneeIndex: ${tourneeIndexSource}`
                        };
                    }
                }

        const nouvelleTourneeId = tourneeCorrespondante.rows[0].tournee_id;

        // 3. Calculer le nouvel index (longueur de la liste existante)
        const tourneesExistantes = await sql.query(`
            SELECT COUNT(*) as count 
            FROM TourneeEntreprise 
            WHERE tournee_id = $1 AND collecteur_id = $2
        `, [nouvelleTourneeId, collecteurDestination]);

        const nouvelIndex = parseInt(tourneesExistantes.rows[0].count);

        // ✅ OPTIMISATION : Transaction pour garantir la cohérence
        await sql.query('BEGIN');
        
        try {
            // 4. Insérer la nouvelle tournée entreprise avec le collecteur de destination
            await sql.query(`
                INSERT INTO TourneeEntreprise (
                    entreprise, tournee_id, collecteur_id, tournee_entreprise_index, date,
                    commentaire_gestionnaire, commentaire_collecteur, nb_seaux_effectif_5l,
                    nb_seaux_effectif_22l, nb_seaux_effectif_120l, is_entreprise_ouverte,
                    statut_tournee_entreprise, heure_debut_tournee_entreprise, heure_fin_tournee_entreprise,
                    incident_archived, incident_archived_at
                ) VALUES (
                    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
                )
            `, [
                entreprise,
                nouvelleTourneeId,
                collecteurDestination,
                nouvelIndex,
                dateFormatee,
                tourneeData.commentaire_gestionnaire,
                tourneeData.commentaire_collecteur,
                tourneeData.nb_seaux_effectif_5l,
                tourneeData.nb_seaux_effectif_22l,
                tourneeData.nb_seaux_effectif_120l,
                tourneeData.is_entreprise_ouverte,
                tourneeData.statut_tournee_entreprise,
                tourneeData.heure_debut_tournee_entreprise,
                tourneeData.heure_fin_tournee_entreprise,
                tourneeData.incident_archived,
                tourneeData.incident_archived_at
            ]);

            // 5. Supprimer l'ancienne tournée entreprise
            await sql.query(`
                DELETE FROM TourneeEntreprise 
                WHERE entreprise = $1 AND tournee_id = $2 AND collecteur_id = $3
            `, [entreprise, tourneeId, collecteurSource]);
            
            await sql.query('COMMIT');
            
        } catch (error) {
            await sql.query('ROLLBACK');
            throw error;
        }



        // ✅ OPTIMISATION : Revalidation unique
        revalidatePath('/dashboard', 'layout');
        
        return {
            success: true,
            message: `Tournée transférée avec succès vers le collecteur de destination`,
            nouvelleTourneeId,
            nouvelIndex
        };

    } catch (error) {
        console.error('Erreur lors du transfert de la tournée entreprise:', error);
        return {
            success: false,
            message: 'Échec du transfert de la tournée entreprise : ' + (error instanceof Error ? error.message : 'Erreur inconnue')
        };
    }
}

// Fonction pour transférer l'intégralité d'une tournée vers un autre collecteur pour un jour spécifique
export async function transfererTourneeComplete(
    tourneeIdSource: string,
    collecteurSource: string,
    collecteurDestination: string,
    jourSemaine: 'lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi',
    tourneeNumber: number = 1
) {
    try {
        // 1. Récupérer toutes les tournées entreprises de la tournée source
        const tourneesEntreprisesSource = await sql.query(`
            SELECT te.*, t.date, t.tournee_index
            FROM TourneeEntreprise te
            JOIN Tournee t ON te.tournee_id = t.tournee_id
            WHERE te.tournee_id = $1 AND te.collecteur_id = $2
            ORDER BY te.tournee_entreprise_index
        `, [tourneeIdSource, collecteurSource]);

        if (tourneesEntreprisesSource.rows.length === 0) {
            return {
                success: false,
                message: 'Aucune tournée entreprise trouvée pour cette tournée'
            };
        }

        // 2. Vérifier que le collecteur de destination existe
        const collecteurExiste = await sql.query(`
            SELECT collecteur_id FROM users WHERE collecteur_id = $1 AND role = 'collecteur'
        `, [collecteurDestination]);
        
        if (collecteurExiste.rows.length === 0) {
            return {
                success: false,
                message: `Le collecteur de destination ${collecteurDestination} n'existe pas ou n'est pas un collecteur`
            };
        }

        // 3. Récupérer la date de référence de la tournée source
        const tourneeSource = await sql.query(`
            SELECT date, tournee_index FROM Tournee WHERE tournee_id = $1
        `, [tourneeIdSource]);

        if (tourneeSource.rows.length === 0) {
            return {
                success: false,
                message: 'Tournée source non trouvée'
            };
        }

        const tourneeIndexSource = tourneeSource.rows[0].tournee_index;

        // 4. Récupérer la semaine de la tournée source
        const dateSource = new Date(tourneeSource.rows[0].date);
        const semaineSource = getWeekNumber(dateSource);
        const anneeSource = dateSource.getFullYear();

        // 5. Récupérer UNE SEULE tournée de la MÊME SEMAINE pour le collecteur de destination
        // sur le jour de semaine spécifié avec le même tournee_index
        const joursSemaine = {
            'lundi': 1, 'mardi': 2, 'mercredi': 3, 'jeudi': 4, 'vendredi': 5
        };
        const jourCible = joursSemaine[jourSemaine];

        const tourneeDestination = await sql.query(`
            SELECT t.tournee_id, t.date
            FROM Tournee t
            JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
            WHERE ct.collecteur_id = $1 
            AND t.tournee_index = $2
            AND EXTRACT(DOW FROM t.date) = $3
            AND EXTRACT(WEEK FROM t.date) = $4
            AND EXTRACT(YEAR FROM t.date) = $5
            ORDER BY t.date
            LIMIT 1
        `, [collecteurDestination, tourneeNumber, jourCible, semaineSource, anneeSource]);

        if (tourneeDestination.rows.length === 0) {
            return {
                success: false,
                message: `Aucune tournée trouvée pour le collecteur de destination le ${jourSemaine}, tournée ${tourneeNumber} dans la même semaine (semaine ${semaineSource})`
            };
        }

        // 6. Vérifier que la tournée de destination est vide
        const tourneeDestinationNonVide = await sql.query(`
            SELECT COUNT(te.entreprise) as nb_entreprises
            FROM TourneeEntreprise te
            WHERE te.tournee_id = $1 AND te.collecteur_id = $2
        `, [tourneeDestination.rows[0].tournee_id, collecteurDestination]);

        if (tourneeDestinationNonVide.rows[0].nb_entreprises > 0) {
            return {
                success: false,
                message: 'La tournée de destination n\'est pas vide. Veuillez d\'abord vider cette tournée.'
            };
        }

        // 7. Récupérer toutes les tournées de la semaine source et destination pour les marquer comme exceptionnelles
        const tourneesSemaineSource = await sql.query(`
            SELECT t.tournee_id, t.tournee_exceptionnelle
            FROM Tournee t
            JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
            WHERE ct.collecteur_id = $1 
            AND EXTRACT(WEEK FROM t.date) = $2
            AND EXTRACT(YEAR FROM t.date) = $3
        `, [collecteurSource, semaineSource, anneeSource]);

        const tourneesSemaineDestination = await sql.query(`
            SELECT t.tournee_id, t.tournee_exceptionnelle
            FROM Tournee t
            JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
            WHERE ct.collecteur_id = $1 
            AND EXTRACT(WEEK FROM t.date) = $2
            AND EXTRACT(YEAR FROM t.date) = $3
        `, [collecteurDestination, semaineSource, anneeSource]);

        // 8. Commencer la transaction
        await sql.query('BEGIN');

        try {
            const tourneeIdDestination = tourneeDestination.rows[0].tournee_id;
            const dateCible = tourneeDestination.rows[0].date;
            
            // Calculer l'index de départ pour cette tournée
            const indexDepart = await sql.query(`
                SELECT COALESCE(MAX(tournee_entreprise_index), 0) + 1 as next_index
                FROM TourneeEntreprise 
                WHERE tournee_id = $1 AND collecteur_id = $2
            `, [tourneeIdDestination, collecteurDestination]);

            const startIndex = indexDepart.rows[0].next_index;

            // Insertion en batch avec unnest
            const entreprises = tourneesEntreprisesSource.rows.map(te => te.entreprise);
            const tourneeIds = tourneesEntreprisesSource.rows.map(() => tourneeIdDestination);
            const collecteurIds = tourneesEntreprisesSource.rows.map(() => collecteurDestination);
            const indexes = tourneesEntreprisesSource.rows.map((_, i) => startIndex + i);
            const dates = tourneesEntreprisesSource.rows.map(() => dateCible);
            const commentairesGestionnaire = tourneesEntreprisesSource.rows.map(te => te.commentaire_gestionnaire);
            const commentairesCollecteur = tourneesEntreprisesSource.rows.map(te => te.commentaire_collecteur);
            const nbSeaux5l = tourneesEntreprisesSource.rows.map(te => te.nb_seaux_effectif_5l);
            const nbSeaux22l = tourneesEntreprisesSource.rows.map(te => te.nb_seaux_effectif_22l);
            const nbSeaux120l = tourneesEntreprisesSource.rows.map(te => te.nb_seaux_effectif_120l);
            const isOuvertes = tourneesEntreprisesSource.rows.map(te => te.is_entreprise_ouverte);
            const statuts = tourneesEntreprisesSource.rows.map(te => te.statut_tournee_entreprise);
            const heuresDebut = tourneesEntreprisesSource.rows.map(te => te.heure_debut_tournee_entreprise);
            const heuresFin = tourneesEntreprisesSource.rows.map(te => te.heure_fin_tournee_entreprise);
            const incidentsArchived = tourneesEntreprisesSource.rows.map(te => te.incident_archived);
            const incidentsArchivedAt = tourneesEntreprisesSource.rows.map(te => te.incident_archived_at);

            // INSERTION EN BATCH
            await sql.query(`
                INSERT INTO TourneeEntreprise (
                    entreprise, tournee_id, collecteur_id, tournee_entreprise_index, date,
                    commentaire_gestionnaire, commentaire_collecteur, nb_seaux_effectif_5l,
                    nb_seaux_effectif_22l, nb_seaux_effectif_120l, is_entreprise_ouverte,
                    statut_tournee_entreprise, heure_debut_tournee_entreprise, heure_fin_tournee_entreprise,
                    incident_archived, incident_archived_at
                )
                SELECT * FROM unnest(
                    $1::uuid[], $2::uuid[], $3::uuid[], $4::smallint[], $5::date[],
                    $6::text[], $7::text[], $8::smallint[], $9::smallint[], $10::smallint[],
                    $11::boolean[], $12::varchar[], $13::timestamp[], $14::timestamp[],
                    $15::boolean[], $16::timestamptz[]
                )
            `, [
                entreprises, tourneeIds, collecteurIds, indexes, dates,
                commentairesGestionnaire, commentairesCollecteur, nbSeaux5l, nbSeaux22l, nbSeaux120l,
                isOuvertes, statuts, heuresDebut, heuresFin, incidentsArchived, incidentsArchivedAt
            ]);

            // 9. Supprimer la tournée source
            await sql.query(`
                DELETE FROM TourneeEntreprise 
                WHERE tournee_id = $1 AND collecteur_id = $2
            `, [tourneeIdSource, collecteurSource]);

            // 10. Marquer les semaines comme exceptionnelles si elles ne le sont pas déjà
            // Semaine source
            const tourneesSourceAExceptionnaliser = tourneesSemaineSource.rows
                .filter(t => !t.tournee_exceptionnelle)
                .map(t => t.tournee_id);
            
            if (tourneesSourceAExceptionnaliser.length > 0) {
                await sql.query(`
                    UPDATE Tournee 
                    SET tournee_exceptionnelle = true 
                    WHERE tournee_id = ANY($1)
                `, [tourneesSourceAExceptionnaliser]);
            }

            // Semaine destination
            const tourneesDestinationAExceptionnaliser = tourneesSemaineDestination.rows
                .filter(t => !t.tournee_exceptionnelle)
                .map(t => t.tournee_id);
            
            if (tourneesDestinationAExceptionnaliser.length > 0) {
                await sql.query(`
                    UPDATE Tournee 
                    SET tournee_exceptionnelle = true 
                    WHERE tournee_id = ANY($1)
                `, [tourneesDestinationAExceptionnaliser]);
            }

            await sql.query('COMMIT');

            // Revalidation
            revalidatePath('/dashboard', 'layout');

            return {
                success: true,
                message: `Transfert effectué avec succès vers la tournée du ${new Date(dateCible).toLocaleDateString('fr-FR')}. Tournée source supprimée. Semaines marquées comme exceptionnelles.`,
                transferCount: tourneesEntreprisesSource.rows.length,
                tourneeDestination: {
                    tourneeId: tourneeIdDestination,
                    date: dateCible,
                    count: tourneesEntreprisesSource.rows.length
                },
                semainesExceptionnelles: {
                    source: tourneesSourceAExceptionnaliser.length,
                    destination: tourneesDestinationAExceptionnaliser.length
                }
            };

        } catch (error) {
            await sql.query('ROLLBACK');
            throw error;
        }

    } catch (error) {
        console.error('Erreur lors du transfert de la tournée:', error);
        return {
            success: false,
            message: 'Échec du transfert de la tournée : ' + (error instanceof Error ? error.message : 'Erreur inconnue')
        };
    }
}

/**
 * SYNCHRONISATION MENSUELLE AUTOMATIQUE
 *
 * Cette fonction synchronise les tournées du mois M+6 avec le template du mois M+5
 * en préservant les données existantes (notamment is_entreprise_ouverte).
 *
 * Stratégie intelligente :
 * - Prend comme référence la DERNIÈRE tournée NON EXCEPTIONNELLE du mois M+5
 * - Ajoute les entreprises manquantes
 * - Supprime les entreprises qui ne sont plus dans le template
 * - RÉORGANISE TOUS LES INDEX pour correspondre exactement au template
 * - Préserve les données métier (is_entreprise_ouverte, commentaires, etc.)
 *
 * Appelé automatiquement chaque mois par le cron Vercel
 */
export async function synchroniserMoisSuivant() {
    try {
        const dateDebut = new Date();
        dateDebut.setMonth(dateDebut.getMonth() + 6); // Mois M+6
        const dateFin = new Date(dateDebut);
        dateFin.setFullYear(dateDebut.getFullYear(), dateDebut.getMonth() + 1, 0); // Dernier jour du mois

        const dateReference = new Date();
        dateReference.setMonth(dateReference.getMonth() + 5); // Mois M+5
        const dateRefFin = new Date(dateReference);
        dateRefFin.setFullYear(dateReference.getFullYear(), dateReference.getMonth() + 1, 0);

        console.log(`🔄 Synchronisation du mois ${dateDebut.toLocaleDateString('fr-FR')} depuis le template de ${dateReference.toLocaleDateString('fr-FR')}`);

        // 1. Récupérer tous les collecteurs actifs
        const collecteurs = await sql.query(`
            SELECT collecteur_id FROM users WHERE role = 'collecteur' AND collecteur_id IS NOT NULL
        `);

        let totalAjoutes = 0;
        let totalPreserves = 0;
        const detailsParCollecteur: any[] = [];

        await sql.query('BEGIN');

        try {
            // Pour chaque collecteur
            for (const collecteur of collecteurs.rows) {
                const collecteurId = collecteur.collecteur_id;
                let ajoutesCollecteur = 0;
                let preservesCollecteur = 0;

                // Pour chaque jour ouvré (lundi=1 à vendredi=5)
                for (let jourSemaine = 1; jourSemaine <= 5; jourSemaine++) {
                    // Pour chaque tournée index (1 à 5)
                    for (let tourneeIndex = 1; tourneeIndex <= 5; tourneeIndex++) {

                        // 2. Trouver LA DERNIÈRE tournée NON EXCEPTIONNELLE du mois M+5 comme référence
                        const tourneeReference = await sql.query(`
                            SELECT t.tournee_id, te.entreprise, te.tournee_entreprise_index, te.commentaire_gestionnaire
                            FROM Tournee t
                            JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
                            JOIN TourneeEntreprise te ON t.tournee_id = te.tournee_id AND te.collecteur_id = ct.collecteur_id
                            WHERE ct.collecteur_id = $1
                            AND t.tournee_index = $2
                            AND EXTRACT(DOW FROM t.date) = $3
                            AND t.date >= $4
                            AND t.date <= $5
                            AND t.tournee_exceptionnelle = false
                            ORDER BY t.date DESC
                            LIMIT 1
                        `, [
                            collecteurId,
                            tourneeIndex,
                            jourSemaine,
                            dateReference.toISOString().split('T')[0],
                            dateRefFin.toISOString().split('T')[0]
                        ]);

                        if (tourneeReference.rows.length === 0) continue; // Pas de référence, skip

                        // Récupérer TOUTES les entreprises de cette tournée de référence
                        const tourneeRefId = tourneeReference.rows[0].tournee_id;
                        const templateComplet = await sql.query(`
                            SELECT entreprise, tournee_entreprise_index, commentaire_gestionnaire
                            FROM TourneeEntreprise
                            WHERE tournee_id = $1 AND collecteur_id = $2
                            ORDER BY tournee_entreprise_index
                        `, [tourneeRefId, collecteurId]);

                        if (templateComplet.rows.length === 0) continue;

                        // Créer le template ordonné
                        const templateOrdonne = templateComplet.rows.map(row => ({
                            entreprise: row.entreprise,
                            indexReference: row.tournee_entreprise_index,
                            commentaire: row.commentaire_gestionnaire
                        }));

                        // 3. Pour chaque tournée du mois M+6 avec ce jour et index
                        const tourneesCibles = await sql.query(`
                            SELECT t.tournee_id, t.date
                            FROM Tournee t
                            JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
                            WHERE ct.collecteur_id = $1
                            AND t.tournee_index = $2
                            AND EXTRACT(DOW FROM t.date) = $3
                            AND t.date >= $4
                            AND t.date <= $5
                            AND t.tournee_exceptionnelle = false
                            ORDER BY t.date
                        `, [
                            collecteurId,
                            tourneeIndex,
                            jourSemaine,
                            dateDebut.toISOString().split('T')[0],
                            dateFin.toISOString().split('T')[0]
                        ]);

                        // Pour chaque tournée cible
                        for (const tourneeCible of tourneesCibles.rows) {
                            const tourneeIdCible = tourneeCible.tournee_id;
                            const dateCible = tourneeCible.date;

                            // 4. Récupérer les entreprises déjà existantes dans cette tournée
                            const entreprisesExistantes = await sql.query(`
                                SELECT entreprise, is_entreprise_ouverte, commentaire_collecteur,
                                       nb_seaux_effectif_5l, nb_seaux_effectif_22l, nb_seaux_effectif_120l,
                                       statut_tournee_entreprise, heure_debut_tournee_entreprise,
                                       heure_fin_tournee_entreprise, incident_archived, incident_archived_at
                                FROM TourneeEntreprise
                                WHERE tournee_id = $1 AND collecteur_id = $2
                            `, [tourneeIdCible, collecteurId]);

                            // Map des entreprises existantes avec leurs données
                            const existantesMap = new Map();
                            for (const row of entreprisesExistantes.rows) {
                                existantesMap.set(row.entreprise, row);
                            }

                            // Set des entreprises du template
                            const templateSet = new Set(templateOrdonne.map(t => t.entreprise));

                            // 5. SUPPRIMER les entreprises qui ne sont plus dans le template
                            const entreprisesASupprimer = [];
                            for (const [entreprise] of existantesMap) {
                                if (!templateSet.has(entreprise)) {
                                    entreprisesASupprimer.push(entreprise);
                                }
                            }

                            if (entreprisesASupprimer.length > 0) {
                                await sql.query(`
                                    DELETE FROM TourneeEntreprise
                                    WHERE tournee_id = $1 AND collecteur_id = $2 AND entreprise = ANY($3)
                                `, [tourneeIdCible, collecteurId, entreprisesASupprimer]);
                            }

                            // 6. RÉORGANISER TOUS LES INDEX et AJOUTER les manquantes
                            const entreprisesAAjouter = [];
                            const entreprisesAMettreAJour = [];

                            for (let i = 0; i < templateOrdonne.length; i++) {
                                const templateItem = templateOrdonne[i];
                                const nouvelIndex = i; // Index basé sur la position dans le template
                                const entreprise = templateItem.entreprise;

                                if (existantesMap.has(entreprise)) {
                                    // Entreprise existe : mettre à jour son index
                                    const existante = existantesMap.get(entreprise);
                                    entreprisesAMettreAJour.push({
                                        entreprise,
                                        nouvelIndex,
                                        // Préserver les données existantes
                                        is_entreprise_ouverte: existante.is_entreprise_ouverte,
                                        commentaire_collecteur: existante.commentaire_collecteur,
                                        nb_seaux_effectif_5l: existante.nb_seaux_effectif_5l,
                                        nb_seaux_effectif_22l: existante.nb_seaux_effectif_22l,
                                        nb_seaux_effectif_120l: existante.nb_seaux_effectif_120l,
                                        statut_tournee_entreprise: existante.statut_tournee_entreprise,
                                        heure_debut_tournee_entreprise: existante.heure_debut_tournee_entreprise,
                                        heure_fin_tournee_entreprise: existante.heure_fin_tournee_entreprise,
                                        incident_archived: existante.incident_archived,
                                        incident_archived_at: existante.incident_archived_at
                                    });
                                    preservesCollecteur++;
                                } else {
                                    // Entreprise manquante : l'ajouter
                                    entreprisesAAjouter.push({
                                        entreprise,
                                        nouvelIndex,
                                        commentaire: templateItem.commentaire
                                    });
                                    ajoutesCollecteur++;
                                }
                            }

                            // Mise à jour des index pour toutes les entreprises existantes
                            if (entreprisesAMettreAJour.length > 0) {
                                const updateArrays = {
                                    entreprises: [] as any[],
                                    indexes: [] as number[]
                                };

                                for (const item of entreprisesAMettreAJour) {
                                    updateArrays.entreprises.push(item.entreprise);
                                    updateArrays.indexes.push(item.nouvelIndex);
                                }

                                await sql.query(`
                                    UPDATE TourneeEntreprise
                                    SET tournee_entreprise_index = data_table.new_index
                                    FROM (
                                        SELECT
                                            unnest($1::uuid[]) as entreprise,
                                            unnest($2::smallint[]) as new_index
                                    ) as data_table
                                    WHERE TourneeEntreprise.entreprise = data_table.entreprise
                                    AND TourneeEntreprise.tournee_id = $3
                                    AND TourneeEntreprise.collecteur_id = $4
                                `, [updateArrays.entreprises, updateArrays.indexes, tourneeIdCible, collecteurId]);
                            }

                            // Insertion des nouvelles entreprises
                            if (entreprisesAAjouter.length > 0) {
                                const insertArrays = {
                                    entreprises: [] as any[],
                                    tourneeIds: [] as any[],
                                    collecteurIds: [] as any[],
                                    indexes: [] as number[],
                                    dates: [] as any[],
                                    commentaires: [] as any[]
                                };

                                for (const item of entreprisesAAjouter) {
                                    insertArrays.entreprises.push(item.entreprise);
                                    insertArrays.tourneeIds.push(tourneeIdCible);
                                    insertArrays.collecteurIds.push(collecteurId);
                                    insertArrays.indexes.push(item.nouvelIndex);
                                    insertArrays.dates.push(dateCible);
                                    insertArrays.commentaires.push(item.commentaire || '');
                                }

                                await sql.query(`
                                    INSERT INTO TourneeEntreprise (
                                        entreprise, tournee_id, collecteur_id, tournee_entreprise_index, date,
                                        commentaire_gestionnaire, commentaire_collecteur,
                                        nb_seaux_effectif_5l, nb_seaux_effectif_22l, nb_seaux_effectif_120l,
                                        is_entreprise_ouverte
                                    )
                                    SELECT * FROM unnest(
                                        $1::uuid[], $2::uuid[], $3::uuid[], $4::smallint[], $5::date[],
                                        $6::text[], $7::text[],
                                        $8::smallint[], $9::smallint[], $10::smallint[],
                                        $11::boolean[]
                                    )
                                `, [
                                    insertArrays.entreprises, insertArrays.tourneeIds, insertArrays.collecteurIds,
                                    insertArrays.indexes, insertArrays.dates, insertArrays.commentaires,
                                    insertArrays.entreprises.map(() => ''),
                                    insertArrays.entreprises.map(() => 0),
                                    insertArrays.entreprises.map(() => 0),
                                    insertArrays.entreprises.map(() => 0),
                                    insertArrays.entreprises.map(() => true) // Par défaut, entreprise ouverte
                                ]);
                            }
                        }
                    }
                }

                totalAjoutes += ajoutesCollecteur;
                totalPreserves += preservesCollecteur;

                if (ajoutesCollecteur > 0 || preservesCollecteur > 0) {
                    detailsParCollecteur.push({
                        collecteurId,
                        ajoutes: ajoutesCollecteur,
                        preserves: preservesCollecteur
                    });
                }
            }

            await sql.query('COMMIT');

            console.log(`✅ Synchronisation terminée : ${totalAjoutes} entreprises ajoutées, ${totalPreserves} préservées`);

            return {
                success: true,
                message: `✅ Synchronisation réussie : ${totalAjoutes} entreprises ajoutées, ${totalPreserves} préservées`,
                totalAjoutes,
                totalPreserves,
                moisCible: dateDebut.toLocaleDateString('fr-FR'),
                moisReference: dateReference.toLocaleDateString('fr-FR'),
                details: detailsParCollecteur
            };

        } catch (error) {
            await sql.query('ROLLBACK');
            console.error('❌ Erreur lors de la synchronisation:', error);
            throw error;
        }

    } catch (error) {
        console.error('Erreur synchroniserMoisSuivant:', error);
        return {
            success: false,
            message: 'Échec de la synchronisation : ' + (error instanceof Error ? error.message : 'Erreur inconnue')
        };
    }
}

// Fonction pour transférer toutes les tournées futures d'un collecteur à un autre (par tranches de 3 mois)
export async function transfererTourneeCompleteFuture(
    tourneeIdSource: string,
    collecteurSource: string,
    collecteurDestination: string,
    jourSemaine: 'lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi',
    tourneeNumber: number = 1,
    offsetMonths: number = 0 // Pour gérer les tranches successives
) {
    try {
        // 1. Récupérer toutes les tournées entreprises de la tournée source
        const tourneesEntreprisesSource = await sql.query(`
            SELECT te.*, t.date, t.tournee_index
            FROM TourneeEntreprise te
            JOIN Tournee t ON te.tournee_id = t.tournee_id
            WHERE te.tournee_id = $1 AND te.collecteur_id = $2
            ORDER BY te.tournee_entreprise_index
        `, [tourneeIdSource, collecteurSource]);

        if (tourneesEntreprisesSource.rows.length === 0) {
            return {
                success: false,
                message: 'Aucune tournée entreprise trouvée pour cette tournée'
            };
        }

        // 2. Calculer la plage de dates (3 mois à partir de offset)
        const dateDebut = new Date();
        dateDebut.setMonth(dateDebut.getMonth() + offsetMonths);
        const dateFin = new Date(dateDebut);
        dateFin.setMonth(dateFin.getMonth() + 3);

        // 3. Récupérer toutes les tournées futures du collecteur source (3 mois)
        const joursSemaine = {
            'lundi': 1, 'mardi': 2, 'mercredi': 3, 'jeudi': 4, 'vendredi': 5
        };
        const jourCible = joursSemaine[jourSemaine];

        const tourneesFuturesSource = await sql.query(`
            SELECT t.tournee_id, t.date, t.tournee_index
            FROM Tournee t
            JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
            WHERE ct.collecteur_id = $1
            AND t.tournee_index = $2
            AND EXTRACT(DOW FROM t.date) = $3
            AND t.date >= $4
            AND t.date < $5
            AND t.tournee_exceptionnelle = false
            ORDER BY t.date
        `, [collecteurSource, tourneeNumber, jourCible, dateDebut.toISOString().split('T')[0], dateFin.toISOString().split('T')[0]]);

        if (tourneesFuturesSource.rows.length === 0) {
            return {
                success: false,
                message: `Aucune tournée future trouvée pour les 3 prochains mois (${dateDebut.toLocaleDateString('fr-FR')} - ${dateFin.toLocaleDateString('fr-FR')})`,
                hasMore: false
            };
        }

        // 4. Commencer la transaction
        await sql.query('BEGIN');

        try {
            let successCount = 0;
            let totalTransferred = 0;

            // Pour chaque tournée future
            for (const tourneeFuture of tourneesFuturesSource.rows) {
                // Trouver ou créer la tournée destination correspondante
                let tourneeDestination = await sql.query(`
                    SELECT t.tournee_id
                    FROM Tournee t
                    JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
                    WHERE ct.collecteur_id = $1
                    AND t.date = $2
                    AND t.tournee_index = $3
                `, [collecteurDestination, tourneeFuture.date, tourneeNumber]);

                let tourneeIdDestination;

                if (tourneeDestination.rows.length === 0) {
                    // Créer la tournée de destination
                    const nouvelleTournee = await sql.query(`
                        INSERT INTO Tournee (tournee_id, date, tournee_index, tournee_exceptionnelle, statut_tournee)
                        VALUES (gen_random_uuid(), $1, $2, false, 'non_collecte')
                        RETURNING tournee_id
                    `, [tourneeFuture.date, tourneeNumber]);

                    tourneeIdDestination = nouvelleTournee.rows[0].tournee_id;

                    await sql.query(`
                        INSERT INTO CollecteurTournee (collecteur_id, tournee_id)
                        VALUES ($1, $2)
                    `, [collecteurDestination, tourneeIdDestination]);
                } else {
                    tourneeIdDestination = tourneeDestination.rows[0].tournee_id;
                }

                // Calculer l'index de départ pour cette tournée
                const indexDepart = await sql.query(`
                    SELECT COALESCE(MAX(tournee_entreprise_index), -1) + 1 as next_index
                    FROM TourneeEntreprise
                    WHERE tournee_id = $1 AND collecteur_id = $2
                `, [tourneeIdDestination, collecteurDestination]);

                const startIndex = indexDepart.rows[0].next_index;

                // Préparer les données pour insertion batch
                const entreprises = tourneesEntreprisesSource.rows.map(te => te.entreprise);
                const tourneeIds = tourneesEntreprisesSource.rows.map(() => tourneeIdDestination);
                const collecteurIds = tourneesEntreprisesSource.rows.map(() => collecteurDestination);
                const indexes = tourneesEntreprisesSource.rows.map((_, i) => startIndex + i);
                const dates = tourneesEntreprisesSource.rows.map(() => tourneeFuture.date);
                const commentairesGestionnaire = tourneesEntreprisesSource.rows.map(te => te.commentaire_gestionnaire);
                const commentairesCollecteur = tourneesEntreprisesSource.rows.map(() => '');
                const nbSeaux5l = tourneesEntreprisesSource.rows.map(te => te.nb_seaux_effectif_5l);
                const nbSeaux22l = tourneesEntreprisesSource.rows.map(te => te.nb_seaux_effectif_22l);
                const nbSeaux120l = tourneesEntreprisesSource.rows.map(te => te.nb_seaux_effectif_120l);

                // Insertion batch
                await sql.query(`
                    INSERT INTO TourneeEntreprise (
                        entreprise, tournee_id, collecteur_id, tournee_entreprise_index, date,
                        commentaire_gestionnaire, commentaire_collecteur, nb_seaux_effectif_5l,
                        nb_seaux_effectif_22l, nb_seaux_effectif_120l, is_entreprise_ouverte
                    )
                    SELECT * FROM unnest(
                        $1::uuid[], $2::uuid[], $3::uuid[], $4::smallint[], $5::date[],
                        $6::text[], $7::text[], $8::smallint[], $9::smallint[], $10::smallint[], $11::boolean[]
                    )
                `, [
                    entreprises, tourneeIds, collecteurIds, indexes, dates,
                    commentairesGestionnaire, commentairesCollecteur, nbSeaux5l, nbSeaux22l, nbSeaux120l,
                    entreprises.map(() => true)
                ]);

                // Supprimer les anciennes tournées entreprises
                await sql.query(`
                    DELETE FROM TourneeEntreprise
                    WHERE tournee_id = $1 AND collecteur_id = $2
                `, [tourneeFuture.tournee_id, collecteurSource]);

                successCount++;
                totalTransferred += tourneesEntreprisesSource.rows.length;
            }

            await sql.query('COMMIT');

            // Revalidation
            revalidatePath('/dashboard', 'layout');

            // Vérifier s'il reste des tournées au-delà
            const checkMore = await sql.query(`
                SELECT COUNT(*) as count
                FROM Tournee t
                JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
                WHERE ct.collecteur_id = $1
                AND t.tournee_index = $2
                AND EXTRACT(DOW FROM t.date) = $3
                AND t.date >= $4
                AND t.tournee_exceptionnelle = false
            `, [collecteurSource, tourneeNumber, jourCible, dateFin.toISOString().split('T')[0]]);

            const hasMore = parseInt(checkMore.rows[0].count) > 0;

            return {
                success: true,
                message: `✅ Migration réussie : ${successCount} tournées migrées (${totalTransferred} entreprises)`,
                successCount,
                totalTransferred,
                dateRange: {
                    debut: dateDebut.toLocaleDateString('fr-FR'),
                    fin: dateFin.toLocaleDateString('fr-FR')
                },
                hasMore,
                nextOffsetMonths: offsetMonths + 3
            };

        } catch (error) {
            await sql.query('ROLLBACK');
            throw error;
        }

    } catch (error) {
        console.error('Erreur lors de la migration des tournées futures:', error);
        return {
            success: false,
            message: 'Échec de la migration : ' + (error instanceof Error ? error.message : 'Erreur inconnue'),
            hasMore: false
        };
    }
}



/**
 * Annule une tournée en mettant son statut à 'annulée'.
 
  @param tourneeId  - UUID de la tournée à annuler
  @param motif      - Raison de l'annulation (ex: "Intempéries", "Manque de personnel")
  @param gestionnaire_id - ID de l'utilisateur gestionnaire qui effectue l'annulation
  @returns { success, message }
 */
export async function annulerTournee(
    tourneeId: string,
    motif: string = '',
    gestionnaire_id: string = ''
): Promise<{ success: boolean; message: string }> {
    try {
        // 1. Vérifier que la tournée existe et n'est pas déjà annulée
        const tourneeExistante = await sql.query(
            `SELECT tournee_id, statut_tournee FROM tournee WHERE tournee_id = $1`,
            [tourneeId]
        );

        if (tourneeExistante.rows.length === 0) {
            return { success: false, message: `Tournée introuvable (id: ${tourneeId})` };
        }

        if (tourneeExistante.rows[0].statut_tournee === 'annulée') {
            return { success: false, message: 'Cette tournée est déjà annulée.' };
        }

        // 2. Mettre à jour le statut de la tournée
        await sql.query(
            `
            UPDATE tournee
            SET statut_tournee = 'annulée'
            WHERE tournee_id = $1
            `,
            [tourneeId]
        );

        // 3. Enregistrer le motif dans un commentaire gestionnaire sur chaque TourneeEntreprise liée
        //    (permet de garder une trace sans modifier le schéma de la table Tournee)
        if (motif.trim().length > 0) {
            const horodatage = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' });
            const commentaire = `[ANNULATION ${horodatage}] ${motif}`;

            await sql.query(
                `
                UPDATE tourneeentreprise
                SET commentaire_gestionnaire = $1
                WHERE tournee_id = $2
                `,
                [commentaire, tourneeId]
            );
        }

        revalidatePath('/dashboard', 'layout');
        revalidatePath('/dashboard/tournee', 'page');

        console.log(` Tournée ${tourneeId} annulée avec succès. Motif : "${motif}"`);
        return { success: true, message: 'La tournée a été annulée avec succès.' };

    } catch (error) {
        console.error(' Erreur annulerTournee :', error);
        return {
            success: false,
            message: 'Échec de l\'annulation : ' + (error instanceof Error ? error.message : 'Erreur inconnue'),
        };
    }
}

/**
 * Récupère les tournées annulées avec le nom du collecteur et la date,
 * pour les afficher dans le dropdown de la page redistribution.
 */
export async function fetchTourneesAnnulees(): Promise<{ key: string; label: string }[]> {
    try {
        const result = await sql.query(`
            SELECT DISTINCT t.tournee_id, t.date, u.name AS collecteur_nom
            FROM tournee t
            JOIN collecteurtournee ct ON ct.tournee_id = t.tournee_id
            JOIN users u ON u.collecteur_id = ct.collecteur_id
            WHERE t.statut_tournee = 'annulée'
              AND t.date >= CURRENT_DATE - INTERVAL '30 days'
            ORDER BY t.date DESC
        `);

        return result.rows.map((row: any) => {
            const d = new Date(row.date);
            const joursSemaine = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
            const jour = joursSemaine[d.getDay()];
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            return {
                key: row.tournee_id,
                label: `Tournée ${jour} ${dd}/${mm} — ${row.collecteur_nom}`,
            };
        });
    } catch (error) {
        console.error('Erreur fetchTourneesAnnulees:', error);
        return [];
    }
}
/**
 * Restaure une tournée annulée en remettant son statut à NULL.
 *
 * @param tourneeId - UUID de la tournée à restaurer
 * @returns { success, message }
 */
export async function restaurerTournee(
    tourneeId: string
): Promise<{ success: boolean; message: string }> {
    try {
        const tourneeExistante = await sql.query(
            `SELECT tournee_id, statut_tournee FROM tournee WHERE tournee_id = $1`,
            [tourneeId]
        );
        if (tourneeExistante.rows.length === 0) {
            return { success: false, message: `Tournée introuvable (id: ${tourneeId})` };
        }
        if (tourneeExistante.rows[0].statut_tournee !== 'annulée') {
            return { success: false, message: 'Cette tournée n\'est pas annulée.' };
        }

        // 1. Restaurer les index originaux des historiques réordonnés
        await sql.query(
            `UPDATE tourneeentreprise
             SET tournee_entreprise_index = index_avant_redistribution,
                 index_avant_redistribution = NULL
             WHERE index_avant_redistribution IS NOT NULL
               AND tournee_id = ANY(
                 SELECT DISTINCT tournee_id FROM tourneeentreprise
                 WHERE commentaire_gestionnaire LIKE $1
             )`,
            [`[REDISTRIBUTION] Depuis tournée annulée ${tourneeId}%`]
        );

        // 2. Supprimer les lignes redistribuées créées depuis cette tournée
        await sql.query(
            `DELETE FROM tourneeentreprise
             WHERE commentaire_gestionnaire LIKE $1`,
            [`[REDISTRIBUTION] Depuis tournée annulée ${tourneeId}%`]
        );

        // 3. Remettre redistribution_validee à false
        await sql.query(
            `UPDATE tournee SET redistribution_validee = FALSE WHERE tournee_id = $1`,
            [tourneeId]
        );

        // 4. Restaurer le statut
        await sql.query(
            `UPDATE tournee SET statut_tournee = NULL WHERE tournee_id = $1`,
            [tourneeId]
        );

        revalidatePath('/dashboard', 'layout');
        revalidatePath('/dashboard/tournee', 'page');
        console.log(`Tournée ${tourneeId} restaurée avec succès.`);
        return { success: true, message: 'La tournée a été restaurée avec succès.' };
    } catch (error) {
        console.error('Erreur restaurerTournee:', error);
        return {
            success: false,
            message: 'Échec de la restauration : ' + (error instanceof Error ? error.message : 'Erreur inconnue'),
        };
    }
}

/**
 * Annule toutes les tournées actives d'une journée.
 * @param date - Format 'yyyy-MM-dd'
 * @returns { success, annuleesCount, message }
 */
export async function annulerToutesLesTourneesduJour(
    date: string,
    motif: string = ''
): Promise<{ success: boolean; annuleesCount: number; message: string }> {
    try {
        const tournees = await sql.query(
            `SELECT tournee_id FROM tournee
             WHERE DATE(date) = $1
               AND (statut_tournee IS NULL OR statut_tournee NOT IN ('annulée', 'terminee'))`,
            [date]
        );

        if (tournees.rows.length === 0) {
            return { success: false, annuleesCount: 0, message: 'Aucune tournée active ce jour.' };
        }

        const ids = tournees.rows.map((r: any) => r.tournee_id);

        await sql.query(
            `UPDATE tournee SET statut_tournee = 'annulée' WHERE tournee_id = ANY($1::uuid[])`,
            [ids]
        );

        if (motif.trim().length > 0) {
            const horodatage = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' });
            const commentaire = `[ANNULATION ${horodatage}] ${motif}`;
            await sql.query(
                `UPDATE tourneeentreprise SET commentaire_gestionnaire = $1
                 WHERE tournee_id = ANY($2::uuid[])`,
                [commentaire, ids]
            );
        }

        revalidatePath('/dashboard', 'layout');

        return {
            success: true,
            annuleesCount: ids.length,
            message: `${ids.length} tournée${ids.length > 1 ? 's' : ''} annulée${ids.length > 1 ? 's' : ''} avec succès.`,
        };
    } catch (error) {
        console.error('Erreur annulerToutesLesTourneesduJour:', error);
        return {
            success: false,
            annuleesCount: 0,
            message: 'Échec : ' + (error instanceof Error ? error.message : 'Erreur inconnue'),
        };
    }
}