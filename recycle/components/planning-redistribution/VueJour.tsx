'use client';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useState } from 'react';
import { Collecteur } from '@/app/lib/definition';
import { useTournee } from '@/app/contexte/tourneeContexte';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import { TourneeCardPlanning } from './TourneeCardPlanning';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { getJoursFeries } from '@/lib/joursFeries';

interface VueJourProps {
    day: Date;
    collecteurs: Collecteur[];
}

export function VueJour({ day, collecteurs }: VueJourProps) {
    const { tournees } = useTournee();
    const { getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
    const [afficherVides, setAfficherVides] = useState(false);

    const dayFormatted = format(day, 'yyyy-MM-dd');
    const isFerie = getJoursFeries(day.getFullYear()).includes(dayFormatted);

    const tourneesJour = tournees.filter(t => {
        const d = t.date instanceof Date
            ? format(t.date, 'yyyy-MM-dd')
            : String(t.date).split('T')[0];
        return d === dayFormatted;
    });

    const tourneesAvecClients = tourneesJour.filter(t =>
        getTourneesEntrepriseByTourneeId(t.tournee_id).length > 0
    );

    const tourneesAffichees = afficherVides ? tourneesJour : tourneesAvecClients;
    const nbVides = tourneesJour.length - tourneesAvecClients.length;

    return (
        <div className={`flex flex-col gap-4 ${isFerie ? 'opacity-50 pointer-events-none' : ''}`}>
            {/* Header jour */}
            <div className="flex items-center justify-between">
                <div>
                    <p className="font-bold uppercase text-gray-700 text-sm">
                        {format(day, 'EEEE', { locale: fr })}
                    </p>
                    <p className="text-xs text-gray-400">{format(day, 'dd MMM yyyy', { locale: fr })}</p>
                    {isFerie && <p className="text-xs text-red-500 font-medium mt-0.5">Jour férié</p>}
                </div>
                <div className="flex items-center gap-2">
                    {nbVides > 0 && (
                        <button
                            onClick={() => setAfficherVides(v => !v)}
                            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors px-2 py-1 rounded-lg hover:bg-gray-100"
                        >
                            {afficherVides
                                ? <EyeSlashIcon className="w-3.5 h-3.5" />
                                : <EyeIcon className="w-3.5 h-3.5" />
                            }
                            {afficherVides ? 'Masquer vides' : `${nbVides} vide${nbVides > 1 ? 's' : ''}`}
                        </button>
                    )}
                    <span className="text-xs font-semibold bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
            {tourneesAvecClients.length} tournée{tourneesAvecClients.length > 1 ? 's' : ''}
          </span>
                </div>
            </div>

            {/* Tournées en colonnes */}
            {tourneesAffichees.length === 0 ? (
                <div className="bg-gray-50 rounded-xl p-8 text-center text-sm text-gray-400">
                    Aucune tournée avec clients ce jour
                </div>
            ) : (
                <div className="grid gap-4" style={{
                    gridTemplateColumns: `repeat(${Math.min(tourneesAffichees.length, 3)}, minmax(0, 1fr))`
                }}>
                    {tourneesAffichees.sort((a, b) => a.tournee_id.localeCompare(b.tournee_id)).map((tournee, i) => (
                        <TourneeCardPlanning
                            key={tournee.tournee_id}
                            tournee={tournee}
                            nbTournee={i + 1}
                            collecteurs={collecteurs}
                            date={day}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}