import React, { useState } from 'react';
import { CheckCircleIcon, ArrowLongRightIcon, XMarkIcon } from '@heroicons/react/24/outline'; // Assurez-vous d'importer les icônes
import Tooltip from '@/app/ui/dashboard/tooltip';
import { ClientData } from '@/app/lib/definition';
import { updateSuiviSetupEntreprise } from '@/app/lib/actionsClients';

interface BreadcrumbsProps {
  client: ClientData;
}

const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ client }) => {
  const [iconStates, setIconStates] = useState({
    signature: client.signature,
    sur_planning: client.sur_planning,
    mandat_sepa_envoye: client.mandat_sepa_envoye,
    facture_mensuelle: client.facture_mensuelle,
    mandat_sepa_signe_programme: client.mandat_sepa_signe_programme,
  });


  const toggleIconState = (icon: keyof typeof iconStates) => {
    const newState = !iconStates[icon];
    
    // Appeler la fonction de mise à jour avec le nouvel état
    updateSuiviSetupEntreprise(client.entreprise, icon, newState);

    // Mettre à jour l'état local
    setIconStates((prevState) => ({
      ...prevState,
      [icon]: newState,
    }));
  };

  return (
    <div className='flex flex-col items-center'>
      <div className='flex items-center my-2'>
        <Tooltip text="Signature">
          {iconStates.signature ? (
            <CheckCircleIcon
              className="w-5 cursor-pointer text-green-500"
              onClick={() => toggleIconState('signature')}
            />
          ) : (
            <XMarkIcon
              className="w-5 cursor-pointer text-red-500"
              onClick={() => toggleIconState('signature')}
            />
          )}
          <ArrowLongRightIcon className="w-5" />
        </Tooltip>
        
        <Tooltip text="Ajout planning">
          {iconStates.sur_planning ? (
            <CheckCircleIcon
              className="w-5 cursor-pointer text-green-500"
              onClick={() => toggleIconState('sur_planning')}
            />
          ) : (
            <XMarkIcon
              className="w-5 cursor-pointer text-red-500"
              onClick={() => toggleIconState('sur_planning')}
            />
          )}
          <ArrowLongRightIcon className="w-5" />
        </Tooltip>
        
        <Tooltip text="Mandat SEPA envoyé">
          {iconStates.mandat_sepa_envoye ? (
            <CheckCircleIcon
              className="w-5 cursor-pointer text-green-500"
              onClick={() => toggleIconState('mandat_sepa_envoye')}
            />
          ) : (
            <XMarkIcon
              className="w-5 cursor-pointer text-red-500"
              onClick={() => toggleIconState('mandat_sepa_envoye')}
            />
          )}
           <ArrowLongRightIcon className="w-5" />
        </Tooltip>
       
        <Tooltip text="Facture mensuelle">
          {iconStates.facture_mensuelle ? (
            <CheckCircleIcon
              className="w-5 cursor-pointer text-green-500"
              onClick={() => toggleIconState('facture_mensuelle')}
            />
          ) : (
            <XMarkIcon
              className="w-5 cursor-pointer text-red-500"
              onClick={() => toggleIconState('facture_mensuelle')}
            />
          )}
          <ArrowLongRightIcon className="w-5" />
        </Tooltip>
        
        <Tooltip text="SEPA signé et programmé">
          {iconStates.mandat_sepa_signe_programme ? (
            <CheckCircleIcon
              className="w-5 cursor-pointer text-green-500"
              onClick={() => toggleIconState('mandat_sepa_signe_programme')}
            />
          ) : (
            <XMarkIcon
              className="w-5 cursor-pointer text-red-500"
              onClick={() => toggleIconState('mandat_sepa_signe_programme')}
            />
          )}
        </Tooltip>
      </div>
    </div>
  );
};

export default Breadcrumbs;
