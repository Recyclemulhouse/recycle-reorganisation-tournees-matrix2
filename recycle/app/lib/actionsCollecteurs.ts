'use server'
import { sql } from '@/app/lib/db';
import { revalidatePath } from 'next/cache';

// Assigner une tournée à un collecteur
export async function assignerTourneeACollecteur(
  tourneeId: string, 
  collecteurId: string
) {
  try {
    // Vérifier si l'assignation existe déjà
    const existingAssignment = await sql`
      SELECT * FROM CollecteurTournee 
      WHERE tournee_id = ${tourneeId} AND collecteur_id = ${collecteurId}
    `;

    if (existingAssignment.rows.length === 0) {
      await sql`
        INSERT INTO CollecteurTournee (collecteur_id, tournee_id)
        VALUES (${collecteurId}, ${tourneeId})
      `;
      console.log(`Tournée ${tourneeId} assignée au collecteur ${collecteurId}`);
    }

    revalidatePath('/dashboard', 'layout');
    revalidatePath('/collecteur', 'layout');
  } catch (error) {
    console.error('Erreur lors de l\'assignation:', error);
    throw new Error('Échec de l\'assignation de la tournée : ' + error);
  }
}

// Désassigner une tournée d'un collecteur
export async function desassignerTourneeCollecteur(
  tourneeId: string, 
  collecteurId: string
) {
  try {
    await sql`
      DELETE FROM CollecteurTournee 
      WHERE tournee_id = ${tourneeId} AND collecteur_id = ${collecteurId}
    `;

    revalidatePath('/dashboard', 'layout');
    revalidatePath('/collecteur', 'layout');
    console.log(`Tournée ${tourneeId} désassignée du collecteur ${collecteurId}`);
  } catch (error) {
    console.error('Erreur lors de la désassignation:', error);
    throw new Error('Échec de la désassignation de la tournée : ' + error);
  }
}

// Récupérer le collecteur assigné à une tournée
export async function getCollecteurByTournee(tourneeId: string): Promise<string | null> {
  try {
    const result = await sql`
      SELECT collecteur_id FROM CollecteurTournee 
      WHERE tournee_id = ${tourneeId}
      LIMIT 1
    `;

    return result.rows.length > 0 ? result.rows[0].collecteur_id : null;
  } catch (error) {
    console.error('Erreur lors de la récupération du collecteur:', error);
    return null;
  }
}

// Réassigner une tournée d'un collecteur à un autre
export async function reassignerTournee(
  tourneeId: string,
  ancienCollecteurId: string,
  nouveauCollecteurId: string
) {
  try {
    await sql`
      UPDATE CollecteurTournee 
      SET collecteur_id = ${nouveauCollecteurId}
      WHERE tournee_id = ${tourneeId} AND collecteur_id = ${ancienCollecteurId}
    `;

    revalidatePath('/dashboard', 'layout');
    revalidatePath('/collecteur', 'layout');
    console.log(`Tournée ${tourneeId} réassignée de ${ancienCollecteurId} vers ${nouveauCollecteurId}`);
  } catch (error) {
    console.error('Erreur lors de la réassignation:', error);
    throw new Error('Échec de la réassignation de la tournée : ' + error);
  }
}

// Assigner toutes les tournées futures d'un pattern à un collecteur
export async function assignerTourneesFutures(
  collecteurId: string,
  dateDebut: Date,
  dateFin: Date,
  joursSemaine: number[], // [1,2,3,4,5] pour lundi à vendredi
  tourneeIndex: number
) {
  try {
    const formattedDateDebut = dateDebut.toISOString().split('T')[0];
    const formattedDateFin = dateFin.toISOString().split('T')[0];
    
    // Récupérer les tournées correspondantes
    const tournees = await sql.query(`
      SELECT tournee_id FROM Tournee 
      WHERE date BETWEEN $1 AND $2
      AND tournee_index = $3
      AND EXTRACT(DOW FROM date) = ANY($4)
    `, [formattedDateDebut, formattedDateFin, tourneeIndex, joursSemaine]);

    // Assigner chaque tournée
    for (const tournee of tournees.rows) {
      await assignerTourneeACollecteur(tournee.tournee_id, collecteurId);
    }

    console.log(`${tournees.rows.length} tournées assignées au collecteur ${collecteurId}`);
  } catch (error) {
    console.error('Erreur lors de l\'assignation en masse:', error);
    throw new Error('Échec de l\'assignation des tournées futures : ' + error);
  }
}
