'use server-only';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { authConfig } from './auth.config';
import { z } from 'zod';
import postgres from 'postgres';
import type { User } from '@/app/lib/definition';
import bcrypt from 'bcryptjs';

const sqlAuth = postgres(process.env.DATABASE_URL!, { ssl: false });

// On accepte AUTH_* (v5) et on retombe sur NEXTAUTH_* si besoin
const AUTH_SECRET =
    process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;

const AUTH_URL =
    process.env.AUTH_URL ??
    process.env.NEXTAUTH_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');

async function getUser(email: string): Promise<User | undefined> {
  try {
    const rows =
        await sqlAuth`SELECT id, name, email, role, password_hash, created_at, collecteur_id FROM users WHERE email=${email}`;
    return rows[0] as User | undefined;
  } catch (error) {
    console.error('Failed to fetch user:', error);
    throw new Error('Failed to fetch user.');
  }
}

const config = {
  ...authConfig,
  secret: AUTH_SECRET,
  url: AUTH_URL,
  trustHost: true, // important en v5, surtout derrière Docker
  providers: [
    Credentials({
      async authorize(credentials) {
        try {
          const parsedCredentials = z
              .object({
                email: z.string().email(),
                password: z.string().min(6),
              })
              .safeParse(credentials);

          if (parsedCredentials.success) {
            const { email, password } = parsedCredentials.data;
            const user = await getUser(email);
            if (!user) return null;

            const passwordsMatch = await bcrypt.compare(
                password,
                user.password_hash,
            );
            if (passwordsMatch) return user;
          }

          return null;
        } catch (error) {
          console.error('Error in authorize:', error);
          return null;
        }
      },
    }),
  ],
};

export const { auth, signIn, signOut, handlers } = NextAuth(config);