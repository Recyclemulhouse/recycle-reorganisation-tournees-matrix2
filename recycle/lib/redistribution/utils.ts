
export interface DispoArret {
    entrepriseId: string;
    matinDebut: number | null;
    matinFin: number | null;
    apresmidiDebut: number | null;
    apresmidiFin: number | null;
}

export function timeToSecondes(t: string | null): number | null {
    if (!t) return null;
    const [h, m, s] = t.split(":").map(Number);
    return h * 3600 + m * 60 + (s ?? 0);
}

export function getCreneauPourArrivee(
    dispo: DispoArret,
    heureArriveeSecondes: number
): { ouvertureDebut: number; ouvertureFin: number } | null {
    const midi = 12 * 3600;

    if (heureArriveeSecondes < midi) {
        if (dispo.matinDebut !== null && dispo.matinFin !== null) {
            return { ouvertureDebut: dispo.matinDebut, ouvertureFin: dispo.matinFin };
        }
    } else {
        if (dispo.apresmidiDebut !== null && dispo.apresmidiFin !== null) {
            return { ouvertureDebut: dispo.apresmidiDebut, ouvertureFin: dispo.apresmidiFin };
        }
    }

    if (dispo.matinDebut !== null && dispo.matinFin !== null) {
        return { ouvertureDebut: dispo.matinDebut, ouvertureFin: dispo.matinFin };
    }
    if (dispo.apresmidiDebut !== null && dispo.apresmidiFin !== null) {
        return { ouvertureDebut: dispo.apresmidiDebut, ouvertureFin: dispo.apresmidiFin };
    }

    return null;
}