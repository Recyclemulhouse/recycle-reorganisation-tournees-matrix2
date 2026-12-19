'use client';
import { useDrag } from 'react-dnd';
import { Vehicule } from '@/app/lib/definition';
import { VEHICULE_COULEURS } from '@/app/lib/hooks/planning-redistribution/useVehicules';
import { TruckIcon } from '@heroicons/react/24/outline';

export const VEHICULE_DND_TYPE = 'VEHICULE';

interface BadgeVehiculeProps {
    vehicule: Vehicule;
}

function BadgeVehicule({ vehicule }: BadgeVehiculeProps) {
    const couleur = VEHICULE_COULEURS[vehicule.id] ?? '#6b7280';

    const [{ isDragging }, drag] = useDrag(() => ({
        type: VEHICULE_DND_TYPE,
        item: { vehicule },
        collect: (monitor) => ({ isDragging: !!monitor.isDragging() }),
    }), [vehicule]);

    return (
        <div
            ref={drag as any}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 cursor-grab select-none transition-all ${
                isDragging ? 'opacity-40 scale-95' : 'hover:scale-105 hover:shadow-md'
            }`}
            style={{ borderColor: couleur, background: `${couleur}15` }}
            title={`${vehicule.nom} — capacité ${vehicule.capacite} seaux`}
        >
            <TruckIcon className="w-4 h-4 shrink-0" style={{ color: couleur }} />
            <div>
                <p className="text-xs font-bold" style={{ color: couleur }}>{vehicule.nom}</p>
                <p className="text-[10px] text-gray-400">{vehicule.capacite} seaux</p>
            </div>
        </div>
    );
}

interface BadgesVehiculesProps {
    vehicules: Vehicule[];
}

export function BadgesVehicules({ vehicules }: BadgesVehiculesProps) {
    if (vehicules.length === 0) return null;

    return (
        <div className="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-200 shadow-sm">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide shrink-0">
                Véhicules
            </p>
            <div className="flex gap-2 flex-wrap">
                {vehicules.map(v => (
                    <BadgeVehicule key={v.id} vehicule={v} />
                ))}
            </div>
        </div>
    );
}