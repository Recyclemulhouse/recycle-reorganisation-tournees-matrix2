
'use client'
import React, { createContext, useContext, useState, ReactNode, useEffect, useCallback } from 'react';
import { TourneeDef, TourneeEntreprise } from '@/app/lib/definition';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface TourneesEntrepriseContextProps {
    tourneesEntreprise: TourneeEntreprise[];
    setTourneesEntreprise: React.Dispatch<React.SetStateAction<TourneeEntreprise[]>>;
    getTourneesEntrepriseByTourneeId: (tournee_id: string) => TourneeEntreprise[] ;
    getTourneeEntrepriseDuWeek : (weekDays : Date[]) => TourneeEntreprise[];
    countIncidents: () => number;
}

const TourneesEntrepriseContext = createContext<TourneesEntrepriseContextProps | undefined>(undefined);

export const TourneesEntrepriseProvider = ({ children, tourneeEntreprise }: { children: ReactNode, tourneeEntreprise: TourneeEntreprise[] }) => {
    const [tourneesEntreprise, setTourneesEntreprise] = useState<TourneeEntreprise[]>(tourneeEntreprise);

    useEffect(() => {
        setTourneesEntreprise(tourneeEntreprise);
    }, [tourneeEntreprise]);
    
    const getTourneesEntrepriseByTourneeId = (tournee_id: string) => {
        return tourneesEntreprise.filter(elmt => elmt.tournee_id === tournee_id );
    };


    const getTourneeEntrepriseDuWeek = (weekDays: Date[]) => {
        const formattedWeekDays = weekDays.map(day => format(day, 'P', { locale: fr }));

        return tourneesEntreprise.filter(elmt => 
            formattedWeekDays.includes(format(elmt.date, 'P', { locale: fr }))
        );
    };

      const countIncidents = useCallback(
        () =>
        tourneesEntreprise.filter(
            (te) =>
            te.incident_archived === false &&
            typeof te.commentaire_collecteur === 'string' &&
            te.commentaire_collecteur.trim() !== '',
        ).length,
        [tourneesEntreprise],
    );

    return (
        <TourneesEntrepriseContext.Provider value={{ tourneesEntreprise, setTourneesEntreprise,getTourneeEntrepriseDuWeek, getTourneesEntrepriseByTourneeId, countIncidents  }}>
            {children}
        </TourneesEntrepriseContext.Provider>
    );
};

export const useTourneesEntreprise = () => {
    const context = useContext(TourneesEntrepriseContext);
    if (!context) {
        throw new Error('useTourneeEntreprise must be used within a TourneesentepriseProvider');
    }
    return context;
};