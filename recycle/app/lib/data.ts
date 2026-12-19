'use server'
/**
 * OPTIMISATION TEMPORELLE DES LECTURES
 *
 * Pour améliorer les performances et éviter les timeouts :
 *
 * - Toutes les requêtes de tournées sont limitées à une fenêtre temporelle de -2 mois / +6 mois
 * - La fenêtre est basée sur le début du mois actuel (DATE_TRUNC('month', CURRENT_DATE))
 * - Cette limitation s'applique aux fonctions suivantes :
 *   * fetchTournee() - toutes les tournées
 *   * fetchTourneeByCollecteur() - tournées par collecteur
 *   * fetchTourneeEntreprise() - toutes les tournées-entreprises
 *   * fetchTourneeEntrepriseByCollecteur() - tournées-entreprises par collecteur
 *
 * Exemple avec date actuelle = 12 octobre 2025 :
 * - Début fenêtre : 1er août 2025 (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '2 months')
 * - Fin fenêtre : 1er mai 2026 (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '7 months')
 *
 * Voir documentation complète dans Documentation_Recycle.md
 */
import { sql } from '@/app/lib/db';
import { unstable_noStore as noStore } from 'next/cache';
import { ClientData, TourneeEntreprise, TourneeDef, Disponibilite, PublicUser, Collecteur, IncidentNotification } from './definition';


export async function fetchAllClientData(): Promise<ClientData[]> {
    noStore();

    try {
        const data = await sql`
            SELECT *
            FROM Entreprise
            ORDER BY raison_sociale ASC;
        `;

        const clients: ClientData[] = data.rows.map((row: any) => {
            try {
                return {
                    entreprise: row.entreprise,
                    raison_sociale: row.raison_sociale,
                    date_installation: row.date_installation,
                    adresse_site: row.adresse_site,
                    code_postal: row.code_postal,
                    ville: row.ville,
                    pays: row.pays,
                    contact_principal: row.contact_principal,
                    role_contact_principal: row.role_contact_principal,
                    email_principal: row.email_principal,
                    tel_principal: row.tel_principal,
                    contact_facturation: row.contact_facturation,
                    tel_facturation: row.tel_facturation,
                    email_facturation: row.email_facturation,
                    adresse_facturation: row.adresse_facturation,
                    info_facturation: row.info_facturation,
                    contact_site: row.contact_site,
                    tel_contact_site: row.tel_contact_site,
                    acces: row.acces,
                    info_generale: row.info_generale,
                    nb_5l: row.nb_5l,
                    nb_22l: row.nb_22l,
                    nb_120l: row.nb_120l,
                    ca: row.ca,
                    adresse_lat: row.adresse_lat,
                    adresse_lng: row.adresse_lng,
                    point_gps: row.point_gps,
                    signature: row.signature,
                    sur_planning: row.sur_planning,
                    mandat_sepa_envoye: row.mandat_sepa_envoye,
                    facture_mensuelle: row.facture_mensuelle,
                    mandat_sepa_signe_programme: row.mandat_sepa_signe_programme,
                    nb_seaux_theorique_5l: row.nb_seaux_theorique_5l,
                    nb_seaux_theorique_22l: row.nb_seaux_theorique_22l,
                    nb_seaux_theorique_120l: row.nb_seaux_theorique_120l,
                    chiffre_affaire_theorique: row.chiffre_affaire_theorique,
                    archived: row.archived,
                    archived_at: row.archived_at,
                };
            } catch (error) {
                console.error('Failed to parse client data:', error);
                throw new Error('Failed to fetch client data.' + error);
            }
        });

        return clients;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch client data.' + error);
    }
}

export async function fetchAllUsersData(): Promise<PublicUser[]> {
    noStore();

    try {
        const data = await sql`
            SELECT *
            FROM users
            ORDER BY id ASC;
        `;

        const users: PublicUser[] = data.rows.map((row: any) => {
            try {
                return {
                    id: row.id,
                    name: row.name,
                    email: row.email,
                    role: row.role,
                    created_at: row.created_at,
                    collecteur_id: row.collecteur_id
                };
            } catch (error) {
                console.error('Failed to parse client data:', error);
                throw new Error('Failed to fetch client data.' + error);
            }
        });

        return users;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch client data.' + error);
    }
}

