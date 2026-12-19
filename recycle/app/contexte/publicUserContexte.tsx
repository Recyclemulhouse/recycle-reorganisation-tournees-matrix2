// ClientDataContext.tsx
'use client'
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { PublicUser } from '@/app/lib/definition';

interface PublicUserContextProps {
    users: PublicUser[];
    setUsers: React.Dispatch<React.SetStateAction<PublicUser[]>>;
    refreshUsers: () => Promise<void>;
}

const PublicUsersContext = createContext<PublicUserContextProps | undefined>(undefined);

export const PublicUsersProvider = ({ children, initialUsers}: { children: ReactNode, initialUsers: PublicUser[]}) => {
    const [users, setUsers] = useState<PublicUser[]>(initialUsers);

    useEffect(() => {
        setUsers(initialUsers);
    }, [initialUsers]);

    const refreshUsers = async () => {
        try {
            const response = await fetch('/api/users', { method: 'GET', cache: 'no-store' });

            if (response.ok) {
                const newUsers = await response.json();
                setUsers(newUsers);
            }
        } catch (error) {
            console.error('Erreur lors du rafraîchissement des utilisateurs:', error);
        }
    };

    return (
        <PublicUsersContext.Provider value={{ users, setUsers, refreshUsers}}>
            {children}
        </PublicUsersContext.Provider>
    );
};

export const usePublicUsers = () => {
    const context = useContext(PublicUsersContext);
    if (context === undefined) {
        throw new Error('usePublicUsers must be used within a PublicUsersProvider');
    }
    return context;
};
