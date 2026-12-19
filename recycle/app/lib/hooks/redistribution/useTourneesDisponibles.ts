import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { handleRedistributionError } from "@/lib/redistribution/errors";
import type { TourneeDisponible, ClientsParTournee } from "@/types/redistribution";

interface TourneesDisponiblesData {
    tourneesDisponibles: TourneeDisponible[];
    setTourneesDisponibles: React.Dispatch<React.SetStateAction<TourneeDisponible[]>>;
    isLoadingTournees: boolean;
    clientsParTournee: ClientsParTournee;
    setClientsParTournee: React.Dispatch<React.SetStateAction<ClientsParTournee>>;
    clientsInitiauxRef: React.MutableRefObject<ClientsParTournee>;
    resetKanban: () => void;
    dureeParTourneeInit: Record<string, number>;
    distanceParTourneeInit: Record<string, number>;
}

export function useTourneesDisponibles(
    horizon: "J+1" | "J+2" | "J-1" | null,
    tourneeAnnuleeKey: string | null,
    modeSemaine: boolean,
    dateKey: string | null = null
): TourneesDisponiblesData {
    const [tourneesDisponibles, setTourneesDisponibles] = useState<TourneeDisponible[]>([]);
    const [isLoadingTournees, setIsLoadingTournees]     = useState(false);
    const [clientsParTournee, setClientsParTournee]     = useState<ClientsParTournee>({});
    const [dureeParTourneeInit, setDureeParTourneeInit] = useState<Record<string, number>>({});
    const [distanceParTourneeInit, setDistanceParTourneeInit] = useState<Record<string, number>>({});
    const clientsInitiauxRef = useRef<ClientsParTournee>({});

    useEffect(() => {
        if (!modeSemaine) {
            setTourneesDisponibles([]);
            setClientsParTournee({});
            clientsInitiauxRef.current = {};
        }
    }, [horizon, tourneeAnnuleeKey, dateKey]);

    useEffect(() => {
        if (modeSemaine) return;

        const chargerTournees = async () => {
            setIsLoadingTournees(true);
            try {
                const params = new URLSearchParams();

                if (horizon) {
                    params.set("horizon", horizon);
                }
                if (tourneeAnnuleeKey) {
                    params.set("tournee_annulee_id", tourneeAnnuleeKey);
                }
                // Entrée par date directe — passer la date comme référence pour J+1/J+2
                if (dateKey && !tourneeAnnuleeKey) {
                    params.set("tournee_annulee_date", dateKey);
                }

                const response = await fetch(`/api/redistribution/tournees-disponibles?${params.toString()}`);
                const data     = await response.json();

                if (!response.ok) {
                    const { message } = handleRedistributionError(new Error(data?.error ?? "Erreur chargement tournées"));
                    toast.error(message);
                    setTourneesDisponibles([]);
                    setClientsParTournee({});
                    clientsInitiauxRef.current = {};
                    return;
                }

                if (!data?.success) {
                    setTourneesDisponibles([]);
                    setClientsParTournee({});
                    clientsInitiauxRef.current = {};
                    return;
                }

                setTourneesDisponibles(data.tourneesDisponibles);

                // Charger durée/distance depuis la BDD
                if (data.dureeParTournee) setDureeParTourneeInit(data.dureeParTournee);
                if (data.distanceParTournee) setDistanceParTourneeInit(data.distanceParTournee);

                const init: ClientsParTournee = {};
                data.tourneesDisponibles.forEach((t: TourneeDisponible) => {
                    init[t.id] = data.clientsInitiaux?.[t.id] ?? [];
                });
                clientsInitiauxRef.current = init;
                setClientsParTournee(init);

            } catch (error) {
                const { message } = handleRedistributionError(error);
                toast.error(message);
                setTourneesDisponibles([]);
                setClientsParTournee({});
                clientsInitiauxRef.current = {};
            } finally {
                setIsLoadingTournees(false);
            }
        };

        chargerTournees();
    }, [horizon, tourneeAnnuleeKey, modeSemaine, dateKey]);

    const resetKanban = () => {
        const init: ClientsParTournee = {};
        tourneesDisponibles.forEach((t) => {
            init[t.id] = (clientsInitiauxRef.current[t.id] ?? []).filter((c) => !c.isNew);
        });
        setClientsParTournee(init);
    };

    return {
        tourneesDisponibles,
        setTourneesDisponibles,
        isLoadingTournees,
        clientsParTournee,
        setClientsParTournee,
        clientsInitiauxRef,
        resetKanban,
        dureeParTourneeInit,
        distanceParTourneeInit,
    };
}