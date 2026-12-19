// ClientDataContext.tsx
'use client'
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { ClientData, Disponibilite } from '@/app/lib/definition';

interface ClientDataContextProps {
    clients: ClientData[];
    disponibilites: Disponibilite[];
    clientHorsPlanning?: ClientData[] | null;
    setClients: React.Dispatch<React.SetStateAction<ClientData[]>>;
    setDisponibilites: React.Dispatch<React.SetStateAction<Disponibilite[]>>;
    getClientById: (entreprise: string) => ClientData | undefined;
    getDisponibilitesByEntreprise: (entreprise: string) => Disponibilite[] | undefined;
}

const ClientDataContext = createContext<ClientDataContextProps | undefined>(undefined);

export const ClientDataProvider = ({ children, initialClients, initialDisponibilites, clientHorsPlanning }: { children: ReactNode, initialClients: ClientData[], initialDisponibilites: Disponibilite[], clientHorsPlanning?: ClientData[] | null }) => {
    const [clients, setClients] = useState<ClientData[]>(initialClients);
    const [disponibilites, setDisponibilites] = useState<Disponibilite[]>(initialDisponibilites);

    useEffect(() => {
        setClients(initialClients);
        setDisponibilites(initialDisponibilites);
    }, [initialClients, initialDisponibilites, clientHorsPlanning]);


    const getClientById = (entreprise: string) => {
        return clients.find(elmt => elmt.entreprise === entreprise);
    };

    

const getDisponibilitesByEntreprise = (entreprise: string) => {
  const dispo = initialDisponibilites
    .filter(dispo => dispo.entreprise === entreprise && dispo.current === true)
    .map(dispo => {
      // Vérifie si les horaires ne sont pas null et enlève ":00" si présent
      const formatTime = (time?: string) => time?.endsWith(':00') ? time.slice(0, -3) : time;

      return {
        ...dispo,
        matin_debut: formatTime(dispo.matin_debut),
        matin_fin: formatTime(dispo.matin_fin),
        apresmidi_debut: formatTime(dispo.apresmidi_debut),
        apresmidi_fin: formatTime(dispo.apresmidi_fin)
      };
    });
  
  return dispo;
};


    return (
        <ClientDataContext.Provider value={{ clients, disponibilites, setClients, setDisponibilites, clientHorsPlanning, getClientById, getDisponibilitesByEntreprise }}>
            {children}
        </ClientDataContext.Provider>
    );
};

export const useClientData = () => {
    const context = useContext(ClientDataContext);
    if (context === undefined) {
        throw new Error('useClientData must be used within a ClientDataProvider');
    }
    return context;
};
