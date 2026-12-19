'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { format, addWeeks, subWeeks, getWeek } from 'date-fns';
import { fr } from 'date-fns/locale';
import dynamic from 'next/dynamic';
import { useDate } from '@/app/contexte/dateContexte';
import { useTournee } from '@/app/contexte/tourneeContexte';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import { useClientData } from '@/app/contexte/clientDataContexte';
import { ArrowLeftCircleIcon, ArrowRightCircleIcon } from '@heroicons/react/24/solid';
import CollectorSelector from '@/app/ui/dashboard/CollectorSelector';
import { fetchTourneeByCollecteur, fetchTourneeEntrepriseByCollecteur, fetchClientDataByCollecteur } from '@/app/lib/data';

import {
  Tournee as TourneeMap,
  LatLng,
} from '@/app/ui/map/clientMaps';

import type {
  ClientData,
  TourneeEntreprise,
} from '@/app/lib/definition';

/** Import dynamique pour éviter un rendu SSR car Leaflet utilise window côté client */
const ClientMaps = dynamic(() => import('@/app/ui/map/clientMaps'), {
  ssr: false,
});

/** Centre carte : coordonnées du dépôt */
const DEPOT = {
  lat: 47.761960679744554,
  lng: 7.3594077260622095,
  name: 'Dépôt',
} as const;

/** Palette cyclique (10 couleurs contrastées) */
const COLORS = [
  '#ff6b6b',
  '#4dabf7',
  '#ffd43b',
  '#63e6be',
  '#845ef7',
  '#ffa94d',
  '#15aabf',
  '#e64980',
  '#82c91e',
  '#228be6',
] as const;

/************************************************
 * Page principale
 ************************************************/
