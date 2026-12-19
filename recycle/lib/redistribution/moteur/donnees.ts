// Lecture en base des données nécessaires au moteur.
import type postgres from "postgres";
import type { ClientMoteur, Fenetre, TourneeMoteur } from "./types";

type Sql = postgres.Sql;

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export const STATUT_ANNULEE = "annulée";

function heureEnSecondes(h: string | null): number | null {
    if (!h) return null;
    const [hh, mm, ss] = h.split(":").map(Number);
    return hh * 3600 + mm * 60 + (ss || 0);
}

function nomDuJour(iso: string): string {
    const [y, m, d] = iso.split("-").map(Number);
    return JOURS[new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay()];
}

export interface TourneeAnnulee {
    id: string;
    date: string;
    statut: string | null;
    clientIds: string[];
    collecteurId: string | null;
}

export async function chargerTourneesAnnulees(sql: Sql, ids: string[]): Promise<TourneeAnnulee[]> {
    const lignes = await sql<{ tournee_id: string; date: string; statut_tournee: string | null; entreprise: string | null; collecteur_id: string | null }[]>`
        SELECT t.tournee_id, TO_CHAR(t.date, 'YYYY-MM-DD') AS date, t.statut_tournee, te.entreprise, te.collecteur_id
        FROM tournee t
        LEFT JOIN tourneeentreprise te ON te.tournee_id = t.tournee_id
        WHERE t.tournee_id = ANY(${ids}::uuid[])
        ORDER BY t.tournee_id, te.tournee_entreprise_index
    `;
    const parId = new Map<string, TourneeAnnulee>();
    for (const l of lignes) {
        const t = parId.get(l.tournee_id) ?? { id: l.tournee_id, date: l.date, statut: l.statut_tournee, clientIds: [], collecteurId: null };
        if (l.entreprise) t.clientIds.push(l.entreprise);
        t.collecteurId ??= l.collecteur_id;
        parId.set(l.tournee_id, t);
    }
    return Array.from(parId.values());
}

/** Tournées actives (non annulées) des dates données, avec leurs clients dans l'ordre de passage */
export async function chargerTournees(sql: Sql, dates: string[], exclure: string[] = []): Promise<TourneeMoteur[]> {
    if (dates.length === 0) return [];
    const lignes = await sql<{
        tournee_id: string; date: string; tournee_index: number | null;
        collecteur_id: string | null; collecteur_nom: string | null; entreprise: string;
    }[]>`
        SELECT t.tournee_id, TO_CHAR(t.date, 'YYYY-MM-DD') AS date, t.tournee_index,
               te.collecteur_id, u.name AS collecteur_nom, te.entreprise
        FROM tournee t
        JOIN tourneeentreprise te ON te.tournee_id = t.tournee_id
        LEFT JOIN users u ON u.collecteur_id = te.collecteur_id
        WHERE t.date = ANY(${dates}::date[])
          AND t.statut_tournee IS DISTINCT FROM ${STATUT_ANNULEE}
          AND t.statut_tournee IS DISTINCT FROM 'annulee'
          AND NOT (t.tournee_id = ANY(${exclure}::uuid[]))
        ORDER BY t.date, t.tournee_index, t.tournee_id, te.tournee_entreprise_index
    `;
    const parId = new Map<string, TourneeMoteur>();
    for (const l of lignes) {
        const t = parId.get(l.tournee_id) ?? {
            id: l.tournee_id, date: l.date, index: l.tournee_index ?? 1,
            collecteurId: l.collecteur_id ?? "", collecteurNom: l.collecteur_nom ?? "Sans collecteur", clientIds: [],
        };
        if (!t.collecteurId && l.collecteur_id) { t.collecteurId = l.collecteur_id; t.collecteurNom = l.collecteur_nom ?? t.collecteurNom; }
        if (!t.clientIds.includes(l.entreprise)) t.clientIds.push(l.entreprise);
        parId.set(l.tournee_id, t);
    }
    return Array.from(parId.values());
}

/**
 * Autres passages des clients autour d'une date (± `rayon` jours), hors tournées annulées et hors `exclure`.
 * Sert à replacer un client multi-passages le plus loin possible de son autre passage.
 */
export async function chargerAutresPassages(
    sql: Sql, clientIds: string[], date: string, exclure: string[], rayon = 6,
): Promise<Record<string, string[]>> {
    if (clientIds.length === 0) return {};
    const lignes = await sql<{ entreprise: string; date: string }[]>`
        SELECT DISTINCT te.entreprise, TO_CHAR(t.date, 'YYYY-MM-DD') AS date
        FROM tourneeentreprise te
        JOIN tournee t ON t.tournee_id = te.tournee_id
        WHERE te.entreprise = ANY(${clientIds}::uuid[])
          AND t.date BETWEEN ${date}::date - ${rayon}::int AND ${date}::date + ${rayon}::int
          AND t.statut_tournee IS DISTINCT FROM ${STATUT_ANNULEE}
          AND t.statut_tournee IS DISTINCT FROM 'annulee'
          AND NOT (t.tournee_id = ANY(${exclure}::uuid[]))
    `;
    const res: Record<string, string[]> = {};
    for (const l of lignes) (res[l.entreprise] ??= []).push(l.date);
    return res;
}

