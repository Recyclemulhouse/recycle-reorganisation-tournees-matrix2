'use client';
import { useDrop } from 'react-dnd';
import { useEffect, useRef, useState } from 'react';
import { TourneeDef, TourneeEntreprise, Collecteur, Vehicule } from '@/app/lib/definition';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import { useClientData } from '@/app/contexte/clientDataContexte';
import { ChevronDownIcon, ChevronUpIcon, XMarkIcon, ArrowUturnLeftIcon, TruckIcon, ExclamationTriangleIcon, ClockIcon } from '@heroicons/react/24/outline';
import { ClientItem } from './ClientItem';
import { useRouter } from 'next/navigation';
import { annulerTournee, restaurerTournee } from '@/app/lib/actionsTournees';
import toast from 'react-hot-toast';
import { useRefreshData } from './GestionnaireRedistribution';
import { useDragDropTournee } from '@/app/lib/hooks/planning-redistribution/useDragDropTournee';
import { useVehiculeContext } from './VehiculeContext';
import { VEHICULE_DND_TYPE } from './BadgesVehicules';

const VERT = "#166534";

interface TourneeCardPlanningProps {
    tournee: TourneeDef;
    nbTournee: number;
    collecteurs: Collecteur[];
    date: Date;
    highlightedClient?: string | null;
}

function formatDuree(minutes: number | null | undefined): string {
    if (!minutes) return '—';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h > 0 ? `${h}h${m > 0 ? m.toString().padStart(2, '0') : ''}` : `${m}min`;
}

