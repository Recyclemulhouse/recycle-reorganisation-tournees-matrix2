// Types du moteur de réorganisation des tournées.
// Toutes les heures sont en secondes depuis minuit, heure locale du jour concerné.

export type Fenetre = [number, number];

export type ModeProposition = "insertion" | "optimisation";

export interface ParametresMoteur {
    /** Début et fin de la journée de travail d'un collecteur */
    debutJournee: number;
    finJournee: number;
    /** Temps passé à chaque arrêt */
    tempsArret: number;
    /** Seaux qu'une tournée peut emporter avant de repasser au dépôt */
    capaciteTournee: number;
    /** Temps passé au dépôt entre deux tournées d'un même collecteur (vidage, rechargement) */
    tempsDepot: number;
    /** Marge avant la fermeture d'un client : on doit arriver au plus tard fermeture - margeFermeture */
    margeFermeture: number;
    depot: { lat: number; lng: number };
}

export const PARAMETRES_PAR_DEFAUT: ParametresMoteur = {
    debutJournee: 7 * 3600,
    finJournee: 15 * 3600,
    tempsArret: 4 * 60,
    capaciteTournee: 90,
    tempsDepot: 10 * 60,
    margeFermeture: 10 * 60,
    depot: { lat: 47.761960679744554, lng: 7.3594077260622095 },
};

export interface ClientMoteur {
    id: string;
    nom: string;
    seaux: number;
    lat: number;
    lng: number;
    /**
     * Créneaux d'ouverture par date (AAAA-MM-JJ).
     * - absent : horaires inconnus, le client accepte toute la journée de travail
     * - tableau vide : fermé ce jour-là
     */
    creneauxParDate: Record<string, Fenetre[]>;
}

export interface TourneeMoteur {
    id: string;
    date: string;
    index: number;
    collecteurId: string;
    collecteurNom: string;
    /** Clients déjà prévus, dans l'ordre de passage actuel */
    clientIds: string[];
}

export interface DemandeProposition {
    mode: ModeProposition;
    /** Clients à replacer (venant de la ou des tournées annulées) */
    clientsAReplacer: string[];
    /** Tournée d'origine de chaque client à replacer */
    origineParClient: Record<string, string>;
    /** Jours candidats, par vague : la 2e vague ne reçoit que ce que la 1re n'a pas pu placer */
    vagues: string[][];
    tournees: TourneeMoteur[];
    clients: Record<string, ClientMoteur>;
    parametres?: Partial<ParametresMoteur>;
    /** Tournée exceptionnelle à proposer pour les clients qui ne rentrent nulle part */
    exceptionnelle?: { date: string; collecteurId: string; collecteurNom: string };
    /**
     * Autres passages de chaque client à replacer dans les jours proches (AAAA-MM-JJ),
     * hors tournées annulées : on le replace de préférence le jour le plus éloigné de ces passages.
     */
    autresPassages?: Record<string, string[]>;
}

/** Identifiant provisoire d'une tournée exceptionnelle proposée (créée à l'enregistrement) */
export const ID_TOURNEE_EXCEPTIONNELLE = "exceptionnelle";

export interface ArretPropose {
    clientId: string;
    nom: string;
    seaux: number;
    lat: number;
    lng: number;
    /** true si le client vient d'une tournée annulée */
    isNew: boolean;
    tourneeOrigine: string | null;
    /** Heure d'arrivée prévue */
    arrivee: number;
    /** Arrivée hors des créneaux d'ouverture connus */
    horsCreneau: boolean;
    /** Client sans coordonnées GPS ou archivé : laissé tel quel en fin de tournée, non calculé */
    nonCalcule?: boolean;
}

export interface TourneeProposee {
    tourneeId: string;
    /** true pour la tournée exceptionnelle proposée, qui n'existe pas encore en base */
    exceptionnelle?: boolean;
    date: string;
    index: number;
    collecteurId: string;
    collecteurNom: string;
    arrets: ArretPropose[];
    seaux: number;
    dureeMinutes: number;
    distanceKm: number;
    debut: number;
    fin: number;
}

export type RaisonNonPlace = "capacite_ou_horaires" | "ferme_les_jours_candidats" | "aucune_tournee";

export interface ClientNonPlace {
    clientId: string;
    nom: string;
    seaux: number;
    raison: RaisonNonPlace;
}

export interface ClientDejaPrevu {
    clientId: string;
    nom: string;
    date: string;
    tourneeId: string;
}

export interface Proposition {
    mode: ModeProposition;
    tournees: TourneeProposee[];
    nonPlaces: ClientNonPlace[];
    dejaPrevus: ClientDejaPrevu[];
    avertissements: string[];
}

// ── Format VROOM (sous-ensemble utilisé) ─────────────────────────────────────
export interface VroomJob {
    id: number;
    description?: string;
    location: [number, number];
    service: number;
    amount: number[];
    skills?: number[];
    priority?: number;
    time_windows?: Fenetre[];
}

export interface VroomVehicle {
    id: number;
    description?: string;
    start: [number, number];
    end: [number, number];
    capacity: number[];
    skills?: number[];
    time_window: Fenetre;
}

export interface VroomProbleme {
    jobs: VroomJob[];
    vehicles: VroomVehicle[];
    options?: { g?: boolean };
}

export interface VroomStep {
    type: "start" | "job" | "end" | "break" | string;
    id?: number;
    job?: number;
    arrival: number;
    duration: number;
    distance?: number;
}

export interface VroomRoute {
    vehicle: number;
    steps: VroomStep[];
    duration: number;
    distance?: number;
    service: number;
    waiting_time: number;
}

export interface VroomSolution {
    code: number;
    error?: string;
    routes?: VroomRoute[];
    unassigned?: Array<{ id: number }>;
}

export type AppelVroom = (probleme: VroomProbleme) => Promise<VroomSolution>;
