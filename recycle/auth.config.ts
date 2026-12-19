
import type { NextAuthConfig } from 'next-auth';
 
export const authConfig = {
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 jours
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id = user.id;
        token.collecteur_id = user.collecteur_id;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as 'gestionnaire' | 'collecteur';
        session.user.collecteur_id = token.collecteur_id as string;
      }
      return session;
    },
    async authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnDashboard = nextUrl.pathname.startsWith('/dashboard');
      const isOnCollecteur = nextUrl.pathname.startsWith('/collecteur');
      const isOnLogin = nextUrl.pathname === '/login';
      
      // Si l'utilisateur est connecté et sur la page de login, le rediriger selon son rôle
      if (isOnLogin && isLoggedIn) {
        if (auth.user.role === 'collecteur') {
          return Response.redirect(new URL('/collecteur', nextUrl));
        } else {
          return Response.redirect(new URL('/dashboard', nextUrl));
        }
      }
      
      // Protection du dashboard - seuls les gestionnaires peuvent y accéder
      if (isOnDashboard) {
        if (!isLoggedIn) {
          return false; // Redirect unauthenticated users to login page
        }
        
        // Seuls les gestionnaires peuvent accéder au dashboard
        if (auth.user.role !== 'gestionnaire') {
          return Response.redirect(new URL('/collecteur', nextUrl));
        }
        return true;
      }
      
      // Protection de la page collecteur - les gestionnaires peuvent aussi y accéder
      if (isOnCollecteur) {
        if (!isLoggedIn) {
          return false; // Redirect unauthenticated users to login page
        }
        
        // Les gestionnaires peuvent accéder partout, seuls les collecteurs sont limités
        if (auth.user.role !== 'collecteur' && auth.user.role !== 'gestionnaire') {
          return Response.redirect(new URL('/dashboard', nextUrl));
        }
        return true;
      }
      
      return true;
    },
  },
  providers: [], // Les providers seront définis dans auth.ts
} satisfies NextAuthConfig;