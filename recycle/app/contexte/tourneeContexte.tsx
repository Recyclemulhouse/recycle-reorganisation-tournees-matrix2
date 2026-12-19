// tourneeContext.tsx
/**
 * OPTIMISATION TEMPORELLE DES ÉCRITURES
 *
 * Pour éviter les timeouts lors de l'écriture d'une trop grande quantité de données,
 * les modifications de tournées futures sont limitées à 6 mois maximum.
 *
 * - getAllFutureTourneeFromContext() : Limite automatiquement à 6 mois
 * - Cette limitation s'applique à toutes les actions de modification/suppression de tournées futures
 * - Job mensuel manuel recommandé pour synchronisation au-delà de 6 mois si nécessaire
 *
 * Voir documentation complète dans Documentation_Recycle.md
 */
'use client'
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { TourneeDef, TourneeEntreprise } from '@/app/lib/definition';
import { formatISO } from 'date-fns';

interface TourneeContexteProps {
    tournees: TourneeDef[];
    setTournees: React.Dispatch<React.SetStateAction<TourneeDef[]>>;
    getTourneeById: (tournee_id: string) => TourneeDef | undefined;
    getAllFutureTourneeFromContext: (TourneeEntreprise : TourneeEntreprise) => TourneeDef[];
    isExceptionnal: (tournee_id : string) => boolean | undefined;

}

const TourneeContexte = createContext<TourneeContexteProps | undefined>(undefined);

export const TourneeProvider = ({ children, initialTournees }: { children: ReactNode, initialTournees: TourneeDef[] }) => {
    const [tournees, setTournees] = useState<TourneeDef[]>(initialTournees);

    useEffect(() => {
        setTournees(initialTournees);
    }, [initialTournees]);

    const getTourneeById = (tournee_id: string) => {
        return tournees.find(elmt => elmt.tournee_id === tournee_id );
    };

    const isExceptionnal = (tournee_id : string) => {
        return tournees.find(elmt => elmt.tournee_id === tournee_id)?.tournee_exceptionnelle 
    }

   const getAllFutureTourneeFromContext = (tourneeEntreprise: TourneeEntreprise) => {
        const jourSemaine = tourneeEntreprise.date.getDay();
        const formattedDate = formatISO(tourneeEntreprise.date);

        // Limite de 6 mois pour éviter les timeouts lors des écritures
        const sixMonthsFromNow = new Date();
        sixMonthsFromNow.setMonth(sixMonthsFromNow.getMonth() + 6);

        // Trouver la tournée correspondante pour obtenir le tournee_index
        const correspondingTournee = tournees.find(tournee => tournee.tournee_id === tourneeEntreprise.tournee_id);
        if (!correspondingTournee) {
            throw new Error(`Aucune tournée trouvée pour tournee_id ${tourneeEntreprise.tournee_id}`);
        }
        const tourneeIndex = correspondingTournee.tournee_index;

        return tournees.filter(tournee => {
            const tourneeDate = new Date(tournee.date);
            return tournee.tournee_index === tourneeIndex &&
                   tourneeDate.getDay() === jourSemaine &&
                   tourneeDate >= new Date(formattedDate) &&
                   tourneeDate <= sixMonthsFromNow &&  // LIMITE 6 MOIS
                   !tournee.tournee_exceptionnelle &&
                   tournee.tournee_id !== tourneeEntreprise.tournee_id;
        });
    }



    return (
        <TourneeContexte.Provider value={{ tournees, setTournees, getTourneeById, getAllFutureTourneeFromContext, isExceptionnal }}>
            {children}
        </TourneeContexte.Provider>
    );
};

export const useTournee = () => {
    const context = useContext(TourneeContexte);
    if (context === undefined) {
        throw new Error('useClientData must be used within a ClientDataProvider');
    }
    return context;
};
