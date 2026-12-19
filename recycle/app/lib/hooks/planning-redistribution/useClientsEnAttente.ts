import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';

export interface ClientEnAttente {
    id: string;
    nom: string;
    lat: number;
    lng: number;
    seaux: number;
    tourneeId: string;
    motif: string;
    date: string;
}

export function useClientsEnAttente(date: string | null) {
    const [clients, setClients] = useState<ClientEnAttente[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        setIsLoading(true);
        const url = date
            ? `/api/planning-redistribution/clients-en-attente?date=${date}`
            : `/api/planning-redistribution/clients-en-attente`;

        fetch(url)
            .then(r => r.json())
            .then(data => {
                if (data.success) setClients(data.clients);
            })
            .catch(() => toast.error('Erreur chargement clients en attente'))
            .finally(() => setIsLoading(false));
    }, [date, refreshKey]);

    const retirerAttente = useCallback(async (clientId: string, tourneeId: string) => {
        try {
            const res = await fetch('/api/planning-redistribution/retirer-attente', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ clientId, tourneeId }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);
            setClients(prev => prev.filter(c => !(c.id === clientId && c.tourneeId === tourneeId)));
        } catch {
            toast.error('Erreur lors du retrait');
        }
    }, []);

    const refresh = () => setRefreshKey(k => k + 1);

    return { clients, isLoading, retirerAttente, refresh };
}