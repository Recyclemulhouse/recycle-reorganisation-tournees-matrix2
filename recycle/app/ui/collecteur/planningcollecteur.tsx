'use client';
import React, { useState, useEffect, useMemo } from 'react';
import TourneeCollecteur from './tourneecollecteur';
import { addWeeks, subWeeks, addDays, subDays, format, getDay, isWeekend } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ArrowLeftCircleIcon, ArrowRightCircleIcon } from '@heroicons/react/24/solid';
import { useTournee } from '@/app/contexte/tourneeContexte';
import { useDate } from '@/app/contexte/dateContexte';
import { useWidthScreen } from '@/app/contexte/widthScreenContexte';

export default function PlanningCollecteur() {
    const { tournees } = useTournee();
    const { currentDate, setCurrentDate, weekDays } = useDate();
    const { isWideScreen } = useWidthScreen()

    const handlePreviousWeek = () => {
        setCurrentDate(prevDate => subWeeks(prevDate, 1));
    };

    const handleNextWeek = () => {
        setCurrentDate(prevDate => addWeeks(prevDate, 1));
    };

    const handlePreviousDay = () => {
        setCurrentDate(prevDate => {
            const newDate = subDays(prevDate, 1);
            return isWeekend(newDate) ? subDays(newDate, getDay(newDate) === 0 ? 2 : 1) : newDate;
        });
    };

    const handleNextDay = () => {
        setCurrentDate(prevDate => {
            const newDate = addDays(prevDate, 1);
            return isWeekend(newDate) ? addDays(newDate, getDay(newDate) === 6 ? 2 : 1) : newDate;
        });
    };

    const tourneesParJour = useMemo(() => {
        return weekDays.map(day => ({
            jour: format(day, 'EEEE', { locale: fr }),
            date: day,
            tournees: tournees.filter(item => format(new Date(item.date), 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd'))
        }));
    }, [weekDays, tournees]);

    const currentDayTours = tourneesParJour.find(tours => tours.jour === format(currentDate, 'EEEE', { locale: fr }));

    return (
        <div className='flex flex-col w-full'>
            {/* Navigation avec titre */}
            <div className='flex flex-col items-center mb-6'>
                <h2 className="text-xl font-bold text-gray-800 mb-4">
                    Planning des tournées
                </h2>
                <div className='flex items-center space-x-4'>
                    <ArrowLeftCircleIcon
                        className="w-10 h-10 text-green-800 hover:scale-110 hover:bg-green-100 cursor-pointer transition-transform"
                        onClick={isWideScreen ? handlePreviousWeek : handlePreviousDay}
                    />
                    <div className="text-center">
                        <div className="text-sm text-gray-600">
                            {isWideScreen ? 'Semaine' : 'Jour'}
                        </div>
                    </div>
                    <ArrowRightCircleIcon
                        className="w-10 h-10 text-green-800 hover:scale-110 hover:bg-green-100 cursor-pointer transition-transform"
                        onClick={isWideScreen ? handleNextWeek : handleNextDay}
                    />
                </div>
            </div>

            {isWideScreen ? (
                <div className="grid grid-cols-5 gap-6 w-full">
                    {weekDays.map((day, index) => (
                        <div key={index} className="flex flex-col">
                            <div className="flex flex-col items-center mb-4 p-3 bg-white rounded-lg shadow-sm">
                                <div className="font-bold uppercase text-green-800">
                                    {format(day, 'EEEE', { locale: fr })}
                                </div>
                                <div className="text-sm text-gray-600">
                                    {format(day, 'dd MMM yyyy', { locale: fr })}
                                </div>
                            </div>
                            <div className="space-y-3">
                                {tourneesParJour[index].tournees.length === 0 ? (
                                    <div className="text-center py-4 text-gray-500 text-sm">
                                        Aucune tournée
                                    </div>
                                ) : (
                                    tourneesParJour[index].tournees.map((item, i) => (
                                        <TourneeCollecteur
                                            key={item.tournee_id}
                                            nbTournee={i + 1}
                                            tournee_id={item.tournee_id}
                                        />
                                    ))
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="flex flex-col items-center w-full max-w-md mx-auto">
                    <div className="flex flex-col items-center mb-6 p-4 bg-white rounded-lg shadow-sm w-full">
                        <div className="font-bold uppercase text-lg text-green-800">
                            {format(currentDate, 'EEEE', { locale: fr })}
                        </div>
                        <div className="text-sm text-gray-600">
                            {format(currentDate, 'dd MMM yyyy', { locale: fr })}
                        </div>
                    </div>
                    <div className="w-full space-y-4">
                        {currentDayTours?.tournees.length === 0 ? (
                            <div className="text-center py-8 text-gray-500">
                                Aucune tournée prévue pour ce jour
                            </div>
                        ) : (
                            currentDayTours?.tournees.map((item, i) => (
                                <TourneeCollecteur
                                    key={item.tournee_id}
                                    tournee_id={item.tournee_id}
                                    nbTournee={i + 1}
                                />
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
