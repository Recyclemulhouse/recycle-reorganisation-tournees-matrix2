import type { OptionPerimetre } from "@/types/redistribution";

export const OPTIONS_PERIMETRE: OptionPerimetre[] = [
    { key: "clients", label: "Clients ciblés",   icon: "👤", hint: "Certains clients seulement",
        description: "Cochez les clients à redistribuer. VROOM n'optimise que pour eux — utile pour prioriser les plus urgents." },
    { key: "tournee", label: "Cette tournée",    icon: "🔄", hint: "Tous les clients de la tournée",
        description: "Redistribue tous les clients de la tournée annulée sur les tournées disponibles J+1 ou J+2." },
    { key: "journee", label: "Toute la journée", icon: "📅", hint: "Toutes les tournées annulées du jour",
        description: "Redistribue les clients de toutes les tournées annulées aujourd'hui en une seule optimisation." },
    { key: "semaine", label: "Toute la semaine", icon: "📆", hint: "Réorganisation complète",
        description: "Réorganise l'ensemble de la semaine. À utiliser en cas d'absence prolongée d'un collecteur." },
];