'use client';

import { useAuth } from "@/app/lib/hooks/useAuth";
import { ShieldExclamationIcon, ArrowLeftIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';

export default function NotAllowed() {
  const { user, isLoading } = useAuth();

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
      <div className="bg-white p-8 rounded-lg shadow-lg max-w-md w-full text-center">
        <ShieldExclamationIcon className="h-16 w-16 text-red-500 mx-auto mb-4" />
        
        <h1 className="text-2xl font-bold text-gray-800 mb-2">
          Accès refusé
        </h1>
        
        <p className="text-gray-600 mb-4">
          Vous n&apos;avez pas les permissions nécessaires pour accéder à cette page.
        </p>
        
        {isLoading ? (
          <div className="bg-gray-100 p-3 rounded-md mb-6">
            <p className="text-sm text-gray-700">
              Chargement des informations utilisateur...
            </p>
          </div>
        ) : user ? (
          <div className="bg-gray-100 p-3 rounded-md mb-6">
            <p className="text-sm text-gray-700">
              <span className="font-semibold">Votre rôle :</span> {user.role}
            </p>
            <p className="text-sm text-gray-700">
              <span className="font-semibold">Votre email :</span> {user.email}
            </p>
          </div>
        ) : null}
        
        <div className="space-y-3">
          {isLoading ? (
            <div className="inline-flex items-center justify-center w-full px-4 py-2 bg-gray-400 text-white rounded-md cursor-not-allowed">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              Chargement...
            </div>
          ) : user && user.role === 'collecteur' ? (
            <Link 
              href="/collecteur"
              className="inline-flex items-center justify-center w-full px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
            >
              <ArrowLeftIcon className="w-4 h-4 mr-2" />
              Aller à votre espace collecteur
            </Link>
          ) : user && user.role === 'gestionnaire' ? (
            <div className="space-y-2">
              <Link 
                href="/dashboard"
                className="inline-flex items-center justify-center w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                <ArrowLeftIcon className="w-4 h-4 mr-2" />
                Aller au dashboard
              </Link>
              <Link 
                href="/collecteur"
                className="inline-flex items-center justify-center w-full px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                <ArrowLeftIcon className="w-4 h-4 mr-2" />
                Voir l&apos;espace collecteur
              </Link>
            </div>
          ) : (
            <Link 
              href="/login"
              className="inline-flex items-center justify-center w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              <ArrowLeftIcon className="w-4 h-4 mr-2" />
              Retour à la connexion
            </Link>
          )}
          
          <p className="text-xs text-gray-500">
            Si vous pensez qu&apos;il s&apos;agit d&apos;une erreur, contactez votre administrateur.
          </p>
        </div>
      </div>
    </div>
  );
}