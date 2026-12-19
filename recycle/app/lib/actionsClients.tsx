'use server'
// https://nextjs.org/learn/dashboard-app/mutating-data
import { sql } from '@/app/lib/db';
import { revalidatePath } from 'next/cache';
import { unstable_noStore as noStore } from 'next/cache';
import { ClientData } from './definition';
import { formatISO } from 'date-fns';

export async function updateSuiviSetupEntreprise(
  entreprise: string,
  champ_modifie:
    | 'signature'
    | 'sur_planning'
    | 'mandat_sepa_envoye'
    | 'facture_mensuelle'
    | 'mandat_sepa_signe_programme',
  value: boolean
) {
  try {

    const query = `
      UPDATE entreprise
      SET ${champ_modifie} = $1
      WHERE entreprise = $2
    `;

    await sql.query(query, [value, entreprise]);

    revalidatePath('/dashboard', 'layout');
    console.log(`Champ "${champ_modifie}" mis à jour pour l'entreprise "${entreprise}".`);
  } catch (error) {
    console.error(error);
    throw new Error('Échec de la mise à jour de la tournée entreprise : ' + error);
  }
}
export async function addNewClientData(clientData: ClientData) {
  const {
    raison_sociale,
    adresse_site,
    contact_principal,
    email_principal,
    tel_principal,
    contact_facturation,
    tel_facturation,
    email_facturation,
    adresse_facturation,
    info_facturation,
    contact_site,
    info_generale,
    date_installation,
    signature,
    sur_planning,
    mandat_sepa_envoye,
    facture_mensuelle,
    mandat_sepa_signe_programme,
    nb_seaux_theorique_5l,
    nb_seaux_theorique_22l,
    nb_seaux_theorique_120l,
    chiffre_affaire_theorique,
    role_contact_principal,
    tel_contact_site,
    acces,
    adresse_lat,
    adresse_lng,
    point_gps,
    ville,
    code_postal,
    pays
  } = clientData;

  try {
    const existingClient = await sql.query(`
      SELECT entreprise FROM entreprise 
      WHERE raison_sociale = $1 AND archived = FALSE
    `, [raison_sociale]);

    if (existingClient.rows.length > 0) {
      throw new Error(`Un client avec la raison sociale "${raison_sociale}" existe déjà.`);
    }

    await sql.query(`
      INSERT INTO entreprise (
        raison_sociale,
        adresse_site,
        contact_principal,
        email_principal,
        tel_principal,
        contact_facturation,
        tel_facturation,
        email_facturation,
        adresse_facturation,
        info_facturation,
        contact_site,
        info_generale,
        date_installation,
        signature,
        sur_planning,
        mandat_sepa_envoye,
        facture_mensuelle,
        mandat_sepa_signe_programme,
        nb_seaux_theorique_5l,
        nb_seaux_theorique_22l,
        nb_seaux_theorique_120l,
        chiffre_affaire_theorique,
        role_contact_principal,
        tel_contact_site,
        acces,
        adresse_lat,
        adresse_lng,
        point_gps,
        ville,
        code_postal,
        pays
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31
      );
    `, [
      raison_sociale,
      adresse_site,
      contact_principal,
      email_principal,
      tel_principal,
      contact_facturation,
      tel_facturation,
      email_facturation,
      adresse_facturation,
      info_facturation,
      contact_site,
      info_generale,
      formatISO(date_installation as Date),
      signature,
      sur_planning,
      mandat_sepa_envoye,
      facture_mensuelle,
      mandat_sepa_signe_programme,
      nb_seaux_theorique_5l,
      nb_seaux_theorique_22l,
      nb_seaux_theorique_120l,
      chiffre_affaire_theorique,
      role_contact_principal,
      tel_contact_site,
      acces,
      adresse_lat,
      adresse_lng,
      point_gps,
      ville,
      code_postal,
      pays
    ]);

    revalidatePath('/dashboard', 'layout');
    console.log(`Client ajouté avec succès.`);
  } catch (error) {
    console.error(error);
    throw new Error("Échec de l'ajout du client : " + error);
  }
}


