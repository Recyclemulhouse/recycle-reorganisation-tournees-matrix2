'use server'

import { sql } from '@vercel/postgres';
import { unstable_noStore as noStore } from 'next/cache';
import { timeToSecondes } from './utils';
import type { DispoArret } from './utils';


export async function fetchDisponibilitesParJour(
    entrepriseIds: string[],
    jour: string
): Promise<DispoArret[]> {
    noStore();
    try {
        const data = await sql`
            SELECT DISTINCT ON (entreprise)
                entreprise,
                matin_debut,
                matin_fin,
                apresmidi_debut,
                apresmidi_fin
            FROM disponibilites
            WHERE entreprise = ANY(${entrepriseIds as any})
              AND jour = ${jour}
              AND current IS NOT FALSE
            ORDER BY entreprise, date_modification DESC;
        `;

        return data.rows.map((row: any) => ({
            entrepriseId: row.entreprise,
            matinDebut:     timeToSecondes(row.matin_debut),
            matinFin:       timeToSecondes(row.matin_fin),
            apresmidiDebut: timeToSecondes(row.apresmidi_debut),
            apresmidiFin:   timeToSecondes(row.apresmidi_fin),
        }));
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch disponibilites.' + error);
    }
}