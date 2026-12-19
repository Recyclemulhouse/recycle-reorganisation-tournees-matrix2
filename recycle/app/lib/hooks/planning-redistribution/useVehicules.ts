import { useState, useEffect, useCallback } from 'react';
import { Vehicule } from '@/app/lib/definition';
import toast from 'react-hot-toast';

// Couleurs fixes par id véhicule
export const VEHICULE_COULEURS: Record<number, string> = {
    1: '#2563eb', // Jumpy 1 — bleu
    2: '#7c3aed', // Jumpy 2 — violet
    3: '#ea580c', // Petit véh. — orange
};

export function useVehicules() {
    const [vehicules, setVehicules] = useState<Vehicule[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    // Map tourneeId → vehiculeId (état local optimiste)
    const [assignations, setAssignations] = useState<Record<string, number | null>>({});

    useEffect(() => {
        fetch('/api/planning-redistribution/vehicules')
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    setVehicules(data.vehicules);
                    // Charger les assignations sauvegardées en BDD
                    if (data.assignations) {
                        setAssignations(data.assignations);
                    }
                }
            })
            .catch(() => toast.error('Impossible de charger les véhicules'))
            .finally(() => setIsLoading(false));
    }, []);

    const assigner = useCallback(async (tourneeId: string, vehiculeId: number | null) => {
        // Optimistic update
        setAssignations(prev => ({ ...prev, [tourneeId]: vehiculeId }));

        try {
            const res = await fetch('/api/planning-redistribution/assigner-vehicule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tourneeId, vehiculeId }),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);
            toast.success(vehiculeId
                ? `Véhicule assigné`
                : `Véhicule retiré`
            );
        } catch {
            // Revert
            setAssignations(prev => ({ ...prev, [tourneeId]: null }));
            toast.error('Erreur lors de l\'assignation');
        }
    }, []);

    return { vehicules, isLoading, assignations, assigner };
}