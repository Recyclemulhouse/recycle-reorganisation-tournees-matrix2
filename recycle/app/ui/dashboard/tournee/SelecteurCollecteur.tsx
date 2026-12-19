'use client';

import { Collecteur } from '@/app/lib/definition';
import { UserIcon } from '@heroicons/react/24/outline';

interface SelecteurCollecteurProps {
  onCollecteurChange: (collecteurId: string) => void;
  collecteurSelectionne: string;
  collecteurs: Collecteur[];
  isLoading?: boolean;
}

export default function SelecteurCollecteur({ 
  onCollecteurChange, 
  collecteurSelectionne,
  collecteurs,
  isLoading = false
}: SelecteurCollecteurProps) {

  if (isLoading) {
    return (
      <div className="bg-white p-4 rounded-lg shadow animate-pulse">
        <div className="h-4 bg-gray-200 rounded w-1/4 mb-2"></div>
        <div className="h-10 bg-gray-200 rounded"></div>
      </div>
    );
  }

  return (
    <div className="bg-white p-4 rounded-lg shadow">
      <label className="flex items-center text-sm font-medium text-gray-700 mb-2">
        <UserIcon className="w-4 h-4 mr-2 text-green-600" />
        Collecteur assigné
      </label>
      <select 
        value={collecteurSelectionne}
        onChange={(e) => onCollecteurChange(e.target.value)}
        className="w-full p-2 border border-gray-300 rounded-md focus:ring-green-500 focus:border-green-500 transition-colors"
      >
        <option value="">Tous les collecteurs</option>
        {collecteurs.map(collecteur => (
          <option key={collecteur.collecteur_id} value={collecteur.collecteur_id}>
            {collecteur.nom} ({collecteur.email})
          </option>
        ))}
      </select>
      
      {collecteurs.length === 0 && (
        <p className="text-sm text-gray-500 mt-2">
          Aucun collecteur trouvé. Créez d&apos;abord des utilisateurs avec le rôle &quot;collecteur&quot;.
        </p>
      )}
      
      {collecteurSelectionne && (
        <div className="mt-2 p-2 bg-green-50 rounded text-sm text-green-700">
          Affichage du planning pour : {collecteurs.find(c => c.collecteur_id === collecteurSelectionne)?.nom}
        </div>
      )}
    </div>
  );
}