export function TourneeCardPlanning({ tournee, nbTournee, collecteurs, date, highlightedClient }: TourneeCardPlanningProps) {
    const router = useRouter();
    const refresh = useRefreshData();
    const { getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
    const { handleDrop } = useDragDropTournee(refresh);
    const { assignations, assigner, getCouleur, getVehicule } = useVehiculeContext();
    const [isExpanded, setIsExpanded] = useState(true);
    const [isAnnulee, setIsAnnulee] = useState(tournee.statut_tournee === 'annulée');
    const [showModalAnnulation, setShowModalAnnulation] = useState(false);
    const [motifAnnulation, setMotifAnnulation] = useState('');
    const [isAnnulating, setIsAnnulating] = useState(false);
    const dropRef = useRef<HTMLDivElement>(null);

    const clients = getTourneesEntrepriseByTourneeId(tournee.tournee_id);
    const collecteur = collecteurs.find(c =>
        clients.length > 0 ? c.collecteur_id === clients[0].collecteur_id : false
    );

    const totalSeaux = clients.reduce((acc, te) => {
        const s5   = te.nb_seaux_effectif_5l   > 0 ? te.nb_seaux_effectif_5l   : 0;
        const s22  = te.nb_seaux_effectif_22l  > 0 ? te.nb_seaux_effectif_22l  : 0;
        const s120 = te.nb_seaux_effectif_120l > 0 ? te.nb_seaux_effectif_120l : 0;
        return acc + s5 + s22 + s120;
    }, 0);

    const vehiculeId = assignations[tournee.tournee_id] ?? null;
    const vehicule = getVehicule(vehiculeId);
    const couleurVehicule = getCouleur(vehiculeId);
    const isSurcharge = totalSeaux > 90;

    // Auto-expand la tournée si elle contient le client recherché
    useEffect(() => {
        if (highlightedClient && clients.some(c => c.entreprise === highlightedClient)) {
            setIsExpanded(true);
        }
    }, [highlightedClient, clients]);

    type DragItem = { tourneeEntreprise?: TourneeEntreprise; vehicule?: Vehicule };

    const { getClientById } = useClientData();
    const [{ isOver, isOverVehicule }, drop] = useDrop<DragItem, void, { isOver: boolean; isOverVehicule: boolean }>({
        accept: ['TOURNEE_ENTREPRISE', VEHICULE_DND_TYPE],
        drop: (item) => {
            if (item.vehicule) {
                assigner(tournee.tournee_id, item.vehicule.id);
            } else if (item.tourneeEntreprise) {
                const te = item.tourneeEntreprise;
                const dbClient = getClientById(te.entreprise);
                const clientSeaux = 
                    Math.max(0, te.nb_seaux_effectif_5l ?? 0) +
                    Math.max(0, te.nb_seaux_effectif_22l ?? 0) +
                    Math.max(0, te.nb_seaux_effectif_120l ?? 0) ||
                    Math.max(0, dbClient?.nb_seaux_theorique_5l ?? 0) +
                    Math.max(0, dbClient?.nb_seaux_theorique_22l ?? 0) +
                    Math.max(0, dbClient?.nb_seaux_theorique_120l ?? 0);
                const capacity = 90;
                if (totalSeaux + clientSeaux > capacity) {
                    toast.error(`Capacité insuffisante pour ce véhicule (${capacity} seaux max)`);
                    return;
                }
                const targetCollecteurId = collecteur?.collecteur_id ?? item.tourneeEntreprise.collecteur_id;
                handleDrop(item.tourneeEntreprise, tournee.tournee_id, targetCollecteurId, date);
            }
        },
        collect: (monitor) => ({
            isOver: !!monitor.isOver(),
            isOverVehicule: monitor.isOver() && monitor.getItemType() === VEHICULE_DND_TYPE,
        }),
    });
    drop(dropRef);

    const handleAnnuler = (e: React.MouseEvent) => {
        e.stopPropagation();
        setMotifAnnulation('');
        setShowModalAnnulation(true);
    };

    const handleConfirmerAnnulation = async () => {
        setIsAnnulating(true);
        try {
            const result = await annulerTournee(tournee.tournee_id, motifAnnulation.trim());
            if (result.success) {
                setIsAnnulee(true);
                setShowModalAnnulation(false);
                toast.success('Tournée annulée — redirection vers la redistribution...');
                refresh();
                router.push(`/redistribution?tournee_id=${tournee.tournee_id}`);
            } else {
                toast.error(result.message);
            }
        } finally {
            setIsAnnulating(false);
        }
    };

    const handleRestaurer = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (tournee.redistribution_validee) return;
        const result = await restaurerTournee(tournee.tournee_id);
        if (result.success) {
            setIsAnnulee(false);
            toast.success('Tournée restaurée');
            refresh();
        } else {
            toast.error(result.message);
        }
    };

    const headerBg = isAnnulee ? '#6b7280'
        : tournee.redistribution_validee ? VERT
            : tournee.tournee_exceptionnelle ? '#9a3412'
                : VERT;

    return (<>
        <div
            ref={dropRef}
            className={`rounded-xl overflow-hidden border transition-all ${
                isOverVehicule ? 'ring-2 ring-offset-1 ring-blue-400' : isOver ? 'ring-2 ring-green-400' : 'border-gray-200'
            } ${isAnnulee ? 'opacity-70' : ''}`}
        >
            {/* Badge véhicule assigné */}
            {vehicule && (
                <div
                    className="flex items-center justify-between px-3 py-1.5 text-xs font-semibold"
                    style={{ background: `${couleurVehicule}18`, borderBottom: `1px solid ${couleurVehicule}40` }}
                >
                    <div className="flex items-center gap-1.5" style={{ color: couleurVehicule }}>
                        <TruckIcon className="w-3.5 h-3.5" />
                        <span>{vehicule.nom}</span>
                        <span className="opacity-60">· {vehicule.capacite} seaux</span>
                    </div>
                    {isSurcharge && (
                        <div className="flex items-center gap-1 text-orange-600">
                            <ExclamationTriangleIcon className="w-3.5 h-3.5" />
                            <span>Surcharge {totalSeaux}/{vehicule.capacite}</span>
                        </div>
                    )}
                    <button
                        onClick={() => assigner(tournee.tournee_id, null)}
                        className="opacity-40 hover:opacity-100 transition-opacity ml-2"
                        title="Retirer le véhicule"
                    >
                        <XMarkIcon className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* Header tournée — deux lignes */}
            <div
                className="text-white px-4 py-2.5 flex flex-col gap-1 cursor-pointer select-none"
                style={{ background: headerBg }}
                onClick={() => setIsExpanded(v => !v)}
            >
                {/* Ligne 1 : titre + boutons */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-sm truncate">
                            Tournée {nbTournee}
                            {isAnnulee ? ' — Annulée' : ''}
                            {tournee.redistribution_validee ? ' ✓' : ''}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        {isAnnulee && (
                            <button
                                onClick={handleRestaurer}
                                disabled={tournee.redistribution_validee}
                                className={`p-1 rounded-full transition-colors ${
                                    tournee.redistribution_validee ? 'opacity-40 cursor-not-allowed' : 'hover:bg-white/20'
                                }`}
                                title={tournee.redistribution_validee ? 'Redistribution validée' : 'Restaurer'}
                            >
                                <ArrowUturnLeftIcon className="w-4 h-4" />
                            </button>
                        )}
                        {!isAnnulee && (
                            <button
                                onClick={handleAnnuler}
                                className="p-1 rounded-full hover:bg-red-500/60 transition-colors"
                                title="Annuler la tournée"
                            >
                                <XMarkIcon className="w-4 h-4" />
                            </button>
                        )}
                        {isExpanded
                            ? <ChevronUpIcon className="w-4 h-4" />
                            : <ChevronDownIcon className="w-4 h-4" />
                        }
                    </div>
                </div>

                {/* Ligne 2 : durée (si dispo) + stats */}
                <div className="flex items-center gap-2">
                    {tournee.duree_estimee_minutes && (
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold"
                             style={{ background: 'rgba(255,255,255,0.22)' }}>
                            <ClockIcon className="w-3 h-3" />
                            <span>{formatDuree(tournee.duree_estimee_minutes)}</span>
                            {tournee.distance_estimee_km && (
                                <span className="opacity-80">· {tournee.distance_estimee_km} km</span>
                            )}
                        </div>
                    )}
                    <span className="text-xs opacity-70">{clients.length} clients</span>
                    {totalSeaux > 0 && (
                        <span className="text-xs opacity-70">· {totalSeaux} seaux</span>
                    )}
                </div>
            </div>

            {/* Corps */}
            {isExpanded && (
                <div
                    className={`p-3 flex flex-col gap-1.5 overflow-y-auto transition-all ${
                        isOver && !isOverVehicule ? 'bg-green-50' : 'bg-white'
                    }`}
                    style={{
                        minHeight: '60px',
                        maxHeight: '300px',
                        background: isOverVehicule ? `${couleurVehicule}08` : undefined,
                    }}
                >
                    {!vehicule && isOverVehicule && (
                        <div
                            className="border-2 border-dashed rounded-lg p-3 text-center text-xs font-semibold mb-1"
                            style={{ borderColor: couleurVehicule, color: couleurVehicule }}
                        >
                            🚐 Assigner ce véhicule
                        </div>
                    )}

                    {clients.length === 0 ? (
                        <p className="text-xs text-gray-400 text-center py-4">
                            {isOver && !isOverVehicule ? '⬇ Déposer ici' : 'Aucun client'}
                        </p>
                    ) : (
                        clients.map(te => (
                            <ClientItem
                                key={te.entreprise}
                                tourneeEntreprise={te}
                                isNew={!!te.commentaire_gestionnaire?.startsWith('[REDISTRIBUTION]')}
                                isHighlighted={highlightedClient === te.entreprise}
                            />
                        ))
                    )}

                    {isOver && !isOverVehicule && clients.length > 0 && (
                        <div className="border-2 border-dashed border-green-400 rounded-lg p-2 text-center text-xs text-green-600 font-medium">
                            ⬇ Déposer ici
                        </div>
                    )}
                </div>
            )}
        </div>

        {/* ── Modale confirmation annulation ──────────────────────────── */}
        {showModalAnnulation && (
            <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
                onClick={() => !isAnnulating && setShowModalAnnulation(false)}
            >
                <div
                    className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 border-t-4 border-red-500"
                    onClick={e => e.stopPropagation()}
                >
                    {/* Header */}
                    <h2 className="text-base font-bold text-gray-800 mb-1">
                        Annuler la tournée {nbTournee}
                    </h2>
                    <p className="text-xs text-gray-500 mb-4">
                        Cette action marquera la tournée comme <strong>annulée</strong> et redirigera vers la redistribution.
                    </p>

                    {/* Champ motif */}
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Motif <span className="font-normal text-gray-400">(optionnel)</span>
                    </label>
                    <textarea
                        value={motifAnnulation}
                        onChange={e => setMotifAnnulation(e.target.value)}
                        placeholder="Ex: Intempéries, manque de personnel..."
                        rows={3}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-300 mb-5"
                        disabled={isAnnulating}
                    />

                    {/* Boutons */}
                    <div className="flex gap-3">
                        <button
                            onClick={() => setShowModalAnnulation(false)}
                            disabled={isAnnulating}
                            className="flex-1 px-4 py-2 text-sm rounded-lg border border-gray-200 font-semibold text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
                        >
                            Retour
                        </button>
                        <button
                            onClick={handleConfirmerAnnulation}
                            disabled={isAnnulating}
                            className="flex-1 px-4 py-2 text-sm rounded-lg bg-red-600 font-bold text-white hover:bg-red-700 transition disabled:opacity-50"
                        >
                            {isAnnulating ? 'Annulation...' : "Confirmer l'annulation"}
                        </button>
                    </div>
                </div>
            </div>
        )}
    </>);
}