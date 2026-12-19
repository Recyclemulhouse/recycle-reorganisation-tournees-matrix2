'use client'
import React, { useState, useEffect } from 'react';
import { Collecteur } from '@/app/lib/definition';
import { fetchAllCollecteurs } from '@/app/lib/data';

interface CollectorSelectorProps {
  selectedCollectorId: string;
  onCollectorChange: (collectorId: string) => void;
  showAllOption?: boolean;
}

export default function CollectorSelector({ 
  selectedCollectorId, 
  onCollectorChange, 
  showAllOption = false 
}: CollectorSelectorProps) {
  const [collecteurs, setCollecteurs] = useState<Collecteur[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadCollecteurs = async () => {
      try {
        const collecteursData = await fetchAllCollecteurs();
        setCollecteurs(collecteursData);
      } catch (error) {
        console.error('Erreur lors du chargement des collecteurs:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadCollecteurs();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 p-2">
        <span className="text-sm text-gray-600">Chargement des collecteurs...</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
      <label htmlFor="collector-select" className="text-sm font-medium text-gray-700">
        Collecteur:
      </label>
      <select
        id="collector-select"
        value={selectedCollectorId}
        onChange={(e) => onCollectorChange(e.target.value)}
        className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      >
        {showAllOption && (
          <option value="">Tous les collecteurs</option>
        )}
        {collecteurs.map((collecteur) => (
          <option key={collecteur.collecteur_id} value={collecteur.collecteur_id}>
            {collecteur.nom}
          </option>
        ))}
      </select>
    </div>
  );
}
