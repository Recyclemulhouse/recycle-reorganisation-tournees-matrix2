'use client';

import { ReactNode } from 'react';
import { useRequireAuth } from '@/app/lib/hooks/useAuth';
import { ShieldExclamationIcon } from '@heroicons/react/24/outline';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: 'gestionnaire' | 'collecteur';
  fallback?: ReactNode;
}

export default function ProtectedRoute({ 
  children, 
  requiredRole, 
  fallback 
}: ProtectedRouteProps) {
  const { isAuthorized, isLoading, user } = useRequireAuth(requiredRole);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-green-800"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <ShieldExclamationIcon className="h-16 w-16 text-red-500 mb-4" />
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Accès refusé</h1>
        <p className="text-gray-600">Vous n&apos;avez pas les permissions nécessaires pour accéder à cette page.</p>
        {requiredRole && (
          <p className="text-sm text-gray-500 mt-2">
            Rôle requis: {requiredRole} | Votre rôle: {user?.role || 'Non défini'}
          </p>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
