'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

// Fonction utilitaire pour normaliser les rôles
function normalizeRole(role: string | undefined): 'gestionnaire' | 'collecteur' | undefined {
  if (!role) return undefined;
  const normalized = role.trim().toLowerCase();
  if (normalized === 'gestionnaire' || normalized === 'collecteur') {
    return normalized as 'gestionnaire' | 'collecteur';
  }
  return undefined;
}

export function useAuth(requiredRole?: 'gestionnaire' | 'collecteur') {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading') return;

    if (!session) {
      router.push('/login');
      return;
    }

    if (requiredRole && session.user.role !== requiredRole) {
      router.push('/not-allowed');
      return;
    }
  }, [session, status, requiredRole, router]);

  // Normaliser le rôle de l'utilisateur
  const normalizedUserRole = normalizeRole(session?.user?.role);

  return {
    session,
    status,
    user: session?.user ? {
      ...session.user,
      role: normalizedUserRole || 'Non défini'
    } : undefined,
    isAuthenticated: !!session,
    isLoading: status === 'loading',
    hasRole: (role: 'gestionnaire' | 'collecteur') => {
      const userRole = normalizeRole(session?.user?.role);
      const requiredRoleNormalized = normalizeRole(role);
      return userRole === requiredRoleNormalized;
    },
  };
}

export function useRequireAuth(requiredRole?: 'gestionnaire' | 'collecteur') {
  const auth = useAuth(requiredRole);
  
  if (auth.isLoading) {
    return { ...auth, isAuthorized: false };
  }

  if (!auth.isAuthenticated) {
    return { ...auth, isAuthorized: false };
  }

  if (requiredRole && !auth.hasRole(requiredRole)) {
    return { ...auth, isAuthorized: false };
  }

  return { ...auth, isAuthorized: true };
}
