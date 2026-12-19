'use client'
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import {  startOfWeek, addDays, format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface DateContexte {
    currentDate: Date;
    setCurrentDate: React.Dispatch<React.SetStateAction<Date>>;
    weekDays: Date[];
    week : Date [];
    setWeekDays: React.Dispatch<React.SetStateAction<Date[]>>;
    formatDate: (date: Date) => string; 
}

const DateContexte = createContext<DateContexte | undefined>(undefined);

export const DateProvider = ({ children }: { children: ReactNode}) => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [weekDays, setWeekDays] = useState<Date[]>([]);
    const [week, setWeek] = useState<Date[]>([]);
  
    
    useEffect(() => {
      const startDate = startOfWeek(currentDate, { weekStartsOn: 1 });
      const datesHorsWe = Array.from({ length: 5 }, (_, i) => addDays(startDate, i));
      setWeekDays(datesHorsWe);

      const datesWeInclus = Array.from({ length: 7 }, (_, i) => addDays(startDate, i));
      setWeek(datesWeInclus);
    }, [currentDate]);

    const formatDate = (date: Date) => {
        return format(date, 'P', { locale: fr }); // Format date to locale 'fr'
    };
      
    
    return (
        <DateContexte.Provider value={{ currentDate, setCurrentDate, weekDays, week, setWeekDays, formatDate  }}>
            {children}
        </DateContexte.Provider>
    );
};

export const useDate = () => {
    const context = useContext(DateContexte);
    if (!context) {
        throw new Error('dateConetxt must be used within a dateConetxt');
    }
    return context;
};