'use server-only';
import { sql } from '@/app/lib/db';
import { cookies } from 'next/headers';

function getBaseUrl() {
  // 1) Si tu exposes volontairement une API publique côté client/serveur
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  // 2) En prod Vercel (sans protocole dans VERCEL_URL)
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  // 3) Local dev
  return 'http://localhost:3000';
}

// Créer un nouvel utilisateur
export async function createUser(formData: FormData) {
  try {
    const baseUrl = getBaseUrl();
    const response = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: {
       'Content-Type': 'application/json',
       // Forward cookies pour que auth() voie la session
       cookie: cookies().toString(),
      },
      body: JSON.stringify({
        name: formData.get('name'),
        email: formData.get('email'),
        password: formData.get('password'),
        role: formData.get('role'),
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Erreur lors de la création de l\'utilisateur' };
    }

    return { success: 'Utilisateur créé avec succès' };
  } catch (error) {
    console.error('Erreur lors de la création de l\'utilisateur:', error);
    return { error: 'Erreur lors de la création de l\'utilisateur' };
  }
}

// Modifier un utilisateur
export async function updateUser(formData: FormData) {
  try {
    const baseUrl = getBaseUrl();
    const response = await fetch(`${baseUrl}/api/users`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookies().toString(),
      },
      body: JSON.stringify({
        id: formData.get('id'),
        name: formData.get('name'),
        email: formData.get('email'),
        role: formData.get('role'),
        password: formData.get('password'),
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Erreur lors de la modification de l\'utilisateur' };
    }

    return { success: 'Utilisateur modifié avec succès' };
  } catch (error) {
    console.error('Erreur lors de la modification de l\'utilisateur:', error);
    return { error: 'Erreur lors de la modification de l\'utilisateur' };
  }
}

// Supprimer un utilisateur
export async function deleteUser(id: string) {
  try {
    const baseUrl = getBaseUrl();
    const response = await fetch(`${baseUrl}/api/users?id=${id}`, {
      method: 'DELETE',
      headers: {
        cookie: cookies().toString(),
      },
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Erreur lors de la suppression de l\'utilisateur' };
    }

    return { success: 'Utilisateur supprimé avec succès' };
  } catch (error) {
    console.error('Erreur lors de la suppression de l\'utilisateur:', error);
    return { error: 'Erreur lors de la suppression de l\'utilisateur' };
  }
}

// Récupérer tous les utilisateurs (pour les gestionnaires)
export async function getAllUsers() {
  try {
    const baseUrl = getBaseUrl();
    const response = await fetch(`${baseUrl}/api/users`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        cookie: cookies().toString(),
      },
    });

    if (!response.ok) {
      throw new Error('Erreur lors de la récupération des utilisateurs');
    }

    return await response.json();
  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs:', error);
    throw new Error('Erreur lors de la récupération des utilisateurs');
  }
}


export async function seedTourneesForNewCollecteur(collecteurId: string) {
  if (!collecteurId) {
    throw new Error('seedTourneesForNewCollecteur: collecteurId manquant');
  }

  await sql.query(`
    WITH days AS (
      SELECT dd::date AS d
      FROM generate_series(CURRENT_DATE, CURRENT_DATE + INTERVAL '2 years' - INTERVAL '1 day', INTERVAL '1 day') dd
      WHERE EXTRACT(ISODOW FROM dd) BETWEEN 1 AND 5          -- Lundi(1) → Vendredi(5)
    ),
    idx AS (
      SELECT generate_series(1, 5) AS tournee_index          -- 5 tournées par jour
    ),
    to_insert AS (
      SELECT
        gen_random_uuid() AS tournee_id,
        d.d               AS date,
        i.tournee_index   AS tournee_index
      FROM days d
      CROSS JOIN idx i
    ),
    ins AS (
      INSERT INTO Tournee (tournee_id, date, tournee_index)
      SELECT tournee_id, date, tournee_index
      FROM to_insert
      RETURNING tournee_id
    )
    INSERT INTO CollecteurTournee (collecteur_id, tournee_id)
    SELECT $1::uuid, ins.tournee_id
    FROM ins
    ON CONFLICT (collecteur_id, tournee_id) DO NOTHING;
  `, [collecteurId]);
}