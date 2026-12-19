'use client';

import { useState } from 'react';
import { assignerTourneeACollecteur, desassignerTourneeCollecteur } from '@/app/lib/actionsCollecteurs';
import { TourneeDef, Collecteur } from '@/app/lib/definition';
import { PlusIcon, MinusIcon } from '@heroicons/react/24/outline';

interface AssignationTourneeProps {
  tournee: TourneeDef;
  collecteurs: Collecteur[];
  collecteurActuel?: string;
  onAssignationChange?: () => void;
}

export default function AssignationTournee({ 
  tournee, 
  collecteurs, 
  collecteurActuel,
  onAssignationChange 
}: AssignationTourneeProps) {
  const [isAssigning, setIsAssigning] = useState(false);
  const [selectedCollecteur, setSelectedCollecteur] = useState(collecteurActuel || '');

  const handleAssigner = async () => {
    if (!selectedCollecteur) return;
    
    setIsAssigning(true);
    try {
      await assignerTourneeACollecteur(tournee.tournee_id, selectedCollecteur);
      onAssignationChange?.();
    } catch (error) {
      console.error('Erreur lors de l\'assignation:', error);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleDesassigner = async () => {
    if (!collecteurActuel) return;
    
    setIsAssigning(true);
    try {
      await desassignerTourneeCollecteur(tournee.tournee_id, collecteurActuel);
      setSelectedCollecteur('');
      onAssignationChange?.();
    } catch (error) {
      console.error('Erreur lors de la désassignation:', error);
    } finally {
      setIsAssigning(false);
    }
  };

  const collecteurActuelData = collecteurs.find(c => c.collecteur_id === collecteurActuel);

  return (
    <div className="flex items-center space-x-2 p-2 bg-gray-50 rounded">
      {collecteurActuel ? (
        // Tournée déjà assignée
        <div className="flex items-center space-x-2 flex-1">
          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          <span className="text-sm text-gray-700">
            Assigné à: <strong>{collecteurActuelData?.nom}</strong>
          </span>
          <button
            onClick={handleDesassigner}
            disabled={isAssigning}
            className="p-1 text-red-600 hover:bg-red-100 rounded disabled:opacity-50"
            title="Désassigner"
          >
            <MinusIcon className="w-4 h-4" />
          </button>
        </div>
      ) : (
        // Tournée non assignée
        <div className="flex items-center space-x-2 flex-1">
          <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
          <select
            value={selectedCollecteur}
            onChange={(e) => setSelectedCollecteur(e.target.value)}
            className="text-sm border rounded px-2 py-1 flex-1"
            disabled={isAssigning}
          >
            <option value="">Sélectionner un collecteur</option>
            {collecteurs.map(collecteur => (
              <option key={collecteur.collecteur_id} value={collecteur.collecteur_id}>
                {collecteur.nom}
              </option>
            ))}
          </select>
          <button
            onClick={handleAssigner}
            disabled={isAssigning || !selectedCollecteur}
            className="p-1 text-green-600 hover:bg-green-100 rounded disabled:opacity-50"
            title="Assigner"
          >
            <PlusIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
