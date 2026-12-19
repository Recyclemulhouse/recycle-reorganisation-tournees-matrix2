// components/Planning.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addWeeks, subWeeks, getWeek, format, subDays, isWeekend, addDays, getDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ArrowLeftCircleIcon, ArrowRightCircleIcon, ArrowPathIcon } from '@heroicons/react/24/solid';
import Tournee from './tournee';
import { useTournee } from '@/app/contexte/tourneeContexte';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import { useDate } from '@/app/contexte/dateContexte';
import { updateTourneeExceptionnelle } from '@/app/lib/actionsTournees';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import Tooltip from '../tooltip';
import { useWidthScreen } from '@/app/contexte/widthScreenContexte';
import { useRefreshData } from './gestionnaire';
import { Collecteur } from '@/app/lib/definition';
import DataSeauxCaParJour from './DataSeauxCaParJour';

interface PlanningProps {
  collecteurId?: string;
  collecteurs?: Collecteur[];
}

const JOURS_FERIES_2026 = [
  '2026-01-01',
  '2026-04-03',
  '2026-04-06',
  '2026-05-01',
  '2026-05-08',
  '2026-05-14',
  '2026-05-25',
  '2026-07-14',
  '2026-08-15',
  '2026-11-01',
  '2026-11-11',
  '2026-12-25',
  '2026-12-26',
];

const isFerie = (day: Date) => JOURS_FERIES_2026.includes(format(day, 'yyyy-MM-dd'));

