export type StatutPE = "REALISABLE" | "IRREALISABLE";

export interface ArretPE {
    id: number;
    nom: string;
    heureArrivee: number;      // secondes depuis minuit (issu de steps[].arrival VROOM)
    ouvertureDebut: number;    // secondes depuis minuit
    ouvertureFin: number;      // secondes depuis minuit
    tempsService: number;      // steps[].service
    waitingTime: number;       // steps[].waiting_time
}

export interface ResultatArretPE {
    id: number;
    nom: string;
    statut: StatutPE;
    margeSecondes: number;     // ouvertureFin - (heureArrivee + tempsService)
}

export interface ResultatPE {
    statut: StatutPE;           // statut global = le pire des statuts individuels
    arretsARisque: ResultatArretPE[];
    score: number;              // 0 à 1, 1 = parfait
}