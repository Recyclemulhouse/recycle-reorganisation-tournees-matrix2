// Gestionnaire.tsx
'use client'
import React, { useLayoutEffect, useRef, useState, useEffect } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import Planning from './planning';
import DraggableClient from '@/app/ui/dashboard/tournee/draggables';
import SelecteurCollecteur from './SelecteurCollecteur';
import { Collecteur, ClientData, TourneeEntreprise, TourneeDef, Disponibilite } from '@/app/lib/definition';
import { fetchTourneeByCollecteur, fetchTourneeEntrepriseByCollecteur, fetchClientDataByCollecteur, fetchAllDisponibilitesEnCours, fetchAllClientData, fetchClientDataHorsPlanning } from '@/app/lib/data';
import { TourneeProvider } from '@/app/contexte/tourneeContexte';
import { ClientDataProvider } from '@/app/contexte/clientDataContexte';
import { TourneesEntrepriseProvider } from '@/app/contexte/tourneesEntrepriseContexte';
import { createContext, useContext } from 'react';
import toast from 'react-hot-toast';
import { handleRedistributionError, DataLoadError } from '@/lib/redistribution/errors';

// Contexte pour le refresh des données
const RefreshContext = createContext<() => void>(() => {});

// Hook pour utiliser le refresh
export const useRefreshData = () => useContext(RefreshContext);

interface GestionnaireProps {
  collecteurs: Collecteur[];
}

export default function Gestionnaire({ collecteurs }: GestionnaireProps) {
    const [widthComposant, setWidthComposant] = useState<number | null>(null);
    const [collecteurSelectionne, setCollecteurSelectionne] = useState<string>('');
    
    // États pour les données du collecteur sélectionné
    const [tournees, setTournees] = useState<TourneeDef[]>([]);
    const [tourneeEntreprise, setTourneeEntreprise] = useState<TourneeEntreprise[]>([]);
    const [clientData, setClientData] = useState<ClientData[]>([]);
    const [disponibilites, setDisponibilites] = useState<Disponibilite[]>([]);
    const [allClients, setAllClients] = useState<ClientData[]>([]); // TOUS les clients pour drag & drop
    const [clientsHorsPlanningData, setClientsHorsPlanningData] = useState<ClientData[]>([]); // Clients non deposés
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [refreshKey, setRefreshKey] = useState<number>(0); // Pour forcer le rechargement

    const GestionnaireRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const el = GestionnaireRef.current;
        if (!el) return;
      
        // Mesure initiale
        setWidthComposant(el.getBoundingClientRect().width);
      
        // Suivi continu de la taille du conteneur
        const ro = new ResizeObserver((entries) => {
          for (const entry of entries) {
            setWidthComposant(entry.contentRect.width);
          }
        });
        ro.observe(el);
      
        return () => ro.disconnect();
      }, []);
      
      useEffect(() => {
        const el = GestionnaireRef.current;
        if (el) {
          setWidthComposant(el.getBoundingClientRect().width);
        }
      }, [collecteurSelectionne, isLoading]);


    useEffect(() => {
        const loadGlobalData = async () => {
            try {
                const [disponibilitesData, allClientsData, clientsHorsPlanningData] = await Promise.all([
                    fetchAllDisponibilitesEnCours(),
                    fetchAllClientData(),
                    fetchClientDataHorsPlanning()
                ]);
                setDisponibilites(disponibilitesData);
                setAllClients(allClientsData);
                setClientsHorsPlanningData(clientsHorsPlanningData);
            } catch (error) {
                console.error('Erreur lors du chargement des données globales:', error);
                const { message } = handleRedistributionError(new DataLoadError('Impossible de charger les données.'));
                toast.error(message);
            }
        };
        loadGlobalData();
    }, []);

    // Charger les données du collecteur sélectionné
    useEffect(() => {
        if (!collecteurSelectionne) {
            // Réinitialiser les données si aucun collecteur sélectionné
            setTournees([]);
            setTourneeEntreprise([]);
            setClientData([]);
            return;
        }

        const loadCollecteurData = async () => {
            setIsLoading(true);
            try {

                // Charger toutes les données du collecteur en parallèle
                const [tourneesData, tourneeEntrepriseData, clientsData] = await Promise.all([
                    fetchTourneeByCollecteur(collecteurSelectionne),
                    fetchTourneeEntrepriseByCollecteur(collecteurSelectionne),
                    fetchClientDataByCollecteur(collecteurSelectionne)
                ]);

                setTournees(tourneesData);
                setTourneeEntreprise(tourneeEntrepriseData);
                setClientData(clientsData);

            } catch (error) {
                console.error('Erreur lors du chargement des données du collecteur:', error);
                const { message } = handleRedistributionError(new DataLoadError('Impossible de charger les données du collecteur.'));
                toast.error(message);
                setTournees([]);
                setTourneeEntreprise([]);
                setClientData([]);
            } finally {
                setIsLoading(false);
            }
        };

        loadCollecteurData();
    }, [collecteurSelectionne, refreshKey]);

    // Fonction pour recharger les données
    const refreshData = () => {
        setRefreshKey(prev => prev + 1);
    };

    return (
        <DndProvider backend={HTML5Backend}>
            <div className="space-y-4">
                {/* Sélecteur de collecteur */}
                <SelecteurCollecteur 
                    onCollecteurChange={setCollecteurSelectionne}
                    collecteurSelectionne={collecteurSelectionne}
                    collecteurs={collecteurs}
                />
                
                {/* Indicateur de chargement */}
                {isLoading && (
                    <div className="bg-blue-100 p-3 rounded-lg">
                        <p className="text-blue-800">Chargement des données du collecteur...</p>
                    </div>
                )}
                
                
                {/* Planning avec contextes filtrés */}
                {collecteurSelectionne && !isLoading && (
                    <RefreshContext.Provider value={refreshData}>
                        <TourneeProvider initialTournees={tournees}>
                            <ClientDataProvider 
                                initialClients={allClients} 
                                initialDisponibilites={disponibilites}
                                clientHorsPlanning={clientsHorsPlanningData} // Clients non déposés pour affichage par défaut
                            >
                                <TourneesEntrepriseProvider tourneeEntreprise={tourneeEntreprise}>
                                    <div ref={GestionnaireRef} className='relative flex'>
                                        <Planning collecteurId={collecteurSelectionne} collecteurs={collecteurs} />
                                        {widthComposant !== null && <DraggableClient widthComposant={widthComposant} />}
                                    </div>
                                </TourneesEntrepriseProvider>
                            </ClientDataProvider>
                        </TourneeProvider>
                    </RefreshContext.Provider>
                )}

                {/* DraggableClient toujours visible même sans collecteur sélectionné */}
                {!collecteurSelectionne && !isLoading && allClients.length > 0 && (
                    <ClientDataProvider 
                        initialClients={allClients} 
                        initialDisponibilites={disponibilites}
                        clientHorsPlanning={clientsHorsPlanningData}
                    >
                        <div ref={GestionnaireRef} className='relative flex'>
                            <div className="flex-1 flex items-center justify-center p-8 text-gray-500">
                                Sélectionnez un collecteur pour voir son planning
                            </div>
                            {widthComposant !== null && <DraggableClient widthComposant={widthComposant} />}
                        </div>
                    </ClientDataProvider>
                )}
            </div>
        </DndProvider>
    );
}