export async function fetchAllDisponibilitesEnCours(): Promise<Disponibilite[]> {
    noStore();
    try {
        const data = await sql`
            SELECT * FROM disponibilites WHERE current IS NOT FALSE
        `;

        const disponibilites: Disponibilite[] = data.rows.map((row: any) => {
            try {
                return {
                    entreprise: row.entreprise,
                    jour: row.jour,
                    matin_debut: row.matin_debut,
                    matin_fin: row.matin_fin,
                    apresmidi_debut: row.apresmidi_debut,
                    apresmidi_fin: row.apresmidi_fin,
                    date_modification: row.date_modification,
                    current: row.current,
                };
            } catch (error) {
                console.error('Failed to parse client data:', error);
                throw new Error('Failed to fetch client data.' + error);
            }
        });

        return disponibilites;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch disponibilites.' + error);
    }
}

export async function fetchClientDataHorsPlanning(): Promise<ClientData[]> {
    noStore();

    try {
        const data = await sql`
            SELECT *
            FROM Entreprise e
            WHERE e.archived = FALSE
              AND e.entreprise NOT IN (
                SELECT te.entreprise
                FROM TourneeEntreprise te
            );
        `;

        const clients: ClientData[] = data.rows.map((row: any) => {
            try {
                return {
                    entreprise: row.entreprise,
                    raison_sociale: row.raison_sociale,
                    date_installation: row.date_installation,
                    adresse_site: row.adresse_site,
                    code_postal: row.code_postal,
                    ville: row.ville,
                    pays: row.pays,
                    contact_principal: row.contact_principal,
                    role_contact_principal: row.role_contact_principal,
                    email_principal: row.email_principal,
                    tel_principal: row.tel_principal,
                    contact_facturation: row.contact_facturation,
                    tel_facturation: row.tel_facturation,
                    email_facturation: row.email_facturation,
                    adresse_facturation: row.adresse_facturation,
                    info_facturation: row.info_facturation,
                    contact_site: row.contact_site,
                    tel_contact_site: row.tel_contact_site,
                    acces: row.acces,
                    info_generale: row.info_generale,
                    nb_5l: row.nb_5l,
                    nb_22l: row.nb_22l,
                    nb_120l: row.nb_120l,
                    ca: row.ca,
                    adresse_lat: row.caadresse_lat,
                    adresse_lng: row.adresse_lng,
                    signature: row.signature,
                    sur_planning: row.sur_planning,
                    mandat_sepa_envoye: row.mandat_sepa_envoye,
                    facture_mensuelle: row.facture_mensuelle,
                    mandat_sepa_signe_programme: row.mandat_sepa_signe_programme,
                    nb_seaux_theorique_5l: row.nb_seaux_theorique_5l,
                    nb_seaux_theorique_22l: row.nb_seaux_theorique_22l,
                    nb_seaux_theorique_120l: row.nb_seaux_theorique_120l,
                    chiffre_affaire_theorique: row.chiffre_affaire_theorique,
                    archived: row.archived,
                    archived_at: row.archived_at,
                };
            } catch (error) {
                console.error('Failed to parse client data:', error);
                throw new Error('Failed to fetch client data.' + error);
            }
        });

        return clients;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch client data.' + error);
    }
}

export async function fetchTournee(): Promise<TourneeDef[]> {
    noStore();
    try {
        const data = await sql`
            SELECT t.tournee_id, t.tournee_index, date, tournee_exceptionnelle,
                statut_tournee, redistribution_validee, heure_debut_tournee, heure_fin_tournee,
                t.duree_estimee_minutes, t.distance_estimee_km
            FROM Tournee t
            WHERE t.date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '2 months'
              AND t.date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '7 months'
            ORDER BY date, t.tournee_index;
        `;

        const tournees: TourneeDef[] = data.rows.map((row: any) => {
            try {
                return {
                    date: row.date,
                    tournee_id: row.tournee_id,
                    tournee_index: row.tournee_index,
                    tournee_exceptionnelle: row.tournee_exceptionnelle,
                    statut_tournee: row.statut_tournee,
                    redistribution_validee: row.redistribution_validee ?? false,
                    heure_debut_tournee: row.heure_debut_tournee,
                    heure_fin_tournee: row.heure_fin_tournee,
                    duree_estimee_minutes: row.duree_estimee_minutes ?? null,
                    distance_estimee_km: row.distance_estimee_km ?? null,
                };
            } catch (error) {
                console.error('Failed to parse client data:', error);
                throw new Error('Failed to fetch client data.' + error);
            }
        });

        return tournees;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch client data.' + error);
    }
}

export async function fetchAllCollecteurs(): Promise<Collecteur[]> {
    noStore();
    try {
        const data = await sql`
            SELECT id, name, email, role, collecteur_id, created_at
            FROM users
            WHERE role = 'collecteur'
            ORDER BY name ASC
        `;

        const collecteurs: Collecteur[] = data.rows.map((row: any) => ({
            collecteur_id: row.collecteur_id,
            user_id: row.id,
            nom: row.name,
            email: row.email,
            role: row.role,
            actif: true
        }));

        return collecteurs;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch collecteurs.' + error);
    }
}

