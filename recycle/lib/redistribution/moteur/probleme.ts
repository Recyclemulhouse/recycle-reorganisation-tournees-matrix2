// Traduction entre les données Recycle et le format VROOM.
import type {
    ClientMoteur, Fenetre, ModeProposition, ParametresMoteur, TourneeMoteur,
    VroomJob, VroomProbleme, VroomVehicle,
} from "./types";

export const SECONDES_PAR_JOUR = 86400;
const PRIORITE_CLIENT_PREVU = 100;
const PRIORITE_CLIENT_A_REPLACER = 10;
const COMPETENCE_JOUR = 1000; // compétence « jour k » = 1000 + k

/** Temps estimé d'une tournée, pour partager la journée entre les tournées d'un collecteur */
function poidsTournee(nbArrets: number, p: ParametresMoteur): number {
    const trajetDepot = 30 * 60;
    const trajetEntreArrets = 5 * 60;
    return trajetDepot + nbArrets * (p.tempsArret + trajetEntreArrets);
}

/**
 * Un collecteur enchaîne ses tournées dans la journée, avec un passage au dépôt entre chacune.
 * VROOM traite chaque tournée comme un véhicule : on découpe donc la journée de travail
 * en plages successives, proportionnelles à la charge actuelle de chaque tournée.
 */
export function plagesDeTravail(
    tournees: TourneeMoteur[], p: ParametresMoteur, dureesMesurees?: Record<string, number>,
): Record<string, Fenetre> {
    const plages: Record<string, Fenetre> = {};
    const parCollecteurEtJour = new Map<string, TourneeMoteur[]>();
    for (const t of tournees) {
        const cle = `${t.date}|${t.collecteurId}`;
        parCollecteurEtJour.set(cle, [...(parCollecteurEtJour.get(cle) ?? []), t]);
    }
    const duree = p.finJournee - p.debutJournee;
    for (const groupe of Array.from(parCollecteurEtJour.values())) {
        groupe.sort((a, b) => a.index - b.index);
        // Durée actuelle de chaque tournée (mesurée par VROOM si possible, sinon estimée),
        // puis le temps libre de la journée partagé à parts égales entre les tournées.
        const besoins = groupe.map((t) => dureesMesurees?.[t.id] ?? poidsTournee(t.clientIds.length, p));
        // Entre deux tournées, le collecteur passe tempsDepot au dépôt (les trajets aller et retour
        // sont déjà dans chaque tournée : VROOM part du dépôt et y revient).
        const pauses = (groupe.length - 1) * (p.tempsDepot ?? 0);
        const utile = Math.max(0, duree - pauses);
        const total = besoins.reduce((s, x) => s + x, 0);
        const libre = Math.max(0, utile - total);
        const echelle = total > utile ? utile / total : 1;
        let debut = p.debutJournee;
        groupe.forEach((t, i) => {
            const longueur = besoins[i] * echelle + libre / groupe.length;
            const fin = i === groupe.length - 1 ? p.finJournee : Math.round(debut + longueur);
            plages[t.id] = [debut, fin];
            debut = fin + (p.tempsDepot ?? 0);
        });
    }
    return plages;
}

/** Créneaux d'un client un jour donné ; null = fermé ce jour-là */
export function creneauxDuJour(client: ClientMoteur, date: string, p: ParametresMoteur): Fenetre[] | null {
    const connus = client.creneauxParDate[date];
    if (connus === undefined) return [[p.debutJournee, p.finJournee]];
    if (connus.length === 0) return null;
    // Arrivée au plus tard 10 min (margeFermeture) avant chaque fermeture, pour absorber les décalages
    const marge = p.margeFermeture ?? 0;
    const fenetres = fusionnerFenetres(connus)
        .map(([a, b]) => [a, b - marge] as Fenetre)
        .filter(([a, b]) => b >= a);
    return fenetres.length > 0 ? fenetres : null;
}

/** Trie et fusionne les créneaux qui se chevauchent ou se touchent (VROOM les exige disjoints) */
export function fusionnerFenetres(fenetres: Fenetre[]): Fenetre[] {
    const triees = fenetres.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
    const resultat: Fenetre[] = [];
    for (const [a, b] of triees) {
        const dernier = resultat[resultat.length - 1];
        if (dernier && a <= dernier[1]) dernier[1] = Math.max(dernier[1], b);
        else resultat.push([a, b]);
    }
    return resultat;
}

export function decalerAuJour(fenetres: Fenetre[], indexJour: number): Fenetre[] {
    const decalage = indexJour * SECONDES_PAR_JOUR;
    return fenetres.map(([a, b]) => [a + decalage, b + decalage] as Fenetre);
}

export interface CorrespondanceJob {
    clientId: string;
    isNew: boolean;
    /** Tournée où le client est prévu aujourd'hui (null pour un client à replacer) */
    tourneeActuelle: string | null;
}

export interface ProblemeConstruit {
    probleme: VroomProbleme;
    jobs: Map<number, CorrespondanceJob>;
    vehicules: Map<number, string>;
    /** Clients à replacer fermés tous les jours candidats */
    fermes: string[];
}

