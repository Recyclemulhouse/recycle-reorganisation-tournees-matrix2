export interface EntrepriseRow {
    id: number;
    raison_sociale: string;
    adresse_lat: string;
    adresse_lng: string;
    nb_seaux_theorique_22l: number;
}

export interface VehiculeRow {
    id: number;
    nom: string;
    capacite: number;
    actif: boolean;
}