export async function fetchTourneeByCollecteur(collecteurId: string): Promise<TourneeDef[]> {
    noStore();
    try {
        const data = await sql`
            SELECT t.tournee_id, t.tournee_index, t.date, t.tournee_exceptionnelle,
                   t.statut_tournee, t.redistribution_validee, t.heure_debut_tournee, t.heure_fin_tournee,
                   t.duree_estimee_minutes, t.distance_estimee_km
            FROM Tournee t
                     JOIN CollecteurTournee ct ON t.tournee_id = ct.tournee_id
            WHERE ct.collecteur_id = ${collecteurId}
              AND t.date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '2 months'
              AND t.date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '7 months'
            ORDER BY t.date, t.tournee_index
        `;

        const tournees: TourneeDef[] = data.rows.map((row: any) => ({
            date: row.date,
            tournee_id: row.tournee_id,
            tournee_index: row.tournee_index,
            tournee_exceptionnelle: row.tournee_exceptionnelle,
            statut_tournee: row.statut_tournee,
            redistribution_validee: row.redistribution_validee ?? false,
            heure_debut_tournee: row.heure_debut_tournee,
            heure_fin_tournee: row.heure_fin_tournee,
            duree_estimee_minutes: row.duree_estimee_minutes ?? null,   // ← ajout REC-145
            distance_estimee_km: row.distance_estimee_km ?? null,       // ← ajout REC-145
        }));

        return tournees;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch tournees by collecteur.' + error);
    }
}

export async function fetchTourneeEntrepriseByCollecteur(collecteurId: string): Promise<TourneeEntreprise[]> {
    noStore();
    try {
        const data = await sql`
            SELECT te.*, e.raison_sociale
            FROM TourneeEntreprise te
                     LEFT JOIN Entreprise e ON te.entreprise = e.entreprise
            WHERE te.collecteur_id = ${collecteurId}
              AND te.date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '2 months'
              AND te.date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '7 months'
            ORDER BY te.date, te.tournee_entreprise_index
        `;

        const tourneeEntreprise: TourneeEntreprise[] = data.rows.map((row: any) => ({
            entreprise: row.entreprise,
            tournee_id: row.tournee_id,
            collecteur_id: row.collecteur_id,
            tournee_entreprise_index: row.tournee_entreprise_index,
            date: row.date,
            commentaire_gestionnaire: row.commentaire_gestionnaire,
            commentaire_collecteur: row.commentaire_collecteur,
            incident_archived: row.incident_archived,
            incident_archived_at: row.incident_archived_at,
            nb_seaux_effectif_5l: row.nb_seaux_effectif_5l,
            nb_seaux_effectif_22l: row.nb_seaux_effectif_22l,
            nb_seaux_effectif_120l: row.nb_seaux_effectif_120l,
            seaux_trop_lourds: row.seaux_trop_lourds,
            surpoids_estime_l: row.surpoids_estime_l,
            seaux_supp_5l: row.seaux_supp_5l,
            seaux_supp_22l: row.seaux_supp_22l,
            seaux_supp_120l: row.seaux_supp_120l,
            cas_recurrent: row.cas_recurrent ?? null,
            is_entreprise_ouverte: row.is_entreprise_ouverte,
            statut_tournee_entreprise: row.statut_tournee_entreprise,
            heure_debut_tournee_entreprise: row.heure_debut_tournee_entreprise,
            heure_fin_tournee_entreprise: row.heure_fin_tournee_entreprise
        }));

        return tourneeEntreprise;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch tournee entreprise by collecteur.' + error);
    }
}