export interface EntreeProbleme {
    mode: ModeProposition;
    jours: string[];
    tournees: TourneeMoteur[];
    clientsAReplacer: string[];
    clients: Record<string, ClientMoteur>;
    parametres: ParametresMoteur;
    /** Clients déjà prévus dont on ignore les créneaux (le planning actuel ne les respecte pas) */
    sansCreneau?: Set<string>;
    /** Durée actuelle de chaque tournée en secondes (trajets + arrêts), mesurée au préalable */
    dureesMesurees?: Record<string, number>;
    /** true : chaque tournée dispose de toute la journée (sert à mesurer les tournées actuelles) */
    journeeEntiere?: boolean;
    /** Jours autorisés pour certains clients à replacer (règle du jour le plus éloigné) */
    joursPreferes?: Map<string, Set<string>>;
}

export function construireProbleme(e: EntreeProbleme): ProblemeConstruit {
    const p = e.parametres;
    const depot: [number, number] = [p.depot.lng, p.depot.lat];
    const indexJour = new Map(e.jours.map((d, i) => [d, i]));
    const tournees = e.tournees.filter((t) => indexJour.has(t.date));
    const plages = e.journeeEntiere
        ? Object.fromEntries(tournees.map((t) => [t.id, [p.debutJournee, p.finJournee] as Fenetre]))
        : plagesDeTravail(tournees, p, e.dureesMesurees);

    const vehicules = new Map<number, string>();
    const vehicles: VroomVehicle[] = tournees.map((t, i) => {
        const k = indexJour.get(t.date)!;
        vehicules.set(i, t.id);
        return {
            id: i,
            description: `${t.collecteurNom} · ${t.date} · tournée ${t.index}`,
            start: depot,
            end: depot,
            capacity: [p.capaciteTournee],
            skills: [i + 1, COMPETENCE_JOUR + k],
            time_window: decalerAuJour([plages[t.id]], k)[0],
        };
    });

    const jobs = new Map<number, CorrespondanceJob>();
    const listeJobs: VroomJob[] = [];
    let prochainId = 1;

    // Clients déjà prévus ces jours-là
    tournees.forEach((t, iVehicule) => {
        const k = indexJour.get(t.date)!;
        for (const clientId of t.clientIds) {
            const c = e.clients[clientId];
            if (!c) continue;
            const ignorerCreneaux = e.sansCreneau?.has(clientId) ?? false;
            const creneaux = ignorerCreneaux ? null : creneauxDuJour(c, t.date, p);
            const fenetres = creneaux ?? [[p.debutJournee, p.finJournee] as Fenetre];
            listeJobs.push({
                id: prochainId,
                description: c.nom,
                location: [c.lng, c.lat],
                service: p.tempsArret,
                amount: [Math.max(1, c.seaux)],
                priority: PRIORITE_CLIENT_PREVU,
                // insertion : le client reste dans sa tournée ; optimisation : il reste le même jour
                skills: e.mode === "insertion" ? [iVehicule + 1] : [COMPETENCE_JOUR + k],
                time_windows: decalerAuJour(fenetres, k),
            });
            jobs.set(prochainId, { clientId, isNew: false, tourneeActuelle: t.id });
            prochainId++;
        }
    });

    // Clients à replacer : n'importe quel jour candidat où ils sont ouverts
    const joursAvecTournee = e.jours.filter((d) => tournees.some((t) => t.date === d));
    const fermes: string[] = [];
    // Jamais deux passages le même jour : un client déjà prévu un jour ne peut pas y être replacé
    const joursDejaPrevus = new Map<string, Set<string>>();
    for (const t of tournees) for (const id of t.clientIds) {
        joursDejaPrevus.set(id, (joursDejaPrevus.get(id) ?? new Set()).add(t.date));
    }
    for (const clientId of e.clientsAReplacer) {
        const c = e.clients[clientId];
        if (!c) continue;
        const fenetres: Fenetre[] = [];
        for (const d of joursAvecTournee) {
            if (joursDejaPrevus.get(clientId)?.has(d)) continue;
            const preferes = e.joursPreferes?.get(clientId);
            if (preferes && !preferes.has(d)) continue;
            const cr = creneauxDuJour(c, d, p);
            if (cr) fenetres.push(...decalerAuJour(cr, indexJour.get(d)!));
        }
        if (fenetres.length === 0) { fermes.push(clientId); continue; }
        listeJobs.push({
            id: prochainId,
            description: c.nom,
            location: [c.lng, c.lat],
            service: p.tempsArret,
            amount: [Math.max(1, c.seaux)],
            priority: PRIORITE_CLIENT_A_REPLACER,
            time_windows: fenetres.sort((a, b) => a[0] - b[0]),
        });
        jobs.set(prochainId, { clientId, isNew: true, tourneeActuelle: null });
        prochainId++;
    }

    return { probleme: { jobs: listeJobs, vehicles, options: { g: true } }, jobs, vehicules, fermes };
}
