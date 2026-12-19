import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { handleRedistributionError } from "@/lib/redistribution/errors";
import { getJoursFeries } from "@/lib/joursFeries";
import type { Client, TourneeDisponible, ClientsParTournee, PropositionResponse } from "@/types/redistribution";

interface JourSemaine { date: string; label: string; }

function getNext5WorkingDays(): JourSemaine[] {
    const result: JourSemaine[] = [];
    const now = new Date();
    const localDate = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
    const date = new Date(localDate.getFullYear(), localDate.getMonth(), localDate.getDate());
    const dayNames = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];

    let count = 0;
    while (count < 5) {
        date.setDate(date.getDate() + 1);
        const dow = date.getDay();
        const dateStr = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
        if (dow !== 0 && dow !== 6 && !getJoursFeries(date.getFullYear()).includes(dateStr)) {
            const dd = String(date.getDate()).padStart(2,'0');
            const mm = String(date.getMonth()+1).padStart(2,'0');
            result.push({ date: dateStr, label: `${dayNames[dow]} ${dd}/${mm}` });
            count++;
        }
    }
    return result;
}

interface UseModeSemaineData {
    semaineWeekDates: JourSemaine[];
    jourActifDate: string | null;
    setJourActifDate: (date: string) => void;
    isLoadingJour: boolean;
    kanbanParJourRef: React.MutableRefObject<Record<string, ClientsParTournee>>;
    tourneesParJourRef: React.MutableRefObject<Record<string, TourneeDisponible[]>>;
    newParJour: Record<string, number>;
    totalNew: number;
    kanbanActif: ClientsParTournee;
    tourneesActif: TourneeDisponible[];
    chargerEtLancerJour: (date: string) => Promise<void>;
    resetSemaine: () => void;
    /** Clients non-assignés pour le jour actif (après VROOM) */
    unassignedActif: Client[];
    /** Vider les non-assignés du jour actif (après création de tournée exceptionnelle) */
    clearUnassigned: () => void;
}

