// app/ui/collecteur/CollecteValidation.tsx
'use client';
import React, { useState } from 'react';
import { CheckCircleIcon } from '@heroicons/react/24/solid';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
// import { pointageCollecte } from '@/app/lib/actionsTournees'; // fonction API à créer ou adapter

const CollecteValidation = () => {
  // Supposons que useTourneesEntreprise renvoie une liste de tournées entreprises
//   const { tourneeEntreprises, refreshTournees } = useTourneesEntreprise();
//   // On considère qu'une entreprise validée a par exemple une propriété `collecte_validee` à true
//   const currentEntreprise = tourneeEntreprises.find(e => !e.collecte_validee);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

//   const handleValidate = async () => {
//     if (!currentEntreprise) return;
//     setLoading(true);
//     setError(null);
//     try {
//       // pointageCollecte est une fonction asynchrone qui effectue le pointage pour l'entreprise
//     //   await pointageCollecte(currentEntreprise.tournee_id, currentEntreprise.entreprise);
//       // Rafraîchir le contexte pour refléter la validation
//       refreshTournees();
//     } catch (err) {
//       console.error(err);
//       setError('Erreur lors de la validation');
//     }
//     setLoading(false);
//   };

  if (1<2) {
    return (
      <div className="fixed bottom-0 w-full p-4 bg-white shadow-lg">
        <div className="max-w-md mx-auto text-center text-green-800 font-bold">
          Tournée terminée
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 w-full p-4 bg-white shadow-lg z-30">
      <div className="max-w-md mx-auto bg-green-100 p-4 rounded-lg flex flex-col items-center">
        <h3 className="text-xl font-bold mb-2">Collecte en cours</h3>
        <p className="mb-4 text-center">
          entreprise {/* Vous pouvez ajouter d'autres infos si besoin */}
        </p>
        {error && <div className="text-red-500 mb-2">{error}</div>}
        <button
          
          disabled={loading}
          className="bg-green-800 text-white px-4 py-2 rounded-lg flex items-center"
        >
          {loading ? 'Validation...' : (<><CheckCircleIcon className="w-5 h-5 mr-2" /> Valider la collecte</>)}
        </button>
      </div>
    </div>
  );
};

export default CollecteValidation;
