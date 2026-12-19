'use client';
import { useState, useEffect } from 'react';
import { useDrag } from 'react-dnd';
import { useClientsEnAttente, ClientEnAttente } from '@/app/lib/hooks/planning-redistribution/useClientsEnAttente';
import { ExclamationTriangleIcon, XMarkIcon, ChevronLeftIcon, ChevronRightIcon, ArrowsRightLeftIcon } from '@heroicons/react/24/outline';

const ORANGE       = "#ea580c";
const ORANGE_CLAIR = "#fff7ed";
const GRIS_BORDER  = "#e5e7eb";

interface ClientEnAttenteItemProps {
    client: ClientEnAttente;
    onRetirer: (clientId: string, tourneeId: string) => void;
}

function ClientEnAttenteItem({ client, onRetirer }: ClientEnAttenteItemProps) {
    const [{ isDragging }, drag] = useDrag(() => ({
        type: 'TOURNEE_ENTREPRISE',
        item: {
            tourneeEntreprise: {
                entreprise: client.id,
                tournee_id: client.tourneeId,
                collecteur_id: '',
                tournee_entreprise_index: 0,
                date: new Date(client.date),
                commentaire_gestionnaire: '',
                commentaire_collecteur: '',
                incident_archived: false,
                nb_seaux_effectif_5l: -1,
                nb_seaux_effectif_22l: client.seaux,
                nb_seaux_effectif_120l: -1,
                is_entreprise_ouverte: true,
                statut_tournee_entreprise: null,
                heure_debut_tournee_entreprise: null,
                heure_fin_tournee_entreprise: null,
            }
        },
        collect: monitor => ({ isDragging: !!monitor.isDragging() }),
    }), [client]);

    return (
        <div
            ref={drag as any}
            className={`flex items-start gap-2 p-2.5 rounded-lg border-2 cursor-grab transition-all ${
                isDragging ? 'opacity-40 scale-95' : 'hover:shadow-sm hover:border-orange-300'
            }`}
            style={{ background: '#fff', borderColor: GRIS_BORDER }}
        >
            <ArrowsRightLeftIcon className="w-3.5 h-3.5 shrink-0 mt-0.5 text-orange-400" />
            <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-800 truncate">{client.nom}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{client.seaux} seaux · {client.motif}</p>
                <p className="text-[10px] text-orange-500 font-medium">{client.date}</p>
            </div>
            <button
                onClick={() => onRetirer(client.id, client.tourneeId)}
                className="shrink-0 p-0.5 rounded hover:bg-red-50 transition-colors opacity-40 hover:opacity-100"
                title="Retirer de la liste"
            >
                <XMarkIcon className="w-3.5 h-3.5 text-red-400" />
            </button>
        </div>
    );
}

interface ZoneTamponProps {
    jourActif: string | null;
}

