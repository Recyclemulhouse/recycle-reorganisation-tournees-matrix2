'use client'
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';

interface WidthScreenContextProps {
    isWideScreen: boolean;
}

const WidthScreenContext = createContext<WidthScreenContextProps | undefined>(undefined);

export const WidthScreenProvider = ({ children }: { children: ReactNode }) => {
    const [isWideScreen, setIsWideScreen] = useState<boolean>(false);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const handleResize = () => {
                setIsWideScreen(window.innerWidth >= 1200);
            };

            handleResize(); // Set initial value
            
            if(window){
            window.addEventListener('resize', handleResize);

            return () => {
                window.removeEventListener('resize', handleResize);
            };
        }
        }
    }, []);

    return (
        <WidthScreenContext.Provider value={{ isWideScreen }}>
            {children}
        </WidthScreenContext.Provider>
    );
};

export const useWidthScreen = () => {
    const context = useContext(WidthScreenContext);
    if (!context) {
        throw new Error('useWidthScreen must be used within a WidthScreenProvider');
    }
    return context;
};
