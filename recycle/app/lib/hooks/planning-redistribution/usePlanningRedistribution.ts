import { useState, useEffect, useRef } from 'react';
import { TourneeDef, TourneeEntreprise, ClientData, Disponibilite, Collecteur } from '@/app/lib/definition';
import { fetchTournee, fetchTourneeEntreprise, fetchAllDisponibilitesEnCours, fetchAllClientData, fetchClientDataHorsPlanning } from '@/app/lib/data';
import { handleRedistributionError, DataLoadError } from '@/lib/redistribution/errors';
import toast from 'react-hot-toast';

export function usePlanningRedistribution() {
    const [tournees, setTournees] = useState<TourneeDef[]>([]);
    const [tourneeEntreprise, setTourneeEntreprise] = useState<TourneeEntreprise[]>([]);
    const [disponibilites, setDisponibilites] = useState<Disponibilite[]>([]);
    const [allClients, setAllClients] = useState<ClientData[]>([]);
    const [clientsHorsPlanning, setClientsHorsPlanning] = useState<ClientData[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshKey, setRefreshKey] = useState(0);
    const osrmDone = useRef(false);

    useEffect(() => {
        const load = async () => {
            setIsLoading(true);
            try {
                const [t, te, d, ac, chp] = await Promise.all([
                    fetchTournee(),
                    fetchTourneeEntreprise(),
                    fetchAllDisponibilitesEnCours(),
                    fetchAllClientData(),
                    fetchClientDataHorsPlanning(),
                ]);
                setTournees(t);
                setTourneeEntreprise(te);
                setDisponibilites(d);
                setAllClients(ac);
                setClientsHorsPlanning(chp);
            } catch (error) {
                const { message } = handleRedistributionError(new DataLoadError('Impossible de charger les données.'));
                toast.error(message);
            } finally {
                setIsLoading(false);
            }
        };
        load();
    }, [refreshKey]);

    // Calcul OSRM automatique pour les tournées sans durée (une seule fois)
    useEffect(() => {
        if (isLoading || tournees.length === 0 || osrmDone.current) return;

        const sansDuree = tournees.filter(
            (t) => !t.duree_estimee_minutes && t.statut_tournee !== "annulée"
        );
        if (sansDuree.length === 0) {
            osrmDone.current = true;
            return;
        }

        osrmDone.current = true;
        const ids = sansDuree.map((t) => t.tournee_id);

        fetch("/api/planning-redistribution/calculer-temps", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tourneeIds: ids }),
        })
            .then((r) => r.json())
            .then((data) => {
                if (data.updated > 0) setRefreshKey((prev) => prev + 1);
            })
            .catch((err) => console.error("[OSRM auto]", err));
    }, [isLoading, tournees]);

    const refresh = () => setRefreshKey(prev => prev + 1);

    // Stats
    const tourneesRemaniees = tournees.filter(t => t.redistribution_validee).length;
    const tourneesAnnulees = tournees.filter(t => t.statut_tournee === 'annulée').length;

    return {
        tournees, tourneeEntreprise, disponibilites, allClients, clientsHorsPlanning,
        isLoading, refresh, tourneesRemaniees, tourneesAnnulees,
    };
}