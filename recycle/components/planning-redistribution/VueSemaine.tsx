'use client';

import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useState, useEffect } from 'react';
import { useTournee } from '@/app/contexte/tourneeContexte';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import { useDate } from '@/app/contexte/dateContexte';
import { Collecteur } from '@/app/lib/definition';
import { XCircleIcon, CheckCircleIcon, CalendarDaysIcon, ClockIcon, ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/24/outline';
import { getJoursFeries } from "@/lib/joursFeries";
import { TourneeCardPlanning } from './TourneeCardPlanning';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { annulerToutesLesTourneesduJour } from '@/app/lib/actionsTournees';
import { VehiculeTimeSummary } from './VehiculeTimeSummary';

const VERT        = "#166534";
const GRIS_FOND   = "#f9fafb";
const GRIS_BORDER = "#e5e7eb";
const ROUGE_FERIE = '#fef2f2';
const ROUGE_BORDER = '#fca5a5';
const ROUGE_BADGE = '#ef4444';
const ROUGE_TEXT = '#991b1b';
const ROUGE_TEXT_SOFT = '#dc2626';

interface VueSemaineProps {
    collecteurs: Collecteur[];
    onJourSelect: (jour: string) => void;
    highlightedClient?: string | null;
}

export function VueSemaine({ collecteurs, onJourSelect, highlightedClient }: VueSemaineProps) {
    const { tournees } = useTournee();
    const { tourneesEntreprise, getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
    const { weekDays } = useDate();
    const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});
    const [annulationEnCours, setAnnulationEnCours] = useState<string | null>(null);
    const router = useRouter();

    // Auto-expand le jour qui contient le client recherché
    useEffect(() => {
        if (highlightedClient && tourneesEntreprise) {
            const tes = tourneesEntreprise.filter(t => t.entreprise === highlightedClient);
            if (tes.length > 0) {
                setExpandedDays(prev => {
                    const newExpanded = { ...prev };
                    tes.forEach(te => {
                        const tournee = tournees.find(t => t.tournee_id === te.tournee_id);
                        if (tournee) {
                            const jourTournee = tournee.date instanceof Date
                                ? format(tournee.date, 'yyyy-MM-dd')
                                : String(tournee.date).split('T')[0];
                            newExpanded[jourTournee] = true;
                        }
                    });
                    return newExpanded;
                });
            }
        }
    }, [highlightedClient, tourneesEntreprise, tournees]);

    const toggleDay = (dayFormatted: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setExpandedDays(prev => ({ ...prev, [dayFormatted]: !prev[dayFormatted] }));
    };

    const handleAnnulerJournee = async (dayFormatted: string) => {
        if (!confirm(`Annuler toutes les tournées du ${dayFormatted} ?`)) return;
        setAnnulationEnCours(dayFormatted);
        const result = await annulerToutesLesTourneesduJour(dayFormatted, 'Annulation journée complète');
        setAnnulationEnCours(null);
        if (result.success) {
            toast.success(result.message);
            router.push(`/redistribution?date=${dayFormatted}`);
        } else {
            toast.error(result.message);
        }
    };

    return (
        <div className="grid grid-cols-5 gap-3">
            {weekDays.map(day => {
                const dayFormatted = format(day, 'yyyy-MM-dd');
                const isFerie = getJoursFeries(day.getFullYear()).includes(dayFormatted);
                const isExpanded = expandedDays[dayFormatted] ?? false;

                const tourneesJour = tournees.filter(t => {
                    const d = t.date instanceof Date
                        ? format(t.date, 'yyyy-MM-dd')
                        : String(t.date).split('T')[0];
                    return d === dayFormatted;
                });

                const actives = tourneesJour.filter(t =>
                    t.statut_tournee !== 'annulée' &&
                    !t.redistribution_validee &&
                    getTourneesEntrepriseByTourneeId(t.tournee_id).length > 0
                );
                const annulees = tourneesJour.filter(t => t.statut_tournee === 'annulée');
                const redistribuees = tourneesJour.filter(t => t.redistribution_validee);
                const enAttenteRedist = annulees.filter(t => !t.redistribution_validee);
                const totalClients = tourneesJour.reduce((acc, t) =>
                    acc + getTourneesEntrepriseByTourneeId(t.tournee_id).length, 0
                );

                const tourneesAvecClients = tourneesJour.filter(t =>
                    getTourneesEntrepriseByTourneeId(t.tournee_id).length > 0
                );

                return (
                    <div
                        key={dayFormatted}
                        className="flex flex-col rounded-xl border text-left transition-all"
                        style={{
                            background: isFerie ? ROUGE_FERIE : '#fff',
                            borderColor: isFerie ? ROUGE_BORDER : (enAttenteRedist.length > 0 ? '#fca5a5' : GRIS_BORDER),
                            borderWidth: (enAttenteRedist.length > 0 || isFerie) ? '2px' : '1px',
                        }}
                    >
                        {/* Header jour */}
                        <div
                            className="flex flex-col gap-3 p-4 cursor-pointer hover:bg-gray-50 rounded-t-xl transition-colors"
                            onClick={() => !isFerie && onJourSelect(dayFormatted)}
                        >
                            {/* Titre jour */}
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-bold text-sm capitalize"
                                       style={{ color: isFerie ? ROUGE_TEXT : VERT }}>
                                        {format(day, 'EEEE', { locale: fr })}
                                    </p>
                                    <p className="text-xs"
                                       style={{ color: isFerie ? ROUGE_TEXT_SOFT : '#9ca3af' }}>
                                        {format(day, 'dd MMM', { locale: fr })}
                                    </p>
                                </div>
                                {isFerie && (
                                    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white"
                                          style={{ background: ROUGE_BADGE }}>
                                        Férié
                                    </span>
                                )}
                            </div>

                            {/* Résumé véhicules du jour */}
                            {!isFerie && tourneesJour.length > 0 && (
                                <VehiculeTimeSummary tourneesJour={tourneesJour} />
                            )}

                            {/* Badge en attente */}
                            {!isFerie && enAttenteRedist.length > 0 && (
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold"
                                     style={{ background: '#fee2e2', color: '#dc2626' }}>
                                    <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                                    {enAttenteRedist.length} en attente
                                </div>
                            )}

                            {/* Stats */}
                            {!isFerie && (
                                <div className="flex flex-col gap-1.5 w-full">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-gray-500 flex items-center gap-1">
                                            <CalendarDaysIcon className="w-3.5 h-3.5" />
                                            Actives
                                        </span>
                                        <span className="font-bold text-gray-700">{actives.length}</span>
                                    </div>
                                    {annulees.length > 0 && (
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-red-500 flex items-center gap-1">
                                                <XCircleIcon className="w-3.5 h-3.5" />
                                                Annulées
                                            </span>
                                            <span className="font-bold text-red-500">{annulees.length}</span>
                                        </div>
                                    )}
                                    {redistribuees.length > 0 && (
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="flex items-center gap-1" style={{ color: VERT }}>
                                                <CheckCircleIcon className="w-3.5 h-3.5" />
                                                Redistribuées ✓
                                            </span>
                                            <span className="font-bold" style={{ color: VERT }}>{redistribuees.length}</span>
                                        </div>
                                    )}
                                    <div className="mt-1 pt-1.5 border-t flex items-center justify-between text-xs"
                                         style={{ borderColor: GRIS_BORDER }}>
                                        <span className="text-gray-400">Clients</span>
                                        <span className="font-semibold text-gray-600">{totalClients}</span>
                                    </div>
                                </div>
                            )}

                            {/* CTA */}
                            {!isFerie && (
                                <div className="flex flex-col gap-1.5 w-full">
                                    <div className="w-full flex items-center justify-center py-1.5 rounded-lg text-xs font-semibold"
                                         style={{ background: GRIS_FOND, color: '#6b7280' }}>
                                        Voir le détail →
                                    </div>
                                    {actives.length > 0 && (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleAnnulerJournee(dayFormatted); }}
                                            disabled={annulationEnCours === dayFormatted}
                                            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 transition-colors disabled:opacity-50"
                                        >
                                            {annulationEnCours === dayFormatted ? '⏳ Annulation...' : '🚫 Annuler toute la journée'}
                                        </button>
                                    )}
                                    {enAttenteRedist.length > 0 && (
                                        <Link
                                            href={`/redistribution?date=${dayFormatted}`}
                                            onClick={(e) => e.stopPropagation()}
                                            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold border border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100 transition-colors"
                                        >
                                            ↪ Redistribuer la journée
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Toggle expand tournées */}
                        {!isFerie && tourneesAvecClients.length > 0 && (
                            <>
                                <button
                                    onClick={(e) => toggleDay(dayFormatted, e)}
                                    className="flex items-center justify-center gap-1.5 py-2 border-t text-xs font-semibold text-gray-500 hover:bg-gray-50 transition-colors"
                                    style={{ borderColor: GRIS_BORDER }}
                                >
                                    {isExpanded ? (
                                        <>
                                            <ChevronUpIcon className="w-3.5 h-3.5" />
                                            Masquer les tournées
                                        </>
                                    ) : (
                                        <>
                                            <ChevronDownIcon className="w-3.5 h-3.5" />
                                            Voir les tournées ({tourneesAvecClients.length})
                                        </>
                                    )}
                                </button>

                                {isExpanded && (
                                    <div className="flex flex-col gap-2 p-3 border-t"
                                         style={{ borderColor: GRIS_BORDER }}>
                                        {tourneesAvecClients.map((tournee, i) => (
                                            <TourneeCardPlanning
                                                key={tournee.tournee_id}
                                                tournee={tournee}
                                                nbTournee={i + 1}
                                                collecteurs={collecteurs}
                                                date={day}
                                                highlightedClient={highlightedClient}
                                            />
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                );
            })}
        </div>
    );
}