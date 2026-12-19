import React, { useRef, useState } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { ChevronUpDownIcon, ExclamationTriangleIcon, ChatBubbleBottomCenterIcon } from '@heroicons/react/24/outline';
import { useDrag } from 'react-dnd';
import { TourneeEntreprise, Collecteur } from '@/app/lib/definition';
import { useClientData } from '@/app/contexte/clientDataContexte';
import Tooltip from '@/app/ui/dashboard/tooltip';
import InformationsTourneesEntreprise from './tourneesEntrepriseInformation';




interface TourneesEntrepriseProps {
    tourneeEntreprise: TourneeEntreprise;
    collecteurs?: Collecteur[];
}

const TourneesEntreprise = ({tourneeEntreprise, collecteurs = []}: TourneesEntrepriseProps) => {
   
    const [isModalOpen, setIsModalOpen] = useState(false);

    const handleShowModal = () => {
        setIsModalOpen(true);
      };
    

      const handleCloseModal = () => {
        setIsModalOpen(false);
      };
    

    const { getClientById } = useClientData();

    const dragControls = useDragControls();
    const dragRef = useRef<HTMLDivElement>(null);

    const [{ isDragging }, drag] = useDrag(() => ({
        type: 'TOURNEE_ENTREPRISE',
        item: { tourneeEntreprise },
        collect: (monitor) => {
          
            return {
                isDragging: !!monitor.isDragging(),
            };
        },

      
    }), [tourneeEntreprise]);



    drag(dragRef);

// Déterminer les classes conditionnelles pour le style
const containerClasses = `
    flex w-full overflow-x-hidden p-2 border mb-1 border-gray-300 
    ${!tourneeEntreprise.is_entreprise_ouverte ? 'bg-gray-400 text-gray-800 line-through' : ''}
    ${tourneeEntreprise.is_entreprise_ouverte && tourneeEntreprise.commentaire_collecteur ? 'border-orange-500' : ''}
    ${tourneeEntreprise.is_entreprise_ouverte && !tourneeEntreprise.commentaire_collecteur ? 'bg-white' : ''} 
    cursor-grab
`.trim();


    return (
        <Reorder.Item key={tourneeEntreprise.entreprise} value={tourneeEntreprise} dragListener={false} dragControls={dragControls}>
            <Tooltip text = {`
              ${tourneeEntreprise.commentaire_collecteur ? `Raphy: ${tourneeEntreprise.commentaire_collecteur}` : ''}
            `.trim()}>
                <div className={containerClasses}>                     
                        <div onClick={handleShowModal} className="flex-1 flex justify-between items-center" ref={dragRef} draggable>
                            <div className="flex items-center gap-2 min-w-0">
                                {getClientById(tourneeEntreprise.entreprise)?.raison_sociale || `[Client ${tourneeEntreprise.entreprise}]`}
                                {/*  Badge "Fermé" visible pour le gestionnaire */}
                                {!tourneeEntreprise.is_entreprise_ouverte && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-300 whitespace-nowrap">
                                        🔒 Fermé
                                    </span>
                                )}
                            </div>
                            <div className='flex items-center gap-1'>
                                {/* Indicateur notification — signalé fermé par le collecteur */}
                                {!tourneeEntreprise.is_entreprise_ouverte && (
                                    <ExclamationTriangleIcon className='w-5 h-5 text-orange-500' title='Signalé fermé par le collecteur' />
                                )}
                                {(tourneeEntreprise.commentaire_gestionnaire || tourneeEntreprise.commentaire_collecteur) && <ChatBubbleBottomCenterIcon className='w-6 text-orange-800'></ChatBubbleBottomCenterIcon>}
                            </div>
                        </div>
                    
                    <ChevronUpDownIcon className="w-6 cursor-pointer hover:bg-green-100" onPointerDown={(event) => dragControls.start(event)} />
                    <InformationsTourneesEntreprise tourneeEntreprise = {tourneeEntreprise} isOpen={isModalOpen} onClose={handleCloseModal} collecteurs={collecteurs} />
                </div>
            </Tooltip>
        </Reorder.Item>
    );
};

export default TourneesEntreprise;