export async function fetchClientDataByCollecteur(collecteurId: string): Promise<ClientData[]> {
    noStore();
    try {
        const data = await sql`
            SELECT DISTINCT e.*
            FROM Entreprise e
                     JOIN TourneeEntreprise te ON e.entreprise = te.entreprise
            WHERE te.collecteur_id = ${collecteurId}
              AND e.archived = FALSE
            ORDER BY e.raison_sociale ASC
        `;

        const clients: ClientData[] = data.rows.map((row: any) => ({
            entreprise: row.entreprise,
            raison_sociale: row.raison_sociale,
            date_installation: row.date_installation,
            adresse_site: row.adresse_site,
            code_postal: row.code_postal,
            ville: row.ville,
            pays: row.pays,
            contact_principal: row.contact_principal,
            role_contact_principal: row.role_contact_principal,
            email_principal: row.email_principal,
            tel_principal: row.tel_principal,
            contact_facturation: row.contact_facturation,
            tel_facturation: row.tel_facturation,
            email_facturation: row.email_facturation,
            adresse_facturation: row.adresse_facturation,
            info_facturation: row.info_facturation,
            contact_site: row.contact_site,
            tel_contact_site: row.tel_contact_site,
            acces: row.acces,
            info_generale: row.info_generale,
            adresse_lat: row.adresse_lat,
            adresse_lng: row.adresse_lng,
            point_gps: row.point_gps,
            signature: row.signature,
            sur_planning: row.sur_planning,
            mandat_sepa_envoye: row.mandat_sepa_envoye,
            facture_mensuelle: row.facture_mensuelle,
            mandat_sepa_signe_programme: row.mandat_sepa_signe_programme,
            nb_seaux_theorique_5l: row.nb_seaux_theorique_5l,
            nb_seaux_theorique_22l: row.nb_seaux_theorique_22l,
            nb_seaux_theorique_120l: row.nb_seaux_theorique_120l,
            chiffre_affaire_theorique: row.chiffre_affaire_theorique,
            archived: row.archived,
            archived_at: row.archived_at,
        }));

        return clients;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch client data by collecteur.' + error);
    }
}

export async function fetchTourneeEntreprise(): Promise<TourneeEntreprise[]> {
    noStore();

    try {
        const data = await sql`
            SELECT *
            FROM TourneeEntreprise TE
                     LEFT JOIN Entreprise E ON TE.entreprise = E.entreprise
                     LEFT JOIN Tournee T ON TE.tournee_id = T.tournee_id
            WHERE T.date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '2 months'
              AND T.date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '7 months'
            ORDER BY TE.tournee_id, TE.tournee_entreprise_index;
        `;

        const tourneeEntreprise: TourneeEntreprise[] = data.rows.map((row: any) => {
            try {
                return {
                    entreprise: row.entreprise,
                    tournee_id: row.tournee_id,
                    collecteur_id: row.collecteur_id,
                    tournee_entreprise_index: row.tournee_entreprise_index,
                    date: row.date,
                    commentaire_gestionnaire: row.commentaire_gestionnaire,
                    commentaire_collecteur: row.commentaire_collecteur,
                    incident_archived: row.incident_archived,
                    incident_archived_at: row.incident_archived_at,
                    nb_seaux_effectif_5l: row.nb_seaux_effectif_5l,
                    nb_seaux_effectif_22l: row.nb_seaux_effectif_22l,
                    nb_seaux_effectif_120l: row.nb_seaux_effectif_120l,
                    seaux_trop_lourds: row.seaux_trop_lourds,
                    surpoids_estime_l: row.surpoids_estime_l,
                    seaux_supp_5l: row.seaux_supp_5l,
                    seaux_supp_22l: row.seaux_supp_22l,
                    seaux_supp_120l: row.seaux_supp_120l,
                    cas_recurrent: row.cas_recurrent ?? null,
                    is_entreprise_ouverte: row.is_entreprise_ouverte,
                    statut_tournee_entreprise: row.statut_tournee_entreprise,
                    heure_debut_tournee_entreprise: row.heure_debut_tournee_entreprise,
                    heure_fin_tournee_entreprise: row.heure_fin_tournee_entreprise
                };
            } catch (error) {
                console.error('Failed to parse client data:', error);
                throw new Error('Failed to fetch client data.' + error);
            }
        });

        return tourneeEntreprise;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch client data.' + error);
    }
}

export async function fetchIncidentNotifications(): Promise<IncidentNotification[]> {
    noStore();

    try {
        const data = await sql`
            SELECT 
                ie.id,
                ie.entreprise,
                ie.type,
                ie.created_at,
                ie.notify_status,
                ie.notify_created_at,
                ie.notify_sent_at,
                ie.notify_log_message,
                ie.notify_error,
                e.raison_sociale,
                e.email_principal,
                u.name AS collecteur_name
            FROM incident_entreprise ie
            JOIN entreprise e ON e.entreprise = ie.entreprise
            LEFT JOIN users u ON u.collecteur_id = ie.collecteur_id
            WHERE ie.notify_status IS NOT NULL
            ORDER BY ie.notify_created_at DESC NULLS LAST, ie.created_at DESC;
        `;

        return data.rows.map((row: any) => ({
            id: row.id,
            entreprise: row.entreprise,
            raison_sociale: row.raison_sociale,
            email_principal: row.email_principal,
            collecteur_name: row.collecteur_name,
            type: row.type,
            created_at: row.created_at,
            notify_status: row.notify_status,
            notify_created_at: row.notify_created_at,
            notify_sent_at: row.notify_sent_at,
            notify_log_message: row.notify_log_message,
            notify_error: row.notify_error,
        }));
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch incident notifications.' + error);
    }
}