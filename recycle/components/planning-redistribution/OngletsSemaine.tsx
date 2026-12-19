'use client';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

const VERT        = "#166534";
const VERT_CLAIR  = "#dcfce7";
const GRIS_BORDER = "#e5e7eb";

interface OngletsSemaineProps {
    weekDays: Date[];
    jourActif: string | null;
    onJourChange: (jour: string | null) => void;
    statsParJour: Record<string, { annulees: number; redistribuees: number; total: number }>;
}

export function OngletsSemaine({ weekDays, jourActif, onJourChange, statsParJour }: OngletsSemaineProps) {
    return (
        <div className="flex gap-2 w-full">
            {/* Onglet Semaine */}
            <button
                onClick={() => onJourChange(null)}
                className="flex flex-col items-center py-3 px-4 rounded-xl border font-semibold transition-all"
                style={{
                    background:  jourActif === null ? VERT : GRIS_BORDER,
                    borderColor: jourActif === null ? VERT : GRIS_BORDER,
                    color:       jourActif === null ? '#fff' : '#6b7280',
                    boxShadow:   jourActif === null ? '0 2px 8px rgba(22,101,52,0.2)' : 'none',
                    minWidth: '80px',
                }}
            >
                <span className="text-sm">Semaine</span>
                <span className="mt-1 text-[10px] opacity-60">vue globale</span>
            </button>

            {/* Onglets jours */}
            {weekDays.map(day => {
                const key = format(day, 'yyyy-MM-dd');
                const actif = jourActif === key;
                const stats = statsParJour[key] ?? { annulees: 0, redistribuees: 0, total: 0 };
                const label = format(day, 'EEE dd', { locale: fr });

                return (
                    <button
                        key={key}
                        onClick={() => onJourChange(key)}
                        className="flex-1 flex flex-col items-center py-3 px-2 rounded-xl border font-semibold transition-all"
                        style={{
                            background:  actif ? VERT : stats.annulees > 0 ? '#fff' : GRIS_BORDER,
                            borderColor: actif ? VERT : stats.annulees > 0 ? ORANGE : GRIS_BORDER,
                            color:       actif ? '#fff' : '#374151',
                            boxShadow:   actif ? '0 2px 8px rgba(22,101,52,0.2)' : 'none',
                        }}
                    >
                        <span className="text-sm capitalize">{label}</span>
                        <div className="flex gap-1 mt-1">
                            {stats.annulees > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                                      style={{ background: actif ? 'rgba(255,255,255,0.2)' : '#fee2e2', color: actif ? '#fff' : '#dc2626' }}>
                  {stats.annulees} annulée{stats.annulees > 1 ? 's' : ''}
                </span>
                            )}
                            {stats.redistribuees > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                                      style={{ background: actif ? 'rgba(255,255,255,0.2)' : VERT_CLAIR, color: actif ? '#fff' : VERT }}>
                  {stats.redistribuees} ✓
                </span>
                            )}
                            {stats.annulees === 0 && stats.redistribuees === 0 && (
                                <span className="text-[10px] opacity-40">{stats.total} tournée{stats.total > 1 ? 's' : ''}</span>
                            )}
                        </div>
                    </button>
                );
            })}
        </div>
    );
}

const ORANGE = "#ea580c";