export function useModeSemaine(
    modeSemaine: boolean,
    tourneeAnnuleeKey: string | null,
    onLanceChange: (lance: boolean) => void
): UseModeSemaineData {
    const [semaineWeekDates, setSemaineWeekDates] = useState<JourSemaine[]>([]);
    const [jourActifDate, setJourActifDate]       = useState<string | null>(null);
    const [isLoadingJour, setIsLoadingJour]       = useState(false);

    const kanbanParJourRef         = useRef<Record<string, ClientsParTournee>>({});
    const tourneesParJourRef       = useRef<Record<string, TourneeDisponible[]>>({});
    const clientsInitParJourRef    = useRef<Record<string, ClientsParTournee>>({});
    const clientsJourneeParJourRef = useRef<Record<string, Client[]>>({});
    const unassignedParJourRef     = useRef<Record<string, Client[]>>({});

    useEffect(() => {
        if (!modeSemaine) return;
        const weekDates = getNext5WorkingDays();
        setSemaineWeekDates(weekDates);
        if (!jourActifDate && weekDates.length > 0) {
            setJourActifDate(weekDates[0].date);
        }
    }, [modeSemaine]);

    const chargerEtLancerJour = useCallback(async (date: string) => {
        if (!date) return;

        if (kanbanParJourRef.current[date]) {
            onLanceChange(true);
            return;
        }

        setIsLoadingJour(true);
        try {
            const params = new URLSearchParams({ date });
            if (tourneeAnnuleeKey) params.set("tournee_annulee_id", tourneeAnnuleeKey);
            const resTournees  = await fetch(`/api/redistribution/tournees-disponibles?${params}`);
            const dataTournees = await resTournees.json();

            if (!resTournees.ok || !dataTournees?.success) {
                toast.error("Aucune tournée disponible pour ce jour");
                setIsLoadingJour(false);
                return;
            }

            const tourneesDuJour: TourneeDisponible[] = dataTournees.tourneesDisponibles;
            const initDuJour: ClientsParTournee = {};
            tourneesDuJour.forEach((t) => { initDuJour[t.id] = dataTournees.clientsInitiaux?.[t.id] ?? []; });

            let clientsDuJour: Client[] = clientsJourneeParJourRef.current[date] ?? [];
            if (!clientsJourneeParJourRef.current[date]) {
                const resClients  = await fetch(`/api/redistribution/clients-journee?date=${date}`);
                const dataClients = await resClients.json();
                clientsDuJour = (dataClients?.clients ?? []) as Client[];
                clientsJourneeParJourRef.current[date] = clientsDuJour;
            }

            if (clientsDuJour.length === 0 || tourneesDuJour.length === 0) {
                tourneesParJourRef.current[date]    = tourneesDuJour;
                clientsInitParJourRef.current[date] = initDuJour;
                kanbanParJourRef.current[date]      = initDuJour;
                onLanceChange(true);
                setIsLoadingJour(false);
                return;
            }

            const tourneesAvecPlace = tourneesDuJour
                .filter((t) => t.capaciteRestante > 0)
                .map((t) => ({ id: t.id, collecteurNom: t.collecteurNom, capaciteRestante: t.capaciteRestante }));

            const resVroom  = await fetch("/api/redistribution/proposer", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    clientIds: clientsDuJour.map((c) => c.id),
                    tourneesDisponibles: tourneesAvecPlace,
                }),
            });
            const dataVroom = (await resVroom.json()) as PropositionResponse;

            const fusion: ClientsParTournee = {};
            tourneesDuJour.forEach((t) => { fusion[t.id] = (initDuJour[t.id] ?? []).filter((c) => !c.isNew); });
            if (dataVroom.success) {
                Object.entries(dataVroom.tournees).forEach(([tid, clients]) => {
                    fusion[tid] = [...(fusion[tid] ?? []), ...clients];
                });
                // ⚠️ TEST TEMPORAIRE — À SUPPRIMER APRÈS LE TEST
                const clientsNewArr = Object.values(fusion).flat().filter((c) => c.isNew);
                if (clientsNewArr.length > 2) {
                    // Forcer 2 clients comme "non-assignés" pour tester la modale
                    const faux = clientsNewArr.splice(0, 2);
                    unassignedParJourRef.current[date] = faux;
                } else {
                    unassignedParJourRef.current[date] = [];
                }
            } else {
                unassignedParJourRef.current[date] = [];
            }

            tourneesParJourRef.current[date]    = tourneesDuJour;
            clientsInitParJourRef.current[date] = initDuJour;
            kanbanParJourRef.current[date]      = fusion;
            onLanceChange(true);
        } catch (error) {
            const { message } = handleRedistributionError(error);
            toast.error(message);
        } finally {
            setIsLoadingJour(false);
        }
    }, [tourneeAnnuleeKey, onLanceChange]);

    useEffect(() => {
        if (!modeSemaine || !jourActifDate) return;
        chargerEtLancerJour(jourActifDate);
    }, [modeSemaine, jourActifDate, chargerEtLancerJour]);

    const resetSemaine = () => {
        kanbanParJourRef.current = {};
        tourneesParJourRef.current = {};
        clientsInitParJourRef.current = {};
        clientsJourneeParJourRef.current = {};
        unassignedParJourRef.current = {};
    };

    const newParJour = semaineWeekDates.reduce<Record<string, number>>((acc, { date }) => {
        const clients = Object.values(kanbanParJourRef.current[date] ?? {}).flat();
        acc[date] = clients.filter((c) => c.isNew).length;
        return acc;
    }, {});

    const totalNew = Object.values(kanbanParJourRef.current)
        .flatMap(Object.values).flat()
        .filter((c) => (c as Client).isNew).length;

    const kanbanActif      = jourActifDate ? (kanbanParJourRef.current[jourActifDate] ?? {}) : {};
    const tourneesActif    = jourActifDate ? (tourneesParJourRef.current[jourActifDate] ?? []) : [];
    const unassignedActif  = jourActifDate ? (unassignedParJourRef.current[jourActifDate] ?? []) : [];

    const clearUnassigned = useCallback(() => {
        if (jourActifDate) {
            unassignedParJourRef.current[jourActifDate] = [];
        }
    }, [jourActifDate]);

    return {
        semaineWeekDates,
        jourActifDate,
        setJourActifDate,
        isLoadingJour,
        kanbanParJourRef,
        tourneesParJourRef,
        newParJour,
        totalNew,
        kanbanActif,
        tourneesActif,
        chargerEtLancerJour,
        resetSemaine,
        unassignedActif,
        clearUnassigned,
    };
}