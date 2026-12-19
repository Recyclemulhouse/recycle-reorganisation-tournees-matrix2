'use client'
import React, { useState } from 'react';
import { useClientData } from '@/app/contexte/clientDataContexte';
import { TourneeEntreprise } from '@/app/lib/definition';
import CommentaireCollecteur from './commentaireCollecteur';
import { ChatBubbleBottomCenterIcon, ArrowPathIcon, CheckIcon, XMarkIcon, KeyIcon } from '@heroicons/react/24/outline';

interface EntrepriseProps {
  tourneeEntreprise: TourneeEntreprise;
}

const Entreprise = ({ tourneeEntreprise }: EntrepriseProps) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { getClientById } = useClientData();
  const client = getClientById(tourneeEntreprise.entreprise);

  const handleShowModal = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  // Construction de la classe CSS pour le container
// Construction de la classe CSS pour le container
const containerClasses = `
  flex w-full overflow-x-hidden p-2 border mb-1
  ${tourneeEntreprise.statut_tournee_entreprise === 'en_cours' ? 'border-animate' : 'border-gray-300'}
  ${!tourneeEntreprise.is_entreprise_ouverte ? 'bg-gray-400 text-gray-800 line-through' : ''}
  ${tourneeEntreprise.is_entreprise_ouverte && tourneeEntreprise.commentaire_collecteur ? 'border-orange-500' : ''}
  ${tourneeEntreprise.is_entreprise_ouverte && !tourneeEntreprise.commentaire_collecteur ? 'bg-white' : ''}
  cursor-grab
`.trim();


  // Création d'une variable pour le texte du statut avec icône
  const statusText = (() => {
    switch (tourneeEntreprise.statut_tournee_entreprise) {
      case 'non_collecte':
        return (
          <span className="flex items-center text-red-600">
            <XMarkIcon className="w-4 h-4 mr-1" />
            Non collecté
          </span>
        );
      case 'en_cours':
        return (
          <span className="flex items-center text-indigo-600">
          <ArrowPathIcon className="w-4 h-4 mr-1 motion-safe:animate-[spin_2s_linear_infinite]" />
          En cours
        </span>
        );
      case 'terminee':
        return (
          <span className="flex items-center text-green-600">
            <CheckIcon className="w-4 h-4 mr-1" />
            Terminé
          </span>
        );
      default:
        return (
          <span className="flex items-center text-red-600">
            <XMarkIcon className="w-4 h-4 mr-1" />
          </span>
        );
    }
  })();

  return (
    <div className={containerClasses}>
      <div className="flex-1 flex justify-between items-center cursor-pointer" onClick={handleShowModal}>
        <span className='flex'>{client?.raison_sociale} {client?.acces ? <KeyIcon className='w-5 ml-4' /> : ''}</span>
        <div className="flex items-center">
          {(tourneeEntreprise.commentaire_gestionnaire || tourneeEntreprise.commentaire_collecteur) && (
            <ChatBubbleBottomCenterIcon className="w-6 text-orange-800" />
          )}
          {statusText && (
            <p className="ml-2 text-sm font-medium text-green-800">{statusText}</p>
          )}
        </div>
      </div>
      <CommentaireCollecteur
        tourneeEntreprise={tourneeEntreprise}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
      />
    </div>
  );
};

export default Entreprise;
