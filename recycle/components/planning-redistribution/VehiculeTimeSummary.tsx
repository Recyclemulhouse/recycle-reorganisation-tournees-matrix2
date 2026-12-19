'use client';

import { TourneeDef } from '@/app/lib/definition';
import { useVehiculeContext } from './VehiculeContext';
import { TruckIcon } from '@heroicons/react/24/outline';

interface VehiculeTimeSummaryProps {
    tourneesJour: TourneeDef[];
}

function formatDuree(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h > 0 ? `${h}h${m > 0 ? m.toString().padStart(2, '0') : ''}` : `${m}min`;
}

export function VehiculeTimeSummary({ tourneesJour }: VehiculeTimeSummaryProps) {
    const { assignations, getCouleur, getVehicule } = useVehiculeContext();

    // Regrouper les tournées par véhicule assigné
    const parVehicule = new Map<number | 'none', { nom: string; couleur: string; dureeTotal: number; count: number }>();

    for (const t of tourneesJour) {
        // Ignorer les tournées annulées
        if (t.statut_tournee === 'annulée') continue;

        const vehiculeId = assignations[t.tournee_id] ?? null;
        const duree = t.duree_estimee_minutes ?? 0;

        if (vehiculeId) {
            const existing = parVehicule.get(vehiculeId);
            if (existing) {
                existing.dureeTotal += duree;
                existing.count += 1;
            } else {
                const vehicule = getVehicule(vehiculeId);
                parVehicule.set(vehiculeId, {
                    nom: vehicule?.nom ?? `Véhicule ${vehiculeId}`,
                    couleur: getCouleur(vehiculeId),
                    dureeTotal: duree,
                    count: 1,
                });
            }
        } else {
            // Tournée sans véhicule assigné
            const existing = parVehicule.get('none');
            if (existing) {
                existing.dureeTotal += duree;
                existing.count += 1;
            } else {
                parVehicule.set('none', {
                    nom: 'Non assigné',
                    couleur: '#ff0000ff',
                    dureeTotal: duree,
                    count: 1,
                });
            }
        }
    }

    // Ne rien afficher s'il n'y a pas de données
    if (parVehicule.size === 0) return null;

    // Trier: véhicules assignés d'abord (par id), puis "none" à la fin
    const entries = [...parVehicule.entries()].sort((a, b) => {
        if (a[0] === 'none') return 1;
        if (b[0] === 'none') return -1;
        return (a[0] as number) - (b[0] as number);
    });

    return (
        <div className="flex flex-col gap-1 py-1.5 px-2 my-1 rounded-lg"
             style={{ background: 'rgba(0,0,0,0.02)' }}>
            {entries.map(([key, data]) => (
                <div key={String(key)} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium" style={{ color: data.couleur }}>
                        <TruckIcon className="w-3 h-3" />
                        {data.nom}
                    </span>
                    <span className="flex items-center gap-1.5 font-bold text-gray-600">
                        {data.dureeTotal > 0 ? formatDuree(data.dureeTotal) : '—'}
                        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full"
                              style={{ background: `${data.couleur}18`, color: data.couleur }}>
                            ×{data.count}
                        </span>
                    </span>
                </div>
            ))}
        </div>
    );
}
