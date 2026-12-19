import { auth } from '@/auth';
import { NextResponse } from 'next/server';

// Fonction utilitaire pour normaliser les rôles (identique à celle du client)
function normalizeRole(role: string | undefined): 'gestionnaire' | 'collecteur' | undefined {
  if (!role) return undefined;
  const normalized = role.trim().toLowerCase();
  if (normalized === 'gestionnaire' || normalized === 'collecteur') {
    return normalized as 'gestionnaire' | 'collecteur';
  }
  return undefined;
}

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const isAuthPage = nextUrl.pathname.startsWith('/login');
  const isParametresPage = nextUrl.pathname.startsWith('/dashboard/parametres');
  const isCollecteurPage = nextUrl.pathname.startsWith('/collecteur');

  // Redirection si déjà connecté et sur la page de login
  if (isAuthPage) {
    if (isLoggedIn) {
      const userRole = normalizeRole(req.auth?.user?.role);
      if (userRole === 'collecteur') {
        return NextResponse.redirect(new URL('/collecteur', nextUrl));
      } else {
        return NextResponse.redirect(new URL('/dashboard', nextUrl));
      }
    }
    return;
  }

  // Protection de la page paramètres - uniquement pour les gestionnaires
  if (isParametresPage) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL('/login', nextUrl));
    }
    
    const userRole = normalizeRole(req.auth?.user?.role);
    if (userRole !== 'gestionnaire') {
      return NextResponse.redirect(new URL('/not-allowed', nextUrl));
    }
  }

  // Protection de la page collecteur - collecteurs et gestionnaires peuvent y accéder
  if (isCollecteurPage) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL('/login', nextUrl));
    }

    const userRole = normalizeRole(req.auth?.user?.role);
    // Les gestionnaires peuvent accéder à tous les collecteurs
    // Les collecteurs sont limités à leur propre vue (vérification dans page.tsx)
    if (userRole !== 'collecteur' && userRole !== 'gestionnaire') {
      return NextResponse.redirect(new URL('/not-allowed', nextUrl));
    }
  }

  // Protection générale du dashboard
  if (nextUrl.pathname.startsWith('/dashboard')) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL('/login', nextUrl));
    }
    
    // Empêcher les collecteurs d'accéder au dashboard
    const userRole = normalizeRole(req.auth?.user?.role);
    if (userRole === 'collecteur') {
      return NextResponse.redirect(new URL('/not-allowed', nextUrl));
    }
  }
});

export const config = {
  matcher: ['/dashboard/:path*', '/collecteur/:path*', '/login']
};
