"use client";

import { useEffect, useState } from "react";
import type { Client } from "@/types/redistribution";

const VERT         = "#166534";
const VERT_CLAIR   = "#dcfce7";
const ORANGE       = "#ea580c";
const ORANGE_CLAIR = "#fff7ed";
const BLEU         = "#2563eb";
const BLEU_CLAIR   = "#eff6ff";
const GRIS_BORDER  = "#e5e7eb";

interface Collecteur {
    id: string;
    nom: string;
}

interface ModaleTourneeExceptionnelleProps {
    clients: Client[];
    date: string;
    onConfirmer: (collecteurId: string) => Promise<void>;
    onIgnorer: () => void;
    onMettreEnAttente?: (clients: Client[], motif: string) => Promise<void>;
    isLoading?: boolean;
}

type Action = 'creer' | 'attente' | null;

export function ModaleTourneeExceptionnelle({
                                                clients,
                                                date,
                                                onConfirmer,
                                                onIgnorer,
                                                onMettreEnAttente,
                                                isLoading = false,
                                            }: ModaleTourneeExceptionnelleProps) {
    const [collecteurs, setCollecteurs]               = useState<Collecteur[]>([]);
    const [collecteurChoisi, setCollecteurChoisi]     = useState<string>("");
    const [loadingCollecteurs, setLoadingCollecteurs] = useState(true);
    const [actionChoisie, setActionChoisie]           = useState<Action>(null);
    const [motifAttente, setMotifAttente]             = useState("Capacité insuffisante");

    useEffect(() => {
        fetch("/api/redistribution/collecteurs")
            .then((r) => r.json())
            .then((data) => {
                setCollecteurs((data.collecteurs ?? []) as Collecteur[]);
                setCollecteurChoisi("");
            })
            .catch(() => {})
            .finally(() => setLoadingCollecteurs(false));
    }, []);

    const totalSeaux = clients.reduce((s, c) => s + c.seaux, 0);

    const handleConfirmer = async () => {
        if (actionChoisie === 'creer') {
            await onConfirmer(collecteurChoisi);
        } else if (actionChoisie === 'attente' && onMettreEnAttente) {
            await onMettreEnAttente(clients, motifAttente);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
            <div
                className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md mx-4 border-t-4"
                style={{ borderTopColor: ORANGE }}
            >
                {/* Header */}
                <div className="flex items-start gap-3 mb-4">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-lg"
                         style={{ background: ORANGE_CLAIR }}>
                        ⚠️
                    </div>
                    <div>
                        <h2 className="text-base font-bold text-gray-800">
                            {clients.length} client{clients.length > 1 ? "s" : ""} non assigné{clients.length > 1 ? "s" : ""}
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Les tournées disponibles n'ont pas pu absorber tous les clients. Que souhaitez-vous faire ?
                        </p>
                    </div>
                </div>

                {/* Résumé clients */}
                <div className="rounded-xl p-3 mb-4 border"
                     style={{ background: ORANGE_CLAIR, borderColor: "#fed7aa" }}>
                    <div className="flex justify-between text-xs mb-2">
                        <span className="font-semibold" style={{ color: ORANGE }}>Clients à placer</span>
                        <span className="font-semibold" style={{ color: ORANGE }}>{totalSeaux} seaux</span>
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                        {clients.map((c) => (
                            <div key={c.id} className="flex justify-between text-xs text-gray-600">
                                <span className="truncate flex-1">{c.nom}</span>
                                <span className="font-mono shrink-0 ml-2">{c.seaux}🪣</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Choix action */}
                <div className="flex flex-col gap-2 mb-4">
                    {/* Option 1 — Créer tournée exceptionnelle */}
                    <button
                        onClick={() => setActionChoisie('creer')}
                        className="flex items-start gap-3 p-3 rounded-xl border-2 text-left transition-all"
                        style={{
                            borderColor: actionChoisie === 'creer' ? ORANGE : GRIS_BORDER,
                            background: actionChoisie === 'creer' ? ORANGE_CLAIR : '#fff',
                        }}
                    >
                        <span className="text-lg shrink-0">🚐</span>
                        <div>
                            <p className="text-sm font-bold text-gray-800">Créer une tournée exceptionnelle</p>
                            <p className="text-xs text-gray-500">Ajoute une tournée supplémentaire pour ce jour</p>
                        </div>
                    </button>

                    {/* Option 2 — Mettre en attente */}
                    {onMettreEnAttente && (
                        <button
                            onClick={() => setActionChoisie('attente')}
                            className="flex items-start gap-3 p-3 rounded-xl border-2 text-left transition-all"
                            style={{
                                borderColor: actionChoisie === 'attente' ? BLEU : GRIS_BORDER,
                                background: actionChoisie === 'attente' ? BLEU_CLAIR : '#fff',
                            }}
                        >
                            <span className="text-lg shrink-0">⏳</span>
                            <div>
                                <p className="text-sm font-bold text-gray-800">Mettre en attente</p>
                                <p className="text-xs text-gray-500">Le gestionnaire traitera ces clients manuellement</p>
                            </div>
                        </button>
                    )}
                </div>

                {/* Sous-formulaire selon choix */}
                {actionChoisie === 'creer' && (
                    <div className="mb-4">
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-semibold text-gray-700">Collecteur</label>
                            <span className="text-[10px] text-gray-400 italic">optionnel</span>
                        </div>
                        {loadingCollecteurs ? (
                            <div className="text-xs text-gray-400 italic">Chargement...</div>
                        ) : (
                            <select
                                value={collecteurChoisi}
                                onChange={(e) => setCollecteurChoisi(e.target.value)}
                                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                                style={{ borderColor: GRIS_BORDER }}
                            >
                                <option value="">— Sans collecteur —</option>
                                {collecteurs.map((c) => (
                                    <option key={c.id} value={c.id}>{c.nom}</option>
                                ))}
                            </select>
                        )}
                        <div className="rounded-lg px-3 py-2 text-xs mt-3 flex items-center gap-2"
                             style={{ background: VERT_CLAIR, color: VERT }}>
                            <span>📅</span>
                            <span>Tournée créée pour le <strong>{date}</strong></span>
                        </div>
                    </div>
                )}

                {actionChoisie === 'attente' && (
                    <div className="mb-4">
                        <label className="text-xs font-semibold text-gray-700 block mb-1.5">
                            Motif
                        </label>
                        <select
                            value={motifAttente}
                            onChange={(e) => setMotifAttente(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                            style={{ borderColor: GRIS_BORDER }}
                        >
                            <option value="Capacité insuffisante">Capacité insuffisante</option>
                            <option value="Véhicule indisponible">Véhicule indisponible</option>
                            <option value="Collecteur indisponible">Collecteur indisponible</option>
                            <option value="À traiter manuellement">À traiter manuellement</option>
                        </select>
                    </div>
                )}

                {/* Actions */}
                <div className="flex gap-3">
                    <button
                        onClick={onIgnorer}
                        disabled={isLoading}
                        className="px-4 py-2 text-sm rounded-lg border font-semibold transition hover:bg-gray-50 disabled:opacity-50"
                        style={{ borderColor: GRIS_BORDER, color: "#374151" }}
                    >
                        Ignorer
                    </button>
                    <button
                        onClick={handleConfirmer}
                        disabled={isLoading || !actionChoisie}
                        className="flex-1 px-4 py-2 text-sm rounded-lg font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                        style={{
                            background: actionChoisie === 'attente' ? BLEU : ORANGE,
                        }}
                    >
                        {isLoading
                            ? 'En cours...'
                            : actionChoisie === 'attente'
                                ? 'Mettre en attente'
                                : actionChoisie === 'creer'
                                    ? 'Créer la tournée'
                                    : 'Choisir une action'
                        }
                    </button>
                </div>
            </div>
        </div>
    );
}