export function ZoneTampon({ jourActif }: ZoneTamponProps) {
    const [isOpen, setIsOpen] = useState(false);
    const { clients, isLoading, retirerAttente, refresh } = useClientsEnAttente(jourActif);
    const nbClients = clients.length;
    const hasClients = nbClients > 0;

    // Refresh automatique à l'ouverture du panneau
    useEffect(() => {
        if (isOpen) refresh();
    }, [isOpen]);

    return (
        <div className="fixed top-48 right-0 z-40 flex items-stretch">

            {/* Panneau */}
            <div
                className={`flex flex-col bg-white border-l border-t border-b rounded-l-xl shadow-xl transition-all overflow-hidden ${
                    isOpen ? 'w-72' : 'w-0'
                }`}
                style={{
                    borderColor: hasClients ? ORANGE : GRIS_BORDER,
                    maxHeight: '460px',
                    borderWidth: hasClients ? '2px' : '1px',
                }}
            >
                {isOpen && (
                    <>
                        {/* Header */}
                        <div className="flex items-center justify-between px-3 py-3 border-b"
                             style={{ borderColor: hasClients ? '#fed7aa' : GRIS_BORDER, background: ORANGE_CLAIR }}>
                            <div className="flex items-center gap-2">
                                <ExclamationTriangleIcon className="w-4 h-4 shrink-0" style={{ color: ORANGE }} />
                                <div>
                                    <p className="text-xs font-bold" style={{ color: ORANGE }}>
                                        Clients sans tournée
                                    </p>
                                    <p className="text-[10px] text-orange-400">
                                        {nbClients} client{nbClients > 1 ? 's' : ''} à assigner
                                    </p>
                                </div>
                            </div>
                            <button onClick={refresh}
                                    className="text-xs text-orange-300 hover:text-orange-500 transition-colors"
                                    title="Actualiser">↻</button>
                        </div>

                        {/* Instruction drag */}
                        {hasClients && (
                            <div className="flex items-center gap-2 px-3 py-2 border-b"
                                 style={{ borderColor: '#fed7aa', background: '#fffbf5' }}>
                                <ArrowsRightLeftIcon className="w-3.5 h-3.5 shrink-0 text-orange-400" />
                                <p className="text-[10px] text-orange-500 font-medium">
                                    Glissez un client vers une tournée pour l'assigner
                                </p>
                            </div>
                        )}

                        {/* Contenu */}
                        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1.5">
                            {isLoading ? (
                                <p className="text-xs text-gray-400 text-center py-4">Chargement...</p>
                            ) : !hasClients ? (
                                <div className="flex flex-col items-center justify-center py-8 gap-2">
                                    <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center">
                                        <span className="text-lg">✓</span>
                                    </div>
                                    <p className="text-xs text-gray-400 text-center">
                                        Tous les clients sont assignés
                                        {jourActif ? ' ce jour' : ''}
                                    </p>
                                </div>
                            ) : (
                                clients.map(c => (
                                    <ClientEnAttenteItem
                                        key={`${c.id}-${c.tourneeId}`}
                                        client={c}
                                        onRetirer={retirerAttente}
                                    />
                                ))
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* Voyant + Bouton toggle */}
            <div className="relative flex flex-col items-center">

                {/* Voyant pulsant */}
                {hasClients && (
                    <div className="absolute -top-2 -right-2 z-50">
                        <span className="relative flex h-4 w-4">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                                  style={{ background: ORANGE }} />
                            <span className="relative inline-flex rounded-full h-4 w-4 items-center justify-center text-white font-bold"
                                  style={{ background: ORANGE, fontSize: '9px' }}>
                                {nbClients}
                            </span>
                        </span>
                    </div>
                )}

                {/* Bouton toggle */}
                <button
                    onClick={() => setIsOpen(v => !v)}
                    className="flex flex-col items-center justify-center gap-2 rounded-l-xl border-l border-t border-b shadow-lg transition-all hover:shadow-xl"
                    style={{
                        background: hasClients ? ORANGE : '#f3f4f6',
                        borderColor: hasClients ? ORANGE : '#d1d5db',
                        borderWidth: '2px',
                        color: hasClients ? '#fff' : '#6b7280',
                        minHeight: '120px',
                        width: '44px',
                        padding: '12px 8px',
                    }}
                >
                    {isOpen
                        ? <ChevronRightIcon className="w-4 h-4 shrink-0" />
                        : <ChevronLeftIcon className="w-4 h-4 shrink-0" />
                    }
                    <ExclamationTriangleIcon className="w-5 h-5 shrink-0" />
                    <span
                        className="font-bold shrink-0"
                        style={{
                            fontSize: '10px',
                            writingMode: 'vertical-rl',
                            textOrientation: 'mixed',
                            transform: 'rotate(180deg)',
                            letterSpacing: '0.05em',
                        }}
                    >
                        {hasClients ? `${nbClients} sans tournée` : 'Sans tournée'}
                    </span>
                </button>
            </div>
        </div>
    );
}