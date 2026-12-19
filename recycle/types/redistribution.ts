import type { ResultatPE, StatutPE } from "@/lib/redistribution/types";

export interface Client {
  id: string;
  nom: string;
  seaux: number;
  isNew: boolean;
  lat?: number;
  lng?: number;
  statutPE?: StatutPE;
  margeSecondes?: number;
  tourneeOrigine?: string | null;
}

export interface Vehicule {
  id: number;
  nom: string;
  capacite: number;
  couleur: string;
  couleurClaire: string;
}

export interface TourneeDisponible {
  id: string;
  collecteurNom: string;
  collecteurId: string;
  date: string;
  horizon: "J-1" | "J+1" | "J+2";
  vehiculeNom: string;
  capaciteVehicule: number;
  seauxDejaPlaces: number;
  capaciteRestante: number;
  tourneeIndex?: number;
  resultatPE?: ResultatPE;
}

export interface OptionTournee {
  key: string;
  label: string;
}

export interface OptionPerimetre {
  key: string;
  label: string;
  icon: string;
  hint: string;
  description?: string;
}

export interface DatasetTournee {
  label: string;
  clients: Record<string, Client[]>;
  repartition: Record<string, Record<string, string[]>>;
}

export interface FeasibilityRequest {
  clientId: string;
  tourneeId: string;
  capaciteRestante: number;
  clientSeaux: number;
  horizon?: string;
  jourKey?: string;
}

export interface FeasibilityResponse {
  feasible: boolean;
  raisons: string[];
  capaciteRestante: number;
}

export interface PropositionRequest {
  clientIds: string[];
  tourneesDisponibles: Pick <
  TourneeDisponible,
  "id" | "collecteurNom" | "capaciteRestante" | "capaciteVehicule" | "seauxDejaPlaces" | "date"
  >[];
  clientsInitiaux?: Record<string, Client[]>;
  horizon?: "J-1" | "J+1" | "J+2";
}

export interface PropositionResponse {
  success: boolean;
  tournees: ClientsParTournee;
  unassigned: Client[];
  error?: string;
  dureeParTournee?: Record<string, number>;                                         // tourneeId → minutes
  distanceParTournee?: Record<string, number>;                                      // tourneeId → km
  peParTournee?: Record<string, ResultatPE>;                                        // tourneeId → résultat PE complet              // tourneeId → résultat PE global
}

export type TourneesParVehicule = Record<number, Client[]>;
export type ClientsParTournee = Record<string, Client[]>;