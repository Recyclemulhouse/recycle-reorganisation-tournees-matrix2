// Calcul des jours candidats autour d'une date annulée (jours ouvrés, hors fériés d'Alsace-Moselle).
import { getJoursFeries } from "@/lib/joursFeries";

function versDate(iso: string): Date {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12));
}

function versIso(d: Date): string {
    return d.toISOString().slice(0, 10);
}

export function estJourOuvre(iso: string): boolean {
    const d = versDate(iso);
    const jour = d.getUTCDay();
    return jour !== 0 && jour !== 6 && !getJoursFeries(d.getUTCFullYear()).includes(iso);
}

/** n-ième jour ouvré avant (n < 0) ou après (n > 0) la date */
export function jourOuvreDecale(iso: string, n: number): string {
    const d = versDate(iso);
    const pas = n > 0 ? 1 : -1;
    let restant = Math.abs(n);
    while (restant > 0) {
        d.setUTCDate(d.getUTCDate() + pas);
        if (estJourOuvre(versIso(d))) restant--;
    }
    return versIso(d);
}

/** Date du jour à Paris, au format AAAA-MM-JJ */
export function aujourdhuiParis(maintenant: Date = new Date()): string {
    return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(maintenant);
}

/**
 * Vagues de jours candidats : d'abord la veille et le lendemain ouvrés, puis J-2 et J+2.
 * Les jours déjà passés (avant `aPartirDe`) sont exclus.
 */
export function vaguesCandidates(dateAnnulee: string, aPartirDe: string): string[][] {
    const garder = (jours: string[]) => jours.filter((j) => j >= aPartirDe);
    return [
        garder([jourOuvreDecale(dateAnnulee, -1), jourOuvreDecale(dateAnnulee, 1)]),
        garder([jourOuvreDecale(dateAnnulee, -2), jourOuvreDecale(dateAnnulee, 2)]),
    ].filter((v) => v.length > 0);
}
