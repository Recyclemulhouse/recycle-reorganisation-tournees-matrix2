import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { sql } from '@/app/lib/db';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { seedTourneesForNewCollecteur } from '@/app/lib/actionsUsers';

// Schéma de validation pour la création d'utilisateur
const CreateUserSchema = z.object({
  name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères'),
  email: z.string().email('Email invalide'),
  password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
  role: z.enum(['gestionnaire', 'collecteur']),
});

// Schéma de validation pour la modification d'utilisateur (partial updates)
// util: convertit null/'' -> undefined
const toUndef = (v: unknown) =>
  v === null || (typeof v === 'string' && v.trim() === '') ? undefined : v;

// Schéma de mise à jour tolérant null/'' et partial
const UpdateUserSchema = z.object({
  id: z.coerce.string(),
  name: z.preprocess(toUndef, z.string().min(2, 'Le nom doit contenir au moins 2 caractères').optional()),
  email: z.preprocess(toUndef, z.string().email('Email invalide').optional()),
  role: z.preprocess(toUndef, z.enum(['gestionnaire', 'collecteur']).optional()),
  password: z.preprocess(
    (v) => (v === null || v === '' ? undefined : v),
    z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères').optional()
  ),
}).refine(
  d => d.name !== undefined || d.email !== undefined || d.role !== undefined || d.password !== undefined,
  { message: 'Aucun champ à mettre à jour.' }
);


// Vérifier si l'utilisateur actuel est gestionnaire
async function checkGestionnaireRole() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'gestionnaire') {
    throw new Error('Accès refusé: rôle gestionnaire requis');
  }
  return session.user;
}

// GET - Récupérer tous les utilisateurs
export async function GET() {
  try {
    await checkGestionnaireRole();

    const result = await sql`
      SELECT id, name, email, role, created_at 
      FROM users 
      ORDER BY created_at DESC
    `;

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs:', error);
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des utilisateurs' },
      { status: 500 }
    );
  }
}

// POST - Créer un nouvel utilisateur
export async function POST(request: NextRequest) {
  try {
    await checkGestionnaireRole();

    const body = await request.json();
    const validatedFields = CreateUserSchema.safeParse(body);

    if (!validatedFields.success) {
      return NextResponse.json(
        { error: 'Données invalides' },
        { status: 400 }
      );
    }

    const { name, email, password, role } = validatedFields.data;

    // Vérifier si l'email existe déjà
    const existingUser = await sql`
      SELECT id FROM users WHERE email = ${email}
    `;

    if (existingUser.rows.length > 0) {
      return NextResponse.json(
        { error: 'Un utilisateur avec cet email existe déjà' },
        { status: 400 }
      );
    }

    // Hasher le mot de passe
    const hashedPassword = await bcrypt.hash(password, 10);

    // Créer l'utilisateur
    const result = await sql`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (${name}, ${email}, ${hashedPassword}, ${role})
      RETURNING id, role, collecteur_id
    `;
    const newUser = result.rows[0];

     // 4) Seed uniquement pour les collecteurs + garde-fou si collecteur_id manquant
     if (newUser.role === 'collecteur') {
      // fallback défensif au cas où
      let collecteurId = newUser.collecteur_id;
      if (!collecteurId) {
        const r = await sql`SELECT collecteur_id FROM users WHERE id = ${newUser.id}`;
        collecteurId = r.rows[0]?.collecteur_id ?? null;
      }
      if (!collecteurId) {
        throw new Error("collecteur_id manquant à la création de l'utilisateur (role=collecteur)");
      }

      await seedTourneesForNewCollecteur(collecteurId); // <-- UUID, pas id integer
    }

    return NextResponse.json(
      { success: 'Utilisateur créé avec succès', id: newUser.id, collecteur_id: newUser.collecteur_id },
      { status: 201 }
    );
  } catch (error) {
    console.error("Erreur lors de la création de l'utilisateur:", error);
    return NextResponse.json({ error: "Erreur lors de la création de l'utilisateur" }, { status: 500 });
  }
}

// PUT - Modifier un utilisateur
export async function PUT(request: NextRequest) {
  try {
    await checkGestionnaireRole();

    const body = await request.json();
    const parsed = UpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? 'Données invalides' },
        { status: 400 }
      );
    }

    const { id, name, email, role, password } = parsed.data;

    // Vérifier l’unicité email seulement si fourni
    if (email) {
      const existing = await sql`SELECT id FROM users WHERE email = ${email} AND id != ${id}`;
      if (existing.rows.length > 0) {
        return NextResponse.json({ error: 'Un utilisateur avec cet email existe déjà' }, { status: 400 });
      }
    }

    // Hasher si mdp fourni
    const hashed = password ? await bcrypt.hash(password, 10) : null;

    // Update conditionnel via COALESCE
    await sql`
      UPDATE users SET
        name = COALESCE(${name ?? null}, name),
        email = COALESCE(${email ?? null}, email),
        role = COALESCE(${role ?? null}, role),
        password_hash = COALESCE(${hashed}, password_hash)
      WHERE id = ${id}
    `;

    return NextResponse.json({ success: 'Utilisateur modifié avec succès' });
  } catch (error) {
    console.error('Erreur lors de la modification de l\'utilisateur:', error);
    return NextResponse.json({ error: 'Erreur lors de la modification de l\'utilisateur' }, { status: 500 });
  }
}

// DELETE - Supprimer un utilisateur
export async function DELETE(request: NextRequest) {
  try {
    const currentUser = await checkGestionnaireRole();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'ID utilisateur requis' },
        { status: 400 }
      );
    }

    // Empêcher la suppression de son propre compte
    if (currentUser.id === id) {
      return NextResponse.json(
        { error: 'Vous ne pouvez pas supprimer votre propre compte' },
        { status: 400 }
      );
    }

    await sql`DELETE FROM users WHERE id = ${id}`;

    return NextResponse.json({ success: 'Utilisateur supprimé avec succès' });
  } catch (error) {
    console.error('Erreur lors de la suppression de l\'utilisateur:', error);
    return NextResponse.json(
      { error: 'Erreur lors de la suppression de l\'utilisateur' },
      { status: 500 }
    );
  }
}
