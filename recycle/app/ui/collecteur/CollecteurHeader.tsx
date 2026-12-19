'use client';

import { signOut } from 'next-auth/react';
import { ArrowRightOnRectangleIcon } from '@heroicons/react/24/outline';
import { useSession } from 'next-auth/react';
import { Collecteur } from '@/app/lib/definition';
import SelecteurCollecteurGestionnaire from './SelecteurCollecteurGestionnaire';

interface CollecteurHeaderProps {
  collecteurs?: Collecteur[];
  collecteurActuelId?: string;
}

export default function CollecteurHeader({ collecteurs = [], collecteurActuelId }: CollecteurHeaderProps) {
  const { data: session } = useSession();

  const handleSignOut = async () => {
    await signOut({ callbackUrl: '/login' });
  };

  const isGestionnaire = session?.user?.role === 'gestionnaire';

  return (
    <div className="sticky top-0 z-10 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center justify-between px-4 py-3">
        {/* Logo/Titre */}
        <div className="flex items-center space-x-4">
          <h1 className="text-lg font-semibold text-green-800">
            Espace Collecteur
          </h1>

          {/* Sélecteur de collecteur (uniquement pour les gestionnaires) */}
          {isGestionnaire && collecteurs.length > 0 && collecteurActuelId && (
            <SelecteurCollecteurGestionnaire
              collecteurs={collecteurs}
              collecteurActuelId={collecteurActuelId}
            />
          )}
        </div>

        {/* Informations utilisateur et bouton déconnexion */}
        <div className="flex items-center space-x-3">
          {/* Informations utilisateur (visible sur desktop) */}
          <div className="hidden sm:block text-sm text-gray-600">
            <span className="font-medium">{session?.user?.name || session?.user?.email}</span>
          </div>

          {/* Bouton déconnexion */}
          <button
            onClick={handleSignOut}
            className="flex items-center space-x-2 px-3 py-2 text-sm font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
            title="Se déconnecter"
          >
            <ArrowRightOnRectangleIcon className="w-4 h-4" />
            <span className="hidden sm:inline">Déconnexion</span>
          </button>
        </div>
      </div>
    </div>
  );
}
