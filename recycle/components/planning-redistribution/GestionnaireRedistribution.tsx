'use client';

import React, { useLayoutEffect, useRef, useState, createContext, useContext } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { format, addWeeks, subWeeks } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Collecteur } from '@/app/lib/definition';
import { TourneeProvider } from '@/app/contexte/tourneeContexte';
import { ClientDataProvider } from '@/app/contexte/clientDataContexte';
import { TourneesEntrepriseProvider } from '@/app/contexte/tourneesEntrepriseContexte';
import { useDate } from '@/app/contexte/dateContexte';
import { usePlanningRedistribution } from '@/app/lib/hooks/planning-redistribution/usePlanningRedistribution';
import { HeaderStats } from './HeaderStats';
import { OngletsSemaine } from './OngletsSemaine';
import { VueSemaine } from './VueSemaine';
import { VueJour } from './VueJour';
import { PlanningHeader } from './PlanningHeader';
import { VehiculeProvider, useVehiculeContext } from './VehiculeContext';
import { BadgesVehicules } from './BadgesVehicules';
import DraggableClient from '@/app/ui/dashboard/tournee/draggables';
import { ZoneTampon } from './ZoneTampon';
import { RechercheClient } from './RechercheClient';

const RefreshPlanningContext = createContext<() => void>(() => {});
export const useRefreshData = () => useContext(RefreshPlanningContext);

interface GestionnaireRedistributionProps {
    collecteurs: Collecteur[];
}

// Composant interne pour accéder au VehiculeContext
function PlanningInner({ collecteurs }: { collecteurs: Collecteur[] }) {
    const [widthComposant, setWidthComposant] = useState<number | null>(null);
    const [jourActif, setJourActif] = useState<string | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const { weekDays, setCurrentDate } = useDate();
    const { vehicules } = useVehiculeContext();
    const [highlightedClient, setHighlightedClient] = useState<string | null>(null);

    const {
        tournees, tourneeEntreprise, disponibilites, allClients, clientsHorsPlanning,
        isLoading, refresh, tourneesRemaniees, tourneesAnnulees,
    } = usePlanningRedistribution();

    useLayoutEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        setWidthComposant(el.getBoundingClientRect().width);
        const ro = new ResizeObserver(entries => {
            for (const entry of entries) setWidthComposant(entry.contentRect.width);
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const statsParJour = weekDays.reduce((acc, day) => {
        const key = format(day, 'yyyy-MM-dd');
        const tourneesJour = tournees.filter(t => {
            const d = t.date instanceof Date
                ? format(t.date, 'yyyy-MM-dd')
                : String(t.date).split('T')[0];
            return d === key;
        });
        acc[key] = {
            annulees:      tourneesJour.filter(t => t.statut_tournee === 'annulée').length,
            redistribuees: tourneesJour.filter(t => t.redistribution_validee).length,
            total:         tourneesJour.length,
        };
        return acc;
    }, {} as Record<string, { annulees: number; redistribuees: number; total: number }>);

    const jourDate = jourActif
        ? weekDays.find(d => format(d, 'yyyy-MM-dd') === jourActif) ?? null
        : null;

    if (isLoading) {
        return (
            <div className="flex min-h-[400px] flex-col items-center justify-center gap-4">
                <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-green-800" />
                <p className="text-sm text-gray-500">Chargement du planning...</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">

            {/* Ligne unique : titre + nav semaine + stats */}
            <div className="relative flex items-stretch gap-6">
                <div className="shrink-0 flex items-center">
                    <PlanningHeader />
                </div>

                <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
                    <button
                        onClick={() => { setJourActif(null); setCurrentDate(prev => subWeeks(prev, 1)); }}
                        className="h-10 w-10 flex items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100 transition-all font-bold"
                    >←</button>

                    <div className="text-center px-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Semaine affichée</p>
                        <p className="text-lg font-bold text-gray-900">
                            {format(weekDays[0], 'dd MMM', { locale: fr })} — {format(weekDays[4], 'dd MMM yyyy', { locale: fr })}
                        </p>
                    </div>

                    <button
                        onClick={() => { setJourActif(null); setCurrentDate(new Date()); }}
                        className="h-10 px-4 rounded-xl border border-green-200 bg-green-50 text-sm font-semibold text-green-700 hover:bg-green-100 transition-all"
                    >Actuelle</button>

                    <button
                        onClick={() => { setJourActif(null); setCurrentDate(prev => addWeeks(prev, 1)); }}
                        className="h-10 w-10 flex items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100 transition-all font-bold"
                    >→</button>
                </div>

                <div className="flex-1 flex justify-end">
                    <HeaderStats
                        nbCollecteurs={collecteurs.length}
                        tourneesAnnulees={tourneesAnnulees}
                        tourneesRemaniees={tourneesRemaniees}
                    />
                </div>
            </div>

            {/* Barre de recherche client — centrée sous la nav semaine */}
            <div className="flex justify-center">
                <RechercheClient
                    clients={allClients}
                    tourneeEntreprises={tourneeEntreprise}
                    onClientSelect={(entrepriseId) => {
                        // Forcer la mise à jour pour redéclencher les useEffects (auto-expand)
                        if (highlightedClient === entrepriseId) {
                            setHighlightedClient(null);
                            setTimeout(() => setHighlightedClient(entrepriseId), 10);
                        } else {
                            setHighlightedClient(entrepriseId);
                        }
                    }}
                />
            </div>

            {/* Badges véhicules */}
            <BadgesVehicules vehicules={vehicules} />

            {/* Onglets jours */}
            <OngletsSemaine
                weekDays={weekDays}
                jourActif={jourActif}
                onJourChange={setJourActif}
                statsParJour={statsParJour}
            />

            {/* Vue */}
            <RefreshPlanningContext.Provider value={refresh}>
                <TourneeProvider initialTournees={tournees}>
                    <ClientDataProvider
                        initialClients={allClients}
                        initialDisponibilites={disponibilites}
                        clientHorsPlanning={clientsHorsPlanning}
                    >
                        <TourneesEntrepriseProvider tourneeEntreprise={tourneeEntreprise}>
                            <div ref={containerRef} className="relative">
                                {jourDate ? (
                                    <VueJour day={jourDate} collecteurs={collecteurs} />
                                ) : (
                                    <VueSemaine 
                                        collecteurs={collecteurs} 
                                        onJourSelect={setJourActif} 
                                        highlightedClient={highlightedClient}
                                    />
                                )}
                                {widthComposant !== null && (
                                    <DraggableClient widthComposant={widthComposant} />

                                )}
                                <ZoneTampon jourActif={jourActif} />
                            </div>
                        </TourneesEntrepriseProvider>
                    </ClientDataProvider>
                </TourneeProvider>
            </RefreshPlanningContext.Provider>

        </div>
    );
}

export function GestionnaireRedistribution({ collecteurs }: GestionnaireRedistributionProps) {
    return (
        <DndProvider backend={HTML5Backend}>
            <VehiculeProvider>
                <PlanningInner collecteurs={collecteurs} />
            </VehiculeProvider>
        </DndProvider>
    );
}