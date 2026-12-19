'use client';
import { createContext, useContext, ReactNode } from 'react';
import { useVehicules, VEHICULE_COULEURS } from '@/app/lib/hooks/planning-redistribution/useVehicules';
import { Vehicule } from '@/app/lib/definition';

interface VehiculeContextType {
    vehicules: Vehicule[];
    isLoading: boolean;
    assignations: Record<string, number | null>;
    assigner: (tourneeId: string, vehiculeId: number | null) => Promise<void>;
    getCouleur: (vehiculeId: number | null | undefined) => string;
    getVehicule: (vehiculeId: number | null | undefined) => Vehicule | undefined;
}

const VehiculeContext = createContext<VehiculeContextType | undefined>(undefined);

export function VehiculeProvider({ children }: { children: ReactNode }) {
    const { vehicules, isLoading, assignations, assigner } = useVehicules();

    const getCouleur = (vehiculeId: number | null | undefined): string => {
        if (!vehiculeId) return '#9ca3af';
        return VEHICULE_COULEURS[vehiculeId] ?? '#6b7280';
    };

    const getVehicule = (vehiculeId: number | null | undefined): Vehicule | undefined => {
        if (!vehiculeId) return undefined;
        return vehicules.find(v => v.id === vehiculeId);
    };

    return (
        <VehiculeContext.Provider value={{ vehicules, isLoading, assignations, assigner, getCouleur, getVehicule }}>
            {children}
        </VehiculeContext.Provider>
    );
}

export function useVehiculeContext() {
    const ctx = useContext(VehiculeContext);
    if (!ctx) throw new Error('useVehiculeContext must be used within VehiculeProvider');
    return ctx;
}