export async function updateClientData(clientData: ClientData) {
  const {
    entreprise,
    raison_sociale,
    adresse_site,
    contact_principal,
    role_contact_principal,
    email_principal,
    tel_principal,
    contact_facturation,
    tel_facturation,
    email_facturation,
    adresse_facturation,
    info_facturation,
    contact_site,
    tel_contact_site,
    info_generale,
    date_installation,
    signature,
    sur_planning,
    mandat_sepa_envoye,
    facture_mensuelle,
    mandat_sepa_signe_programme,
    nb_seaux_theorique_5l,
    nb_seaux_theorique_22l,
    nb_seaux_theorique_120l,
    chiffre_affaire_theorique,
    acces,
    adresse_lat,
    adresse_lng,
    point_gps,
    ville,
    code_postal,
    pays
  } = clientData;

  try {
    await sql.query(`
      UPDATE entreprise
      SET
        raison_sociale = $1,
        adresse_site = $2,
        contact_principal = $3,
        role_contact_principal = $4,
        email_principal = $5,
        tel_principal = $6,
        contact_facturation = $7,
        tel_facturation = $8,
        email_facturation = $9,
        adresse_facturation = $10,
        info_facturation = $11,
        contact_site = $12,
        tel_contact_site = $13,
        info_generale = $14,
        date_installation = $15,
        signature = $16,
        sur_planning = $17,
        mandat_sepa_envoye = $18,
        facture_mensuelle = $19,
        mandat_sepa_signe_programme = $20,
        nb_seaux_theorique_5l = $21,
        nb_seaux_theorique_22l = $22,
        nb_seaux_theorique_120l = $23,
        chiffre_affaire_theorique = $24,
        acces = $25,
        adresse_lat = $26,
        adresse_lng = $27,
        point_gps = $28,
        ville = $29,
        code_postal = $30,
        pays = $31
      WHERE entreprise = $32;
    `, [
      raison_sociale,
      adresse_site,
      contact_principal,
      role_contact_principal,
      email_principal,
      tel_principal,
      contact_facturation,
      tel_facturation,
      email_facturation,
      adresse_facturation,
      info_facturation,
      contact_site,
      tel_contact_site,
      info_generale,
      formatISO(date_installation as Date),
      signature,
      sur_planning,
      mandat_sepa_envoye,
      facture_mensuelle,
      mandat_sepa_signe_programme,
      nb_seaux_theorique_5l,
      nb_seaux_theorique_22l,
      nb_seaux_theorique_120l,
      chiffre_affaire_theorique,
      acces,
      adresse_lat,
      adresse_lng,
      point_gps,
      ville,
      code_postal,
      pays,
      entreprise
    ]);

    revalidatePath('/dashboard', 'layout');
    console.log(`Client mis à jour avec succès.`);
  } catch (error) {
    console.error(error);
    throw new Error("Échec de la mise à jour de l'entreprise : " + error);
  }
}



export async function ajouterDisponibilites(entrepriseId: string, disponibilites: any[]) {
  try {
      for (const dispo of disponibilites) {
    //rendre les anciennes plages horaires obsolètes
          await sql.query(`
            UPDATE disponibilites 
            SET current = false
            WHERE entreprise = $1 
            AND jour = $2 
            AND current = true
        `, [
            entrepriseId,
            dispo.jour
        ]);


      //ajouter nouvelles plages horaires
        
          await sql.query(`
              INSERT INTO disponibilites (
              entreprise,
              jour,
              matin_debut,
              matin_fin,
              apresmidi_debut,
              apresmidi_fin,
              current
              )
              VALUES ($1,$2,$3,$4,$5,$6,$7);
          `, [
            entrepriseId,
            dispo.jour,
            dispo.matin_debut,
            dispo.matin_fin,
            dispo.apresmidi_debut,
            dispo.apresmidi_fin,
            true
          ]) ;
      }
      revalidatePath('/dashboard', 'layout');
      console.log("Disponibilités ajoutées avec succès !");
  } catch (error) {
      console.error("Erreur lors de l'ajout des disponibilités :", error);
      throw new Error("Échec de l'insertion des disponibilités");
  }
}

export async function deleteEntreprise(entreprise: string) {
  try {
      await sql.query(`
          DELETE FROM entreprise
          WHERE entreprise = $1
      `, [entreprise]);
      revalidatePath('/dashboard', 'layout');
    
  } catch (error) {
      console.error(error);
      throw new Error('Échec de la suppression de la tournée entreprise  : ' + error);
  } 
}

export async function archiveEntreprise(entreprise: string) {
  try {
  await sql.query(
    `UPDATE entreprise SET archived = TRUE, archived_at = NOW()
     WHERE entreprise = $1`,
    [entreprise],
  );
  revalidatePath('/dashboard', 'layout');
    } catch (error) {
      console.error(error);
      throw new Error('Échec archivage de entreprise : ' + error);
  }
}

export async function unarchiveEntreprise(entreprise: string) {
  try {
  await sql.query(
    `UPDATE entreprise SET archived = FALSE, archived_at = NULL
     WHERE entreprise = $1`,
    [entreprise],
  );
  revalidatePath('/dashboard', 'layout');
    } catch (error) {
      console.error(error);
      throw new Error('Échec du désarchivage entreprise : ' + error);
  }
}

export async function fetchClientsByTourneeEntrepriseDate(dateStr: string): Promise<ClientData[]> {
  noStore();
  try {
    const data = await sql.query(`
      SELECT DISTINCT E.*
      FROM Entreprise E
      INNER JOIN TourneeEntreprise TE ON E.entreprise = TE.entreprise
      INNER JOIN Tournee T ON TE.tournee_id = T.tournee_id
      WHERE T.date::date = $1::date
      ORDER BY E.raison_sociale ASC;
    `, [dateStr]);

    return data.rows.map((row: any) => ({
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
    }));
  } catch (error) {
    console.error(error);
    throw new Error('Échec de la récupération des clients par date de tournée : ' + error);
  }
}
