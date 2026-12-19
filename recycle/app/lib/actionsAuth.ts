'use server';
 
import { signIn } from '@/auth';
import { AuthError } from 'next-auth';
import { sql } from '@/app/lib/db';

export async function authenticate(
  prevState: string | undefined,
  formData: FormData,
) {
  try {
    // signIn avec redirect: false pour ne PAS déclencher de soft navigation
    await signIn('credentials', {
      email: formData.get('email'),
      password: formData.get('password'),
      redirect: false,
    });

    // Si on arrive ici, la connexion a réussi
    // Déterminer le rôle pour la redirection
    const email = formData.get('email') as string;
    let redirectTo = '/dashboard';
    try {
      const result = await sql`SELECT role FROM users WHERE email = ${email} LIMIT 1`;
      const role = result.rows[0]?.role?.trim().toLowerCase();
      if (role === 'collecteur') {
        redirectTo = '/collecteur';
      }
    } catch {
      // fallback: /dashboard
    }

    // Retourner l'URL de redirection au client (préfixé pour distinguer du message d'erreur)
    return `__REDIRECT__${redirectTo}`;
} catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case 'CredentialsSignin':
          return 'Identifiants erronés.';
        default:
          return 'Quelque chose sest mal passé.';
      }
    }
    throw error;
  }
}