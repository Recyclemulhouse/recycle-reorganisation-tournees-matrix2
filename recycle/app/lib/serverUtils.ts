'use server-only';

import { sql } from '@/app/lib/db';
import { PublicUser } from '@/app/lib/definition';

// Fonction pour récupérer tous les utilisateurs directement depuis la base de données
export async function getUsersFromDatabase(): Promise<PublicUser[]> {
  try {
    const result = await sql`
      SELECT id, name, email, role, created_at 
      FROM users 
      ORDER BY created_at DESC
    `;

    return result.rows.map(row => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      created_at: row.created_at
    }));
  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs depuis la base de données:', error);
    return [];
  }
}