export default function Planning({ collecteurId, collecteurs = [] }: PlanningProps) {
  const { tournees } = useTournee();
  const { tourneesEntreprise } = useTourneesEntreprise();
  const { currentDate, setCurrentDate, weekDays } = useDate();
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const { isWideScreen } = useWidthScreen();
  const [isExceptionnal, setIsExceptionnal] = useState<boolean>(false);
  const [expandedTournees, setExpandedTournees] = useState<Record<string, boolean>>({});
  const tourneeRefs = useRef<(HTMLDivElement | null)[][]>([]);
  const refreshData = useRefreshData();
  const [tourneeHeights, setTourneeHeights] = useState<number[]>([]);

  const handleTourneeExpandedChange = useCallback((tourneeId: string, isExpanded: boolean) => {
    setExpandedTournees(prev => {
      if (prev[tourneeId] === isExpanded) return prev;
      return { ...prev, [tourneeId]: isExpanded };
    });
  }, []);

  const handlePreviousWeek = () => {
    setCurrentDate(prevDate => subWeeks(prevDate, 1));
    setTimeout(() => refreshData(), 100);
  };

  const handleNextWeek = () => {
    setCurrentDate(prevDate => addWeeks(prevDate, 1));
    setTimeout(() => refreshData(), 100);
  };

  const handlePreviousDay = () => {
    setCurrentDate(prevDate => {
      const newDate = subDays(prevDate, 1);
      return isWeekend(newDate) ? subDays(newDate, getDay(newDate) === 0 ? 2 : 1) : newDate;
    });
    setTimeout(() => refreshData(), 100);
  };

  const handleNextDay = () => {
    setCurrentDate(prevDate => {
      const newDate = addDays(prevDate, 1);
      return isWeekend(newDate) ? addDays(newDate, getDay(newDate) === 6 ? 2 : 1) : newDate;
    });
    setTimeout(() => refreshData(), 100);
  };

  const handleRefresh = () => refreshData();

  const handleExceptionalWeek = () => {
    const table_tournee_id: string[] = [];
    const table_tournee_exceptionnelle: boolean[] = [];

    weekDays.forEach(day => {
      const tourneesOfDay = tournees.filter(item => {
        const itemDate = item.date instanceof Date
            ? format(item.date, 'yyyy-MM-dd')
            : String(item.date).split('T')[0];
        return itemDate === format(day, 'yyyy-MM-dd');
      });

      tourneesOfDay.forEach(tournee => {
        table_tournee_id.push(`'${tournee.tournee_id}'`);
        table_tournee_exceptionnelle.push(!tournee.tournee_exceptionnelle);
      });
    });

    updateTourneeExceptionnelle(table_tournee_id, table_tournee_exceptionnelle);
    refreshData();
  };

  const weekNumber = getWeek(currentDate, { locale: fr });

  const tourneesParJour = useMemo(() => {
    return weekDays.map(day => {
      const dayFormatted = format(day, 'yyyy-MM-dd');
      const tourneesFiltered = tournees.filter(item => {
        const itemDate = item.date instanceof Date
            ? format(item.date, 'yyyy-MM-dd')
            : String(item.date).split('T')[0];
        // REC-114 : on exclut les tournées dont la redistribution a été validée
        return itemDate === dayFormatted && !item.redistribution_validee;
      });
      return {
        jour: format(day, 'EEEE', { locale: fr }),
        date: day,
        tournees: tourneesFiltered,
      };
    });
  }, [weekDays, tournees]);

  const currentDayTours = tourneesParJour.find(
      tours => tours.jour === format(currentDate, 'EEEE', { locale: fr })
  );

  useEffect(() => {
    const filteredTours = tourneesParJour.flatMap(day => day.tournees);
    setIsExceptionnal(filteredTours.some(t => t.tournee_exceptionnelle));
  }, [currentDate, tournees, tourneesParJour]);

  const handleDateChange = (date: Date) => {
    setCurrentDate(date);
    setShowDatePicker(false);
  };

  const toggleDatePicker = () => setShowDatePicker(prev => !prev);

  useEffect(() => {
    const calculateHeights = () => {
      const heights: number[] = [];
      tourneeRefs.current.forEach(dayRefs => {
        dayRefs.forEach((ref, subIndex) => {
          if (ref) {
            const tourneeId = ref.getAttribute('data-tournee-id');
            const isExpanded = tourneeId ? expandedTournees[tourneeId] !== false : true;
            if (isExpanded) {
              heights[subIndex] = Math.max(heights[subIndex] || 0, ref.scrollHeight);
            }
          }
        });
      });
      setTourneeHeights(heights);
    };

    const timeoutId = setTimeout(calculateHeights, 0);
    window.addEventListener('resize', calculateHeights);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('resize', calculateHeights);
    };
  }, [tournees, tourneesEntreprise, weekDays, expandedTournees]);

  return (
      <div className='flex flex-col w-full'>
        <div className='flex flex-row w-full items-center justify-between'>
          <div className='flex-1'></div>

          <div className='flex justify-center items-center'>
            <ArrowLeftCircleIcon
                className={`w-9 ${isExceptionnal ? 'text-orange-800' : 'text-green-800'} hover:scale-110 cursor-pointer`}
                onClick={isWideScreen ? handlePreviousWeek : handlePreviousDay}
            />

            <span
                className={`mx-4 text-center cursor-pointer ${showDatePicker ? 'hidden' : ''}`}
                onClick={toggleDatePicker}
            >
            <Tooltip text='Sélectionne une date'>Semaine {weekNumber}</Tooltip>
          </span>

            {showDatePicker && (
                <DatePicker
                    selected={currentDate}
                    onChange={handleDateChange}
                    dateFormat="dd/MM/yyyy"
                    locale={fr}
                    inline
                />
            )}

            <ArrowRightCircleIcon
                className={`w-9 ${isExceptionnal ? 'text-orange-800' : 'text-green-800'} hover:scale-110 cursor-pointer`}
                onClick={isWideScreen ? handleNextWeek : handleNextDay}
            />
          </div>

          <div className='flex-1 flex justify-end items-center space-x-4'>
            <ArrowPathIcon
                className="w-8 h-8 text-green-800 hover:scale-110 hover:bg-green-100 cursor-pointer transition-transform rounded-full p-1"
                onClick={handleRefresh}
                title="Actualiser les données"
            />
            {isWideScreen ? (
                <button
                    className="flex items-center justify-between p-5 text-xs font-medium rounded-full w-52 hover:bg-white transition-all hover:border-green-800"
                    onClick={handleExceptionalWeek}
                >
              <span className={`flex-1 text-center border-s-8 ${isExceptionnal ? 'text-green-800 border-green-800' : 'text-orange-800 border-orange-800'}`}>
                {isExceptionnal ? 'Semaine classique' : 'Semaine exceptionnelle'}
              </span>
                  <div className={`w-6 h-6 rounded-full ${isExceptionnal ? 'bg-green-800' : 'bg-orange-800'} transition-all`}></div>
                </button>
            ) : (
                <button
                    className="flex items-center justify-between p-5 text-xs font-medium rounded-full bg-transparent hover:bg-white transition-all hover:border-green-800"
                    onClick={handleExceptionalWeek}
                >
                  <div className={`w-6 h-6 rounded-full ${isExceptionnal ? 'bg-green-800' : 'bg-orange-800'} transition-all`}></div>
                </button>
            )}
          </div>
        </div>

        {isWideScreen ? (
            <div className="grid grid-cols-5 gap-4 p-4 w-full">
              {weekDays.map((day, index) => {
                const ferie = isFerie(day);
                return (
                    <div key={index} className={`flex flex-col ${ferie ? 'opacity-50' : ''}`}>
                      <div className="flex flex-col items-center mb-4 p-2">
                        <div className="font-bold uppercase">
                          {format(day, 'EEEE', { locale: fr })}
                        </div>
                        <div className="text-sm">
                          {format(day, 'dd MMM yyyy', { locale: fr })}
                        </div>
                        {ferie && (
                            <div className="text-xs text-red-600 font-medium mt-1">Jour férié</div>
                        )}
                      </div>
                      <DataSeauxCaParJour tabTourneeId={tourneesParJour[index].tournees.map(t => t.tournee_id)} />

                      {tourneesParJour[index].tournees.map((item, nbTournee) => {
                        const isExpanded = expandedTournees[item.tournee_id] !== false;
                        const minHeight = isExpanded && tourneeHeights[nbTournee] ? `${tourneeHeights[nbTournee]}px` : 'auto';
                        return (
                            <div
                                className="relative"
                                ref={el => {
                                  if (!tourneeRefs.current[index]) tourneeRefs.current[index] = [];
                                  tourneeRefs.current[index][nbTournee] = el;
                                }}
                                data-tournee-id={item.tournee_id}
                                key={item.tournee_id}
                                style={{ minHeight }}
                            >
                              <Tournee
                                  tournee_id={item.tournee_id}
                                  nbTournee={nbTournee + 1}
                                  date={day}
                                  tournee_exceptionnelle={item.tournee_exceptionnelle}
                                  statut_tournee={item.statut_tournee}
                                  redistribution_validee={item.redistribution_validee} // ← REC-114
                                  collecteurId={collecteurId}
                                  collecteurs={collecteurs}
                                  onExpandedChange={handleTourneeExpandedChange}
                              />
                            </div>
                        );
                      })}
                    </div>
                );
              })}
            </div>
        ) : (
            <div className="flex flex-col">
              <div className="flex flex-col items-center mb-4 p-2">
                <div className="font-bold uppercase">
                  {format(currentDate, 'EEEE', { locale: fr })}
                </div>
                <div className="text-sm">
                  {format(currentDate, 'dd MMM yyyy', { locale: fr })}
                </div>
                {isFerie(currentDate) && (
                    <div className="text-xs text-red-600 font-medium mt-1">Jour férié</div>
                )}
              </div>
              {currentDayTours?.tournees.map((item, nbTournee) => (
                  <Tournee
                      key={item.tournee_id}
                      tournee_id={item.tournee_id}
                      nbTournee={nbTournee + 1}
                      date={currentDate}
                      tournee_exceptionnelle={item.tournee_exceptionnelle}
                      statut_tournee={item.statut_tournee}
                      redistribution_validee={item.redistribution_validee} // ← REC-114
                      collecteurId={collecteurId}
                      collecteurs={collecteurs}
                      onExpandedChange={handleTourneeExpandedChange}
                  />
              ))}
            </div>
        )}
      </div>
  );
}