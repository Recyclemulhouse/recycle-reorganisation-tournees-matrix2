'use client'
import React, { useEffect, useState, useMemo } from 'react';
import Card from './card';
import { useClientData } from '@/app/contexte/clientDataContexte';
import { ArrowRightCircleIcon, ArrowLeftCircleIcon } from '@heroicons/react/24/outline';
import Search from '../../search';
import { ClientData } from '@/app/lib/definition';

interface DraggableClientProps {
    widthComposant : number;
}

const DraggableClient = ({widthComposant} : DraggableClientProps) => {
    const { clientHorsPlanning, clients } = useClientData();
    const [isVisible, setIsVisible] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Utiliser clientHorsPlanning pour l'affichage par défaut (clients non déposés)
    const defaultClients = useMemo(() => clientHorsPlanning || [], [clientHorsPlanning]);
    const [filteredData, setFilteredData] = useState<ClientData[]>(defaultClients);
    
    useEffect(() => {

    }, [widthComposant]);

    const toggleVisibility = () => {
        setIsVisible(!isVisible);
    };
   

    useEffect(() => {
        if (searchTerm) {
          // Recherche dans TOUS les clients quand on tape
          const lowercasedFilter = searchTerm.toLowerCase();
          const filtered = clients.filter((item: ClientData) =>
            !item.archived && item.raison_sociale.toLowerCase().includes(lowercasedFilter)
          );
          setFilteredData(filtered);
        } else {
          // Affichage par défaut : seulement les clients non déposés
          const nonArchivedClients = defaultClients?.filter((item: ClientData) => !item.archived) || [];
          setFilteredData(nonArchivedClients);
        }
      }, [searchTerm, clients, defaultClients]);

      
      return (
        <div
          className="fixed bottom-0 right-0 z-50 h-[200px] border-2 rounded-t-md bg-white shadow-md transition-all"
          style={{ width: `${isVisible ? Math.max(widthComposant || 0, 360) : Math.max(widthComposant || 0, 360) / 12}px` }}
        >
          <div className={isVisible ? '' : 'hidden'}>
            <Search placeholder="Trouver un client..." onSearch={setSearchTerm} />
          </div>
      
          <button
            onClick={() => setIsVisible((v) => !v)}
            className={
              isVisible
                ? 'absolute top-0 right-0 mt-2 mr-6 z-10'
                : 'absolute bg-green-800 rounded-t-xl inset-0 flex items-center justify-center z-10 hover:scale-110 hover:-translate-y-1 transition-transform duration-200'
            }
          >
            {isVisible ? (
              <ArrowRightCircleIcon className="w-7 text-gray-600 hover:text-gray-800 transition-colors duration-200" />
            ) : (
              <ArrowLeftCircleIcon className="w-12 text-white transition-colors duration-200" />
            )}
          </button>
      
          <div className={`flex justify-between p-3 ${isVisible ? '' : 'hidden'} overflow-x-auto`}>
            {filteredData.length > 0 ? (
              <div className="flex flex-col">
                <h2 className="font-bold text-gray-600 uppercase">Clients non déposés</h2>
                <div className="flex gap-2">
                  {filteredData.map((client) => (
                    <Card key={client.entreprise} client={client} />
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-sm text-gray-500">Aucun client disponible</div>
            )}
          </div>
        </div>
      );
      
};

export default DraggableClient;
