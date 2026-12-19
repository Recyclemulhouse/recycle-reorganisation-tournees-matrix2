'use client'
import React, { useRef, useState } from 'react';
import Entreprise from './entreprise';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import DataSeauxCaParTourneeCollecteur from './DataSeauxCaParTourneeCollecteur';
import { collecteurModifInitNextTourneeEntreprise, updateTournee } from '@/app/lib/actionsTournees';
import { useTournee } from '@/app/contexte/tourneeContexte';
import { TourneeEntreprise } from '@/app/lib/definition';
import { useRefreshData } from '../dashboard/tournee/gestionnaire';

interface TourneeCollecteurProps {
  tournee_id: string;
  nbTournee: number;
}

const TourneeCollecteur = ({ tournee_id, nbTournee }: TourneeCollecteurProps) => {
  const dropRef = useRef<HTMLDivElement>(null);
  const { getTourneeById } = useTournee();
  const { getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
  const [showTerminee, setShowTerminee] = useState(true);
  const refreshData = useRefreshData();
  const entreprises = getTourneesEntrepriseByTourneeId(tournee_id);
  
  const initialDroppedItems = entreprises
    .sort((a, b) => a.tournee_entreprise_index - b.tournee_entreprise_index);
  
  const tournee = getTourneeById(tournee_id);
  
  const handleCommencerTournee = () => {
    if (!tournee) return;
    // On considère que si le statut est null (non renseigné) ou 'non_collecte', la tournée peut être démarrée
    if (tournee.statut_tournee === null || tournee.statut_tournee === 'non_collecte') {
      const now = new Date();
      updateTournee(
        new Date(tournee.date), 
        tournee.tournee_id,
        tournee.tournee_index,
        tournee.tournee_exceptionnelle,
        'en_cours',
        now,           // Enregistrement de l'heure de début
        tournee.heure_fin_tournee // On conserve l'heure de fin déjà renseignée (souvent null à ce stade)
      );
  
      // Récupérer toutes les entreprises de la tournée (pas seulement les ouvertes)
      const toutesEntreprises = getTourneesEntrepriseByTourneeId(tournee_id);
      
      // Trouver la première entreprise ouverte
      const firstEntrepriseOuverte = toutesEntreprises
        .sort((a, b) => a.tournee_entreprise_index - b.tournee_entreprise_index)
        .find(e => e.is_entreprise_ouverte);
        
      if (firstEntrepriseOuverte) {
        const initEntrepriseTournee: Partial<TourneeEntreprise> = {
          entreprise: firstEntrepriseOuverte.entreprise,
          tournee_id: firstEntrepriseOuverte.tournee_id,
          collecteur_id: firstEntrepriseOuverte.collecteur_id,
          statut_tournee_entreprise: 'en_cours',
          heure_debut_tournee_entreprise: now,
        };
        collecteurModifInitNextTourneeEntreprise(initEntrepriseTournee);
      }
    }
    refreshData();
  };

  const handleTerminerTournee = () => {
    if (!tournee) return;
    const now = new Date();
    updateTournee(
      tournee.date,
      tournee.tournee_id,
      tournee.tournee_index,
      tournee.tournee_exceptionnelle,
      'terminee',
      tournee.heure_debut_tournee,
      now
    );
    refreshData();
  };

  const toggleShowTerminees = () => {
    setShowTerminee(!showTerminee); // Change l'état d'affichage des entreprises terminées
  };

  // Vérifier si toutes les entreprises ouvertes de la tournée sont terminées
  const entreprisesOuvertes = entreprises.filter(e => e.is_entreprise_ouverte);
  const allTerminees = entreprisesOuvertes.length > 0 && entreprisesOuvertes.every(e => e.statut_tournee_entreprise === 'terminee');
  

  return (
    <div ref={dropRef} className="w-11/12 flex flex-col drop-zone">
      <div 
          className={`flex justify-between items-center rounded-t-md p-5 text-white cursor-pointer 
            ${tournee?.statut_tournee === 'en_cours' ? 'bg-indigo-600' : 'bg-green-800'}
            ${tournee?.statut_tournee === 'terminee' ? 'hover:bg-green-700'  : '' }
            `}
        onClick={() =>   {if (tournee?.statut_tournee === 'terminee') {
          toggleShowTerminees();
        }}}
      >
        <h2 className="tracking-wider">Tournée {nbTournee}</h2>
        {/* Bouton Commencer */}
        {entreprises.length > 0 &&
         (tournee?.statut_tournee === null || tournee?.statut_tournee === 'non_collecte') && (
           <button 
             className="bg-white text-green-800 text-sm px-2 py-1 sm:px-3 sm:py-1.5 rounded-md hover:bg-green-100 active:scale-95 transition 
                        w-full max-w-[100px] h-[30px] flex items-center justify-center mx-auto sm:w-auto"
             onClick={handleCommencerTournee}
           >
             Commencer
           </button>
         )}

        {/* Affichage du statut si la tournée est en cours et que toutes les entreprises ne sont pas terminées */}
        {tournee?.statut_tournee === 'en_cours' && (
          <p>En cours</p>
        )}

        {/* Affichage du statut si la tournée est terminée */}
        {tournee?.statut_tournee === 'terminee' && (
          <p>Terminé</p>
        )}
      </div>

      {(showTerminee) && (
        <div className="min-h-[200px] flex flex-col justify-center border-2 border-solid border-gray-300 rounded-b-md">
          {initialDroppedItems.map(item => (
            <Entreprise key={item.entreprise} tourneeEntreprise={item} />
          ))}
        </div>
      )}
      
              {/* Bouton Terminer la tournée si toutes les entreprises sont terminées et la tournée est en cours */}
              {(tournee?.statut_tournee === 'en_cours' && allTerminees) && (
          <button 
            className="w-full bg-animate-blue text-white text-sm sm:px-3 sm:py-1.5  hover:bg-green-100 hover:text-black active:scale-95 transition 
                       w-full h-[30px]flex"
            onClick={handleTerminerTournee}
          >
            Terminer la tournée
          </button>
        )}
  
      <DataSeauxCaParTourneeCollecteur tournee_id={tournee_id} />

    </div>
  );
};

export default TourneeCollecteur;
