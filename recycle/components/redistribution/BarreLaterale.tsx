"use client";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import type { Client, OptionPerimetre } from "@/types/redistribution";



const VERT        = "#166534";
const VERT_CLAIR  = "#dcfce7";
const VERT_MOYEN  = "#16a34a";
const GRIS_BORDER = "#e5e7eb";
const ROUGE       = "#dc2626";
const ROUGE_CLAIR = "#fee2e2";

interface BarreLateraleProps {
    tourneeKey: string | null;
    collecteurNom?: string | null;
    dateAffichage?: string | null;
    perimetre: string;
    onPerimetreChange: (p: string) => void;
    optionsPerimetre: OptionPerimetre[];
    clientsSelectionnes: string[];
    onToggleClient: (id: string) => void;
    clientsDisponibles: Client[];
    lance: boolean;
    onLancer: () => void;
    isOptimizing: boolean;
    clientsRedistribues: Client[];
    totalCancelled: number;
    modeSemaine: boolean;
}

export function BarreLaterale({
                                  tourneeKey,
                                  collecteurNom,
                                  dateAffichage,
                                  perimetre,
                                  onPerimetreChange,
                                  optionsPerimetre,
                                  clientsSelectionnes,
                                  onToggleClient,
                                  clientsDisponibles,
                                  lance,
                                  onLancer,
                                  isOptimizing,
                                  clientsRedistribues,
                                  totalCancelled,
                                  modeSemaine,
                              }: BarreLateraleProps) {
    const lancerDisabled = perimetre === "clients" && clientsSelectionnes.length === 0;

    const labelTournee = collecteurNom && dateAffichage
        ? `${collecteurNom.split(" ")[0]} · ${dateAffichage}`
        : `${(tourneeKey ?? "").slice(0, 8)}…`;

    return (
        <aside
            className="w-64 bg-white border-r flex flex-col gap-4 p-4 shrink-0 overflow-y-auto"
            style={{ borderColor: GRIS_BORDER }}
        >
            {/* Tournée annulée — chip readonly lisible */}
            {!modeSemaine && (
                <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                        Tournée annulée
                    </label>
                    <div
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs border"
                        style={{ borderColor: ROUGE_CLAIR, background: "#fff5f5" }}
                    >
                        <span className="text-base shrink-0">🚫</span>
                        <div className="flex flex-col min-w-0">
                            <span className="font-semibold truncate" style={{ color: ROUGE }}>
                                {collecteurNom ?? "Tournée annulée"}
                            </span>
                            <span className="text-[10px] text-gray-400 truncate">
                                {dateAffichage ?? `${(tourneeKey ?? "").slice(0, 8)}…`}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Périmètre */}
            <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    Périmètre
                </label>
                <div className="flex flex-col gap-1">
                    {optionsPerimetre.map((opt) => {
                        const actif = perimetre === opt.key;
                        return (
                            <button
                                key={opt.key}
                                onClick={() => onPerimetreChange(opt.key)}
                                className="flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-all text-xs"
                                style={{
                                    border:     `1.5px solid ${actif ? VERT : GRIS_BORDER}`,
                                    background: actif ? VERT_CLAIR : "#fff",
                                    color:      actif ? VERT : "#6b7280",
                                    fontWeight: actif ? 600 : 400,
                                }}
                            >
                                <span>{opt.icon}</span>
                                <div className="flex flex-col">
                                    <span>{opt.label}</span>
                                    <span className="text-[10px]" style={{ color: actif ? VERT_MOYEN : "#9ca3af" }}>
                                        {opt.hint}
                                    </span>
                                </div>
                                {opt.key === "semaine" && (
                                    <span className="ml-auto text-[9px] px-1.5 py-0.5 rounded font-bold bg-amber-100 text-amber-700">
                                        Complet
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Sélection manuelle clients */}
            {perimetre === "clients" && clientsDisponibles.length > 0 && (
                <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                        Sélectionner les clients
                    </label>
                    <div className="flex flex-col gap-1">
                        {clientsDisponibles.map((c) => {
                            const sel = clientsSelectionnes.includes(c.id);
                            return (
                                <div
                                    key={c.id}
                                    onClick={() => onToggleClient(c.id)}
                                    className="flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer select-none text-xs transition-all"
                                    style={{
                                        border:     `1.5px solid ${sel ? VERT : GRIS_BORDER}`,
                                        background: sel ? VERT_CLAIR : "#fff",
                                    }}
                                >
                                    <div
                                        className="w-3.5 h-3.5 rounded-sm shrink-0 flex items-center justify-center"
                                        style={{ background: sel ? VERT : "#e5e7eb" }}
                                    >
                                        {sel && <span className="text-white text-[9px]">✓</span>}
                                    </div>
                                    <span className="flex-1 truncate" style={{ color: sel ? VERT : "#374151" }}>
                                        {c.nom}
                                    </span>
                                    <span className="text-gray-400 font-mono">{c.seaux}🪣</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Info semaine */}
            {modeSemaine && (
                <div className="rounded-lg p-3 bg-amber-50 border border-amber-200 text-xs">
                    <p className="font-bold text-amber-800 mb-1">📆 Réorganisation complète</p>
                    <p className="text-amber-700 leading-relaxed">
                        L'algorithme redistribue l'ensemble des clients de la semaine. Naviguez entre les jours pour visualiser et ajuster.
                    </p>
                </div>
            )}

            {/* Bouton lancer */}
            <Button
                onClick={onLancer}
                disabled={lancerDisabled || isOptimizing}
                className="w-full text-xs font-semibold hover:opacity-90 transition-all flex items-center justify-center gap-2"
                style={{
                    background: isOptimizing ? "#9ca3af" : (lance ? "#15803d" : VERT),
                    color: "#fff"
                }}
            >
                {isOptimizing ? (
                    <>
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Optimisation en cours...
                    </>
                ) : (
                    lance ? "↺ Recalculer" : "⚡ Lancer la redistribution"
                )}
            </Button>

            {/* Légende */}
            {lance && (
                <>
                    <Separator className="bg-gray-100" />
                    <div
                        className="rounded-lg p-2.5 border-l-4 text-xs"
                        style={{ background: "#f0fdf4", borderColor: VERT_MOYEN }}
                    >
                        <p className="font-bold uppercase tracking-wide mb-2 text-[10px]" style={{ color: VERT }}>
                            Légende
                        </p>
                        <div className="flex items-center gap-2 mb-1.5">
                            <div className="w-2 h-2 rounded-sm bg-sky-400 shrink-0" />
                            <span className="text-gray-600">Nouveau client réassigné</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-sm bg-gray-200 shrink-0" />
                            <span className="text-gray-500">Client historique</span>
                        </div>
                    </div>
                </>
            )}

            {/* Clients redistribués */}
            {lance && !modeSemaine && totalCancelled > 0 && (
                <>
                    <Separator className="bg-gray-100" />
                    <div className="flex flex-col gap-1.5">
                        <div className="flex justify-between items-center">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                Redistribués
                            </label>
                            <span
                                className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                                style={{ background: VERT_CLAIR, color: VERT }}
                            >
                                ✓ {clientsRedistribues.length}/{totalCancelled}
                            </span>
                        </div>
                        <ScrollArea className="max-h-48">
                            <div className="flex flex-col gap-1 pr-1">
                                {clientsRedistribues.map((c) => (
                                    <div
                                        key={c.id}
                                        className="flex justify-between items-center px-2 py-1.5 rounded-md text-xs"
                                        style={{ background: "#f0fdf4", border: `1px solid ${VERT_CLAIR}` }}
                                    >
                                        <span className="font-medium truncate" style={{ color: VERT }}>{c.nom}</span>
                                        <span className="font-mono ml-2 shrink-0 text-gray-400">{c.seaux}🪣</span>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </div>
                </>
            )}
        </aside>
    );
}