/**
 * Poids de chaque type de bac dans la capacité du véhicule (90 « seaux »).
 * Par défaut 1 bac = 1 seau, quelle que soit sa taille. Réglable par la variable
 * REDISTRIBUTION_POIDS_SEAUX, par exemple "5L:0.25,22L:1,120L:5".
 */
export function poidsSeaux(valeur = process.env.REDISTRIBUTION_POIDS_SEAUX): { l5: number; l22: number; l120: number } {
    const poids = { l5: 1, l22: 1, l120: 1 };
    for (const morceau of (valeur ?? "").split(",")) {
        const m = morceau.trim().match(/^(5|22|120)\s*L\s*:\s*([0-9]+(?:[.,][0-9]+)?)$/i);
        if (!m) continue;
        const n = Number(m[2].replace(",", "."));
        if (Number.isFinite(n) && n >= 0) poids[`l${m[1]}` as "l5" | "l22" | "l120"] = n;
    }
    return poids;
}

/** Clients avec coordonnées, seaux et créneaux d'ouverture pour chacune des dates */
export async function chargerClients(sql: Sql, ids: string[], dates: string[]): Promise<Record<string, ClientMoteur>> {
    if (ids.length === 0) return {};
    const lignes = await sql<{
        entreprise: string; raison_sociale: string | null; adresse_lat: number; adresse_lng: number;
        s5: number | null; s22: number | null; s120: number | null;
    }[]>`
        SELECT entreprise, raison_sociale, adresse_lat, adresse_lng,
               nb_seaux_theorique_5l AS s5, nb_seaux_theorique_22l AS s22, nb_seaux_theorique_120l AS s120
        FROM entreprise
        WHERE entreprise = ANY(${ids}::uuid[])
          AND archived = FALSE
          AND adresse_lat IS NOT NULL AND adresse_lng IS NOT NULL
          AND adresse_lat <> 0 AND adresse_lng <> 0
    `;
    const nomsJours = Array.from(new Set(dates.map(nomDuJour)));
    const dispos = await sql<{
        entreprise: string; jour: string; matin_debut: string | null; matin_fin: string | null;
        apresmidi_debut: string | null; apresmidi_fin: string | null;
    }[]>`
        SELECT entreprise, jour, matin_debut::text, matin_fin::text, apresmidi_debut::text, apresmidi_fin::text
        FROM disponibilites
        WHERE entreprise = ANY(${ids}::uuid[]) AND current = TRUE AND jour = ANY(${nomsJours})
    `;
    const creneauxParClientEtJour = new Map<string, Fenetre[]>();
    for (const d of dispos) {
        const fenetres: Fenetre[] = [];
        const md = heureEnSecondes(d.matin_debut), mf = heureEnSecondes(d.matin_fin);
        const ad = heureEnSecondes(d.apresmidi_debut), af = heureEnSecondes(d.apresmidi_fin);
        if (md !== null && mf !== null) fenetres.push([md, mf]);
        if (ad !== null && af !== null) fenetres.push([ad, af]);
        creneauxParClientEtJour.set(`${d.entreprise}|${d.jour}`, fenetres);
    }
    const clients: Record<string, ClientMoteur> = {};
    const poids = poidsSeaux();
    for (const l of lignes) {
        const creneauxParDate: Record<string, Fenetre[]> = {};
        for (const date of dates) {
            const f = creneauxParClientEtJour.get(`${l.entreprise}|${nomDuJour(date)}`);
            if (f !== undefined) creneauxParDate[date] = f;
        }
        clients[l.entreprise] = {
            id: l.entreprise,
            nom: l.raison_sociale ?? "Client",
            seaux: Math.ceil(
                poids.l5 * Math.max(0, l.s5 ?? 0) + poids.l22 * Math.max(0, l.s22 ?? 0) + poids.l120 * Math.max(0, l.s120 ?? 0),
            ),
            lat: Number(l.adresse_lat),
            lng: Number(l.adresse_lng),
            creneauxParDate,
        };
    }
    return clients;
}

export async function nomCollecteur(sql: Sql, collecteurId: string): Promise<string> {
    const [u] = await sql<{ name: string }[]>`SELECT name FROM users WHERE collecteur_id = ${collecteurId}::uuid`;
    return u?.name ?? "Collecteur";
}
