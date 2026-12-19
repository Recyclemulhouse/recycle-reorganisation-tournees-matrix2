export type User = {
  id: string;
  name: string;
  email: string;
  role: 'gestionnaire' | 'collecteur';
  password_hash: string;
  created_at: Date;
  collecteur_id?: string;
};

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at: Date;
  collecteur_id?: string;
};

export type ModifUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  password: string;
}

export type ClientData = {
  entreprise: string;
  raison_sociale: string;
  adresse_site: string;
  code_postal: string;
  ville: string;
  pays: string;
  contact_principal: string;
  role_contact_principal : "Gérant" | "DG" | "Resp. QSE" | "Autre";
  email_principal: string;
  tel_principal: string;
  contact_facturation: string;
  tel_facturation: string;
  email_facturation: string;
  adresse_facturation: string;
  info_facturation: string;
  contact_site: string;
  tel_contact_site : string;
  info_generale: string;
  acces: string;
  adresse_lat: number;
  adresse_lng: number;
  point_gps?: string;
  date_installation: Date;
  signature :boolean;
  sur_planning : boolean;
  mandat_sepa_envoye : boolean;
  facture_mensuelle : boolean;
  mandat_sepa_signe_programme : boolean;
  nb_seaux_theorique_5l : number;
  nb_seaux_theorique_22l : number;
  nb_seaux_theorique_120l : number;
  chiffre_affaire_theorique : number;
  archived: boolean;
  archived_at?: Date | null;
};

export type Disponibilite = {
  entreprise: string;
  jour: "lundi" | "mardi" | "mercredi" | "jeudi" | "vendredi" | "samedi" | "dimanche";
  matin_debut?: string;
  matin_fin?: string;
  apresmidi_debut?: string;
  apresmidi_fin?: string;
  date_modification: string;
  current: boolean;
};

export type TourneeDef = {
  date: Date | string;
  tournee_id: string;
  tournee_index : number;
  tournee_exceptionnelle : boolean;
  statut_tournee :  'en_cours' | 'non_collecte' | 'terminee' | 'annulée' | 'PLANIFIE' | 'PLANIFIÉ' | null;
  redistribution_validee: boolean; // ← AJOUT REC-114
  heure_debut_tournee: Date | null;
  heure_fin_tournee: Date | null;
  duree_estimee_minutes?: number | null;
  distance_estimee_km?: number | null;
};

export type TourneeEntreprise = {
  nb_seaux_theorique_22l: number;
  entreprise: string;
  tournee_entreprise_index: number;
  tournee_id : string;
  collecteur_id: string;
  date: Date;
  commentaire_gestionnaire : string;
  commentaire_collecteur : string;
  incident_archived: boolean;
  incident_archived_at?: Date | null;
  nb_seaux_effectif_5l: number;
  nb_seaux_effectif_22l: number;
  nb_seaux_effectif_120l: number;
  seaux_trop_lourds?: boolean;
  surpoids_estime_l?: number | null;
  seaux_supp_5l?: number | null;
  seaux_supp_22l?: number | null;
  seaux_supp_120l?: number | null;
  cas_recurrent?: 'rien' | 'trop_lourd' | 'hyper_lourd' | 'vide' | 'deborde' | null;
  is_entreprise_ouverte : boolean;
  statut_tournee_entreprise :  'en_cours' | 'non_collecte' | 'terminee' | null;
  heure_debut_tournee_entreprise: Date | null;
  heure_fin_tournee_entreprise: Date | null;
};

export type IncidentNotification = {
  id: string;
  entreprise: string;
  raison_sociale: string;
  email_principal: string;
  collecteur_name?: string;
  type: string;
  created_at: Date;
  notify_status: 'en_attente' | 'envoye' | 'echec' | null;
  notify_created_at?: Date | null;
  notify_sent_at?: Date | null;
  notify_log_message?: string | null;
  notify_error?: string | null;
};

export type RouteMatrix = {
  from: string;
  to: string;
  duration: number;
  distance: number;
  geometry: string;
};

export type Tournee = {
  jour: string;
  tourTime: number;
};

export type StopDef = {
  clientId: string;
  raison_sociale: string;
  adresse: string;
  lat: number;
  lng: number;
  arrivalTime: string;
  departureTime: string;
  chargeRestante: number;
};

export type TourneeDetails = Tournee & {
  stops: StopDef[];
};

export type Collecteur = {
  collecteur_id: string;
  user_id: string;
  nom: string;
  email: string;
  role: string;
  actif: boolean;
};

export type CollecteurTournee = {
  collecteur_id: string;
  tournee_id: string;
};

export type Vehicule = {
  id: number;
  nom: string;
  capacite: number;
  activo: boolean;
};