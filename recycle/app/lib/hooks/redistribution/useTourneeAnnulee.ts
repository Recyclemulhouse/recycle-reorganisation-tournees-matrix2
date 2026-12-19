import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { handleRedistributionError } from "@/lib/redistribution/errors";
import type { Client } from "@/types/redistribution";

interface TourneeAnnuleeData {
    clientsDb: Client[];
    clientsJournee: Client[];
    tourneeDate: string | null;
    dateAffichage: string | null;
    collecteurNom: string | null;
    isLoadingJournee: boolean;
    tourneeIdsAnnulees: string[];
}

export function useTourneeAnnulee(
    tourneeAnnuleeKey: string | null,
    dateKey: string | null = null
): TourneeAnnuleeData {
    const [clientsDb, setClientsDb]                       = useState<Client[]>([]);
    const [clientsJournee, setClientsJournee]             = useState<Client[]>([]);
    const [tourneeDate, setTourneeDate]                   = useState<string | null>(null);
    const [dateAffichage, setDateAffichage]               = useState<string | null>(null);
    const [collecteurNom, setCollecteurNom]               = useState<string | null>(null);
    const [isLoadingJournee, setIsLoadingJournee]         = useState(false);
    const [tourneeIdsAnnulees, setTourneeIdsAnnulees]     = useState<string[]>([]);

    // Cas 1 : entrée par tournee_id (comportement existant)
    useEffect(() => {
        if (!tourneeAnnuleeKey) return;
        setClientsDb([]); setClientsJournee([]); setTourneeDate(null);
        setDateAffichage(null); setCollecteurNom(null); setTourneeIdsAnnulees([]);
        const charger = async () => {
            try {
                const response = await fetch(
                    `/api/redistribution/tournee-annulee?tournee_id=${tourneeAnnuleeKey}`,
                    { cache: "no-store" }
                );
                const data = await response.json();
                if (!response.ok || !data?.success) throw new Error(data?.error ?? "Erreur chargement clients");
                setClientsDb(data.clients ?? []);
                setTourneeDate(data.tourneeDate ?? null);
                setDateAffichage(data.dateAffichage ?? null);
                setCollecteurNom(data.collecteurNom ?? null);
                // En mode tournée unique, l'ID annulé c'est tourneeAnnuleeKey
                setTourneeIdsAnnulees([tourneeAnnuleeKey]);
            } catch (error) {
                const { message } = handleRedistributionError(error);
                toast.error(message);
            }
        };
        charger();
    }, [tourneeAnnuleeKey]);

    // Cas 2 : entrée par date directe (journée entière)
    useEffect(() => {
        if (tourneeAnnuleeKey || !dateKey) return;
        setClientsDb([]); setClientsJournee([]); setTourneeDate(null);
        setDateAffichage(null); setCollecteurNom(null); setTourneeIdsAnnulees([]);
        setIsLoadingJournee(true);
        const charger = async () => {
            try {
                const response = await fetch(
                    `/api/redistribution/clients-journee?date=${dateKey}`,
                    { cache: "no-store" }
                );
                const data = await response.json();
                if (!response.ok || !data?.success) throw new Error(data?.error ?? "Erreur chargement journée");
                const clients = (data.clients ?? []) as Client[];
                setClientsDb(clients);
                setClientsJournee(clients);
                setTourneeDate(dateKey);
                setDateAffichage(data.dateAffichage ?? dateKey);
                setCollecteurNom("Journée entière");
                setTourneeIdsAnnulees(data.tourneeIds ?? []);
            } catch (error) {
                const { message } = handleRedistributionError(error);
                toast.error(message);
            } finally {
                setIsLoadingJournee(false);
            }
        };
        charger();
    }, [dateKey, tourneeAnnuleeKey]);

    // Charger les clients des autres tournées annulées du même jour (cas tournee_id)
    useEffect(() => {
        if (!tourneeDate || !tourneeAnnuleeKey) return;
        const chargerJournee = async () => {
            setIsLoadingJournee(true);
            try {
                const params = new URLSearchParams({ date: tourneeDate });
                params.set("tournee_id_exclue", tourneeAnnuleeKey);
                const response = await fetch(`/api/redistribution/clients-journee?${params}`);
                const data     = await response.json();
                if (!response.ok || !data?.success) throw new Error(data?.error ?? "Erreur chargement journée");
                const autresClients = (data.clients ?? []) as Client[];
                const tousIds = new Set(clientsDb.map((c) => c.id));
                setClientsJournee([...clientsDb, ...autresClients.filter((c) => !tousIds.has(c.id))]);
                // Ajouter les IDs des autres tournées annulées
                setTourneeIdsAnnulees(prev => {
                    const existants = new Set(prev);
                    const nouveaux = (data.tourneeIds ?? []).filter((id: string) => !existants.has(id));
                    return [...prev, ...nouveaux];
                });
            } catch (error) {
                const { message } = handleRedistributionError(error);
                toast.error(message);
            } finally {
                setIsLoadingJournee(false);
            }
        };
        chargerJournee();
    }, [tourneeDate, tourneeAnnuleeKey]);

    useEffect(() => {
        if (clientsDb.length > 0 && clientsJournee.length === 0) {
            setClientsJournee(clientsDb);
        }
    }, [clientsDb]);

    return { clientsDb, clientsJournee, tourneeDate, dateAffichage, collecteurNom, isLoadingJournee, tourneeIdsAnnulees };
}