"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface TourneeAnnuleeItem {
    id: string;
    date: string;
    dateAffichage: string;
    jourSemaine: string;
    collecteurNom: string;
    nbClients: number;
    totalSeaux: number;
    nbTourneesDispoJ1: number;
    dateJ1Affichage: string;
    dejaRedistribuee: boolean;
}

const JOURS_FR = ["Dim","Lun","Mar","Mer","Jeu","Ven","Sam"];

function getJourFr(dateStr: string): string {
    return JOURS_FR[new Date(dateStr).getDay()];
}

function getInitiales(nom: string): string {
    return nom.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

function formatRelativeDate(dateStr: string): string {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((today.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return "";
    if (diff === 0) return "Aujourd'hui";
    if (diff === 1) return "Hier";
    if (diff < 7) return `Il y a ${diff} jours`;
    return "";
}

const PALETTE = [
    { bg: "#dcfce7", text: "#166534", accent: "#16a34a" },
    { bg: "#dbeafe", text: "#1e40af", accent: "#2563eb" },
    { bg: "#fce7f3", text: "#9d174d", accent: "#db2777" },
    { bg: "#fef3c7", text: "#92400e", accent: "#d97706" },
    { bg: "#ede9fe", text: "#5b21b6", accent: "#7c3aed" },
];

const VERT = "#166534";

export function EcranSelectionTournee() {
    const [tournees, setTournees] = useState<TourneeAnnuleeItem[]>([]);
    const [loading, setLoading]   = useState(true);
    const [hovered, setHovered]   = useState<string | null>(null);
    const [masquerRedistribuees, setMasquerRedistribuees] = useState(true);

    useEffect(() => {
        fetch("/api/redistribution/tournees-annulees?jours=14")
            .then((r) => r.json())
            .then((data) => { if (data.success) setTournees(data.tournees ?? []); })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const tourneesFiltrees = masquerRedistribuees
        ? tournees.filter((t) => !t.dejaRedistribuee)
        : tournees;

    const collecteurPalette = new Map<string, typeof PALETTE[0]>();
    tourneesFiltrees.forEach((t) => {
        if (!collecteurPalette.has(t.collecteurNom)) {
            collecteurPalette.set(t.collecteurNom, PALETTE[collecteurPalette.size % PALETTE.length]);
        }
    });

    return (
        <div
            className="min-h-screen flex flex-col items-center justify-center px-4 py-12"
            style={{ background: "linear-gradient(145deg, #f0fdf4 0%, #f9fafb 55%, #f0f9ff 100%)" }}
        >
            {/* Header */}
            <div className="mb-4 text-center">
                <div
                    className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4 shadow-sm"
                    style={{ background: VERT }}
                >
                    <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                </div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Redistribution</h1>
                <p className="text-sm text-gray-500 mt-1">
                    {loading
                        ? "Chargement..."
                        : tourneesFiltrees.length === 0
                            ? "Aucune tournée annulée en attente"
                            : `${tourneesFiltrees.length} tournée${tourneesFiltrees.length > 1 ? "s" : ""} — 14 derniers jours`}
                </p>
            </div>

            {/* Toggle filtre */}
            <div className="mb-4 flex justify-end w-full max-w-3xl">
                <button
                    onClick={() => setMasquerRedistribuees(prev => !prev)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors"
                    style={{
                        background: masquerRedistribuees ? '#f0fdf4' : '#f9fafb',
                        borderColor: masquerRedistribuees ? '#16a34a' : '#e5e7eb',
                        color: masquerRedistribuees ? '#166534' : '#6b7280',
                    }}
                >
                    {masquerRedistribuees ? '✓ Masquer redistribuées' : '○ Afficher toutes'}
                </button>
            </div>

            {/* Grille */}
            <div className="w-full max-w-3xl grid grid-cols-1 sm:grid-cols-2 gap-3">
                {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-40 rounded-2xl bg-white border border-gray-100 animate-pulse shadow-sm" />
                    ))
                ) : tourneesFiltrees.length === 0 ? (
                    <div className="col-span-2 rounded-2xl bg-white border border-gray-100 p-10 text-center shadow-sm">
                        <div className="text-4xl mb-3">✓</div>
                        <p className="text-sm font-semibold text-gray-700">Tout est en ordre</p>
                        <p className="text-xs text-gray-400 mt-1">
                            {masquerRedistribuees && tournees.length > 0
                                ? `${tournees.length} tournée${tournees.length > 1 ? "s" : ""} déjà redistribuée${tournees.length > 1 ? "s" : ""}`
                                : "Aucune tournée annulée à redistribuer"}
                        </p>
                        {masquerRedistribuees && tournees.length > 0 && (
                            <button
                                onClick={() => setMasquerRedistribuees(false)}
                                className="mt-3 text-xs font-semibold underline"
                                style={{ color: VERT }}
                            >
                                Afficher quand même
                            </button>
                        )}
                    </div>
                ) : (
                    tourneesFiltrees.map((t) => {
                        const palette   = collecteurPalette.get(t.collecteurNom) ?? PALETTE[0];
                        const isHovered = hovered === t.id;
                        const relative  = formatRelativeDate(t.date);

                        return (
                            <Link
                                key={t.id}
                                href={`/redistribution?tournee_id=${t.id}`}
                                onMouseEnter={() => setHovered(t.id)}
                                onMouseLeave={() => setHovered(null)}
                                className="block rounded-2xl bg-white border transition-all duration-150 overflow-hidden"
                                style={{
                                    borderColor: isHovered ? palette.accent : "#f3f4f6",
                                    boxShadow: isHovered
                                        ? `0 6px 24px ${palette.accent}22`
                                        : "0 1px 4px rgba(0,0,0,0.06)",
                                    transform: isHovered ? "translateY(-2px)" : "none",
                                }}
                            >
                                {/* Bande colorée top */}
                                <div
                                    className="h-1 w-full"
                                    style={{ background: t.dejaRedistribuee ? "#d1fae5" : palette.accent, opacity: isHovered ? 1 : 0.6 }}
                                />

                                {/* Bloc date */}
                                <div
                                    className="flex items-center gap-3 px-4 pt-4 pb-3"
                                    style={{ borderBottom: "1px solid #f3f4f6" }}
                                >
                                    <div
                                        className="flex flex-col items-center justify-center w-14 h-14 rounded-xl shrink-0"
                                        style={{ background: isHovered ? palette.bg : "#f9fafb" }}
                                    >
                                        <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: palette.accent }}>
                                            {getJourFr(t.date)}
                                        </span>
                                        <span className="text-2xl font-black leading-none" style={{ color: isHovered ? palette.text : "#111827" }}>
                                            {t.dateAffichage.slice(0, 2)}
                                        </span>
                                        <span className="text-[10px] font-semibold" style={{ color: isHovered ? palette.text : "#9ca3af" }}>
                                            {t.dateAffichage.slice(3, 10)}
                                        </span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5 mb-0.5">
                                            <div
                                                className="w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-black shrink-0"
                                                style={{ background: palette.bg, color: palette.text }}
                                            >
                                                {getInitiales(t.collecteurNom)}
                                            </div>
                                            <span className="font-semibold text-sm text-gray-800 truncate">{t.collecteurNom}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            {relative && (
                                                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold"
                                                      style={{ background: palette.bg, color: palette.text }}>
                                                    {relative}
                                                </span>
                                            )}
                                            {t.dejaRedistribuee && (
                                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                                                      style={{ background: "#d1fae5", color: "#065f46" }}>
                                                    ✓ Redistribuée
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <svg className="w-4 h-4 shrink-0 transition-all duration-150"
                                         style={{ color: isHovered ? palette.accent : "#d1d5db", transform: isHovered ? "translateX(2px)" : "none" }}
                                         fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                </div>

                                {/* Métriques */}
                                <div className="flex items-center justify-between px-4 py-3">
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
                                        <span className="text-xs text-gray-600">
                                            <span className="font-bold text-gray-800">{t.nbClients}</span> client{t.nbClients > 1 ? "s" : ""}
                                        </span>
                                    </div>
                                    <div className="w-px h-3 bg-gray-200" />
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-xs">🪣</span>
                                        <span className="text-xs text-gray-600">
                                            <span className="font-bold text-gray-800">{t.totalSeaux}</span> seaux
                                        </span>
                                    </div>
                                    <div className="w-px h-3 bg-gray-200" />
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-1.5 h-1.5 rounded-full"
                                             style={{ background: t.nbTourneesDispoJ1 > 0 ? "#16a34a" : "#dc2626" }} />
                                        <span className="text-xs" style={{ color: t.nbTourneesDispoJ1 > 0 ? "#16a34a" : "#dc2626" }}>
                                            {t.nbTourneesDispoJ1 > 0
                                                ? `${t.nbTourneesDispoJ1} dispo J+1`
                                                : "Aucune J+1"}
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        );
                    })
                )}
            </div>

            {/* Retour planning */}
            <div className="mt-8">
                <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ background: VERT }}
                >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    Retour au planning
                </Link>
            </div>
        </div>
    );
}