const PlanningPage: React.FC = () => {
  /* -------- Contextes -------- */
  const { currentDate, setCurrentDate, weekDays } = useDate();
  const { tournees } = useTournee();
  const { getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
  const { clients, disponibilites } = useClientData();

  /* -------- État du collecteur sélectionné -------- */
  const [selectedCollectorId, setSelectedCollectorId] = useState<string>('');
  const [filteredTournees, setFilteredTournees] = useState(tournees);
  const [filteredTourneesEntreprise, setFilteredTourneesEntreprise] = useState<any[]>([]);
  const [filteredClients, setFilteredClients] = useState(clients);
  const [isLoading, setIsLoading] = useState(false);

  const clientsActifs = useMemo(
    () => filteredClients.filter((c) => !c.archived),
    [filteredClients],
  );

  /* -------- Chargement des données par collecteur -------- */
  useEffect(() => {
    const loadCollectorData = async () => {
      if (!selectedCollectorId) {
        // Si aucun collecteur sélectionné, utiliser toutes les données
        setFilteredTournees(tournees);
        setFilteredTourneesEntreprise([]);
        setFilteredClients(clients);
        return;
      }

      setIsLoading(true);
      try {
        const [tourneesData, tourneesEntrepriseData, clientsData] = await Promise.all([
          fetchTourneeByCollecteur(selectedCollectorId),
          fetchTourneeEntrepriseByCollecteur(selectedCollectorId),
          fetchClientDataByCollecteur(selectedCollectorId)
        ]);

        setFilteredTournees(tourneesData);
        setFilteredTourneesEntreprise(tourneesEntrepriseData);
        setFilteredClients(clientsData);
      } catch (error) {
        console.error('Erreur lors du chargement des données du collecteur:', error);
        setFilteredTournees([]);
        setFilteredTourneesEntreprise([]);
        setFilteredClients([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadCollectorData();
  }, [selectedCollectorId, tournees, clients]);
  /* -------- Navigation semaine -------- */
  const handlePreviousWeek = () => setCurrentDate(subWeeks(currentDate, 1));
  const handleNextWeek = () => setCurrentDate(addWeeks(currentDate, 1));
  const weekNumber = getWeek(currentDate, { locale: fr });

  /* -------- Dates semaine -------- */
  const weekDateStrings = useMemo(
    () => weekDays.map((d) => format(d, 'yyyy-MM-dd')),
    [weekDays],
  );

  /* -------- Tournées de la semaine -------- */
  const tourneesSemaine = useMemo(
    () =>
      filteredTournees.filter((tour) =>
        weekDateStrings.includes(format(new Date(tour.date), 'yyyy-MM-dd')),
      ),
    [filteredTournees, weekDateStrings],
  );

  /* -------- Sélection -------- */
  const [selectedTourneeIds, setSelectedTourneeIds] = useState<Set<string>>(new Set());
  const [showAllClients, setShowAllClients] = useState(false);
  const [showNames, setShowNames] = useState(true);
  const [showBuckets, setShowBuckets] = useState(false);
  const [showOrphanClients, setShowOrphanClients] = useState(false);

  /* Réinitialise la sélection lorsqu'on change de semaine */
  useEffect(() => {
    setSelectedTourneeIds(new Set());
  }, [weekDays]);

  const toggleTournee = useCallback((id: string) => {
    setSelectedTourneeIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  /* -------- Adaptation pour ClientMaps -------- */
  const { visibleTournees, colorById } = useMemo(() => {
    let colorIdx = 0;
    const list: TourneeMap[] = [];
    const map: Record<string, string> = {};

    tourneesSemaine.forEach((tournee) => {
      if (!selectedTourneeIds.has(tournee.tournee_id)) return;

      const entreprises: TourneeEntreprise[] = getTourneesEntrepriseByTourneeId(tournee.tournee_id)
        .slice()
        .sort((a, b) => a.tournee_entreprise_index - b.tournee_entreprise_index);

      if (entreprises.length === 0) return;

             const waypoints: LatLng[] = entreprises
         .map((te) => {
           const client: ClientData | undefined = clientsActifs.find((c) => c.entreprise === te.entreprise);
           return {
             lat: client?.adresse_lat ?? 0,
             lng: client?.adresse_lng ?? 0,
             name: client?.raison_sociale ?? te.entreprise,
             bucket5: client?.nb_seaux_theorique_5l ?? 0,
             bucket22: client?.nb_seaux_theorique_22l ?? 0,
             bucket120: client?.nb_seaux_theorique_120l ?? 0,
             entreprise: te.entreprise,
           };
         })
         .filter((p) => p.lat !== 0 && p.lng !== 0);

      if (waypoints.length === 0) return;

      const color = COLORS[colorIdx % COLORS.length];
      list.push({ id: tournee.tournee_id, color, waypoints, date: new Date(tournee.date) });
      map[tournee.tournee_id] = color;
      colorIdx += 1;
    });

    return { visibleTournees: list, colorById: map };
  }, [tourneesSemaine, selectedTourneeIds, getTourneesEntrepriseByTourneeId, clientsActifs]);

  const allClientMarkers: LatLng[] = useMemo(
    () =>
      clientsActifs
        .filter((c) => c.adresse_lat && c.adresse_lng)
        .map((c) => ({
          lat: c.adresse_lat,
          lng: c.adresse_lng,
          name: c.raison_sociale,
          bucket5: c.nb_seaux_theorique_5l,
          bucket22: c.nb_seaux_theorique_22l,
          bucket120: c.nb_seaux_theorique_120l,
          markerType: 'all',
          entreprise: c.entreprise,
        })),
    [clientsActifs],
  );

  const clientsSansTournee = useMemo(() => {
    const clientsAvecTournee = new Set(
      filteredTournees.flatMap((t) => getTourneesEntrepriseByTourneeId(t.tournee_id).map((te) => te.entreprise)),
    );
    return clientsActifs.filter((c) => !clientsAvecTournee.has(c.entreprise) && c.adresse_lat && c.adresse_lng);
  }, [filteredTournees, clientsActifs, getTourneesEntrepriseByTourneeId]);

  const orphanClientMarkers: LatLng[] = useMemo(
    () =>
      clientsSansTournee.map((c) => ({
        lat: c.adresse_lat,
        lng: c.adresse_lng,
        name: c.raison_sociale,
        bucket5: c.nb_seaux_theorique_5l,
        bucket22: c.nb_seaux_theorique_22l,
        bucket120: c.nb_seaux_theorique_120l,
        markerType: 'orphan',
        entreprise: c.entreprise,
      })),
    [clientsSansTournee],
  );

  const entreprisesDejaAffichees = useMemo(() => {
    const ids = new Set<string>();
    visibleTournees.forEach((t) => {
      t.waypoints.forEach((p) => {
        if (p.name) ids.add(p.name);
      });
    });
    return ids;
  }, [visibleTournees]);

  /* -------- UI -------- */
  return (
    <div className='flex flex-col h-[calc(100vh-4rem)]'>
      {/* En-tête avec sélecteur de collecteur */}
      <div className='p-4 border-b bg-white'>
        <CollectorSelector
          selectedCollectorId={selectedCollectorId}
          onCollectorChange={setSelectedCollectorId}
          showAllOption={true}
        />
        {isLoading && (
          <div className="mt-2 text-sm text-gray-600">
            Chargement des données du collecteur...
          </div>
        )}
      </div>

      <div className='flex flex-1'>
        {/* -------- Panneau latéral -------- */}
        <aside className='w-72 border-r p-4 overflow-y-auto space-y-6'>
          {/* Option globale */}
          <div className='space-y-2 p-3 rounded-lg border border-gray-300 bg-gray-50 mb-4'>
            <label className='flex items-center gap-2 font-semibold'>
              <input type='checkbox' checked={showAllClients} onChange={(e) => setShowAllClients(e.target.checked)} />
              Afficher toutes les entreprises
            </label>
            <label className='flex items-center gap-2 font-semibold'>
              <input type='checkbox' checked={showOrphanClients} onChange={(e) => setShowOrphanClients(e.target.checked)} />
              Afficher les clients sans tournée
            </label>
          </div>
            {  /* ------- Barre de navigation semaine ------- */}
              <div className='flex items-center justify-center gap-4 py-2 border-b'>
                <ArrowLeftCircleIcon
                  className='w-8 text-green-800 hover:scale-110 cursor-pointer'
                  onClick={handlePreviousWeek}
                />
                <span className='font-semibold'>Semaine {weekNumber}</span>
                <ArrowRightCircleIcon
                  className='w-8 text-green-800 hover:scale-110 cursor-pointer'
                  onClick={handleNextWeek}
                />
              </div>
          {weekDays.map((dateObj) => {
            const dateStr = format(dateObj, 'yyyy-MM-dd');
            const label = format(dateObj, 'EEEE dd MMM', { locale: fr });

            const toursDuJour = tourneesSemaine.filter(
              (t) =>
                format(new Date(t.date), 'yyyy-MM-dd') === dateStr &&
                getTourneesEntrepriseByTourneeId(t.tournee_id).length > 0,
            );

            if (toursDuJour.length === 0) return null;

            const allSel = toursDuJour.every((t) => selectedTourneeIds.has(t.tournee_id));
            const someSel = toursDuJour.some((t) => selectedTourneeIds.has(t.tournee_id));

            return (
              <section key={dateStr}>
                {/* Checkbox jour */}
                <label className='flex items-center gap-2 font-semibold'>
                  <input
                    type='checkbox'
                    checked={someSel}
                    ref={(el) => {
                      if (el) el.indeterminate = !allSel && someSel;
                    }}
                    onChange={() =>
                      setSelectedTourneeIds((prev) => {
                        const next = new Set(prev);
                        if (allSel) toursDuJour.forEach((t) => next.delete(t.tournee_id));
                        else toursDuJour.forEach((t) => next.add(t.tournee_id));
                        return next;
                      })
                    }
                  />
                  {label}
                </label>

                {/* Liste tournées du jour */}
                <ul className='pl-6 mt-2 space-y-1'>
                  {toursDuJour.map((tour) => {
                    const selected = selectedTourneeIds.has(tour.tournee_id);
                    const bulletColor = selected ? colorById[tour.tournee_id] : 'transparent';

                    return (
                      <li key={tour.tournee_id} className='flex items-center gap-2'>
                        <input type='checkbox' checked={selected} onChange={() => toggleTournee(tour.tournee_id)} />
                        <span className='w-3 h-3 rounded-full border' style={{ background: bulletColor, borderColor: '#9ca3af' }} />
                        <span className='truncate'>{`Tournée ${tour.tournee_index}`}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
     
        </aside>

        {/* -------- Carte -------- */}
        <main className='flex-1 relative'>
          {/* Panneau filtres */}
          <div className='fixed top-4 right-4 z-[1000] bg-white/80 backdrop-blur-sm rounded-lg shadow p-3 space-y-2 text-sm'>
            <label className='flex items-center gap-2'>
              <input type='checkbox' checked={showNames} onChange={(e) => setShowNames(e.target.checked)} />
              Noms
            </label>
            <label className='flex items-center gap-2'>
              <input type='checkbox' checked={showBuckets} onChange={(e) => setShowBuckets(e.target.checked)} />
              Seaux
            </label>
          </div>

          <ClientMaps
            depot={DEPOT}
            tournees={visibleTournees}
            extraMarkers={[...(showAllClients ? allClientMarkers : []), ...(showOrphanClients ? orphanClientMarkers : [])]}
            showNames={showNames}
            showBuckets={showBuckets}
            clients={clientsActifs}
            disponibilites={disponibilites}
            selectedDate={weekDays[0]}
          />
        </main>
      </div>
    </div>
  );
};

export default PlanningPage;
