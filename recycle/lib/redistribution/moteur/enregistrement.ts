// Enregistrement d'une redistribution validée par le gestionnaire, et retour arrière.
// Rien n'est effacé : les lignes existantes sont mises à jour, les clients replacés sont ajoutés,
// et chaque changement est noté dans redistribution_mouvement.
import type postgres from "postgres";
import { STATUT_ANNULEE } from "./donnees";
import { ID_TOURNEE_EXCEPTIONNELLE } from "./types";

type Sql = postgres.Sql;

export class ErreurEnregistrement extends Error {
    constructor(message: string, readonly statut: number = 400) {
        super(message);
        this.name = "ErreurEnregistrement";
    }
}

export interface TourneeAEnregistrer {
    tourneeId: string;
    /** Clients dans l'ordre de passage final */
    clientIds: string[];
    /** Obligatoire seulement pour une tournée encore vide (tournée exceptionnelle) */
    collecteurId?: string;
    /** Date, obligatoire pour la tournée exceptionnelle à créer (tourneeId = "exceptionnelle") */
    date?: string;
    dureeMinutes?: number;
    distanceKm?: number;
}

export interface DemandeEnregistrement {
    tourneeAnnuleeIds: string[];
    mode: string;
    tournees: TourneeAEnregistrer[];
    utilisateurId?: number | null;
}

export interface ResultatEnregistrement {
    redistributionId: string;
    ajoutes: number;
    deplaces: number;
}

interface Ligne {
    tournee_id: string;
    entreprise: string;
    tournee_entreprise_index: number | null;
    collecteur_id: string;
    commentaire_gestionnaire: string | null;
    tournee_id_origine: string | null;
    date: string;
}

function noteRedistribution(dateAnnulee: string): string {
    const [y, m, d] = dateAnnulee.split("-");
    return `[Replacé suite à l'annulation de la tournée du ${d}/${m}/${y}]`;
}

export async function enregistrerRedistribution(sql: Sql, demandeInitiale: DemandeEnregistrement): Promise<ResultatEnregistrement> {
    let demande: DemandeEnregistrement = {
        ...demandeInitiale, tournees: demandeInitiale.tournees.map((t) => ({ ...t, clientIds: [...t.clientIds] })),
    };
    const idsAnnulees = Array.from(new Set(demande.tourneeAnnuleeIds));
    const idsCibles = demande.tournees.map((t) => t.tourneeId);
    if (idsAnnulees.length === 0 || idsCibles.length === 0) throw new ErreurEnregistrement("Paramètres manquants");
    if (idsCibles.some((id) => idsAnnulees.includes(id))) throw new ErreurEnregistrement("Une tournée annulée ne peut pas recevoir de clients");


    return sql.begin(async (tx) => {
        // Tournées annulées : verrouillées, toutes annulées, pas encore redistribuées, même jour
        const annulees = await tx<{ tournee_id: string; statut_tournee: string | null; redistribution_validee: boolean | null; date: string }[]>`
            SELECT tournee_id, statut_tournee, redistribution_validee, TO_CHAR(date, 'YYYY-MM-DD') AS date
            FROM tournee WHERE tournee_id = ANY(${idsAnnulees}::uuid[]) FOR UPDATE
        `;
        if (annulees.length !== idsAnnulees.length) throw new ErreurEnregistrement("Tournée annulée introuvable", 404);
        if (annulees.some((t) => t.statut_tournee !== STATUT_ANNULEE)) throw new ErreurEnregistrement("Une des tournées n'est plus annulée", 409);
        if (annulees.some((t) => t.redistribution_validee)) throw new ErreurEnregistrement("Cette redistribution a déjà été validée", 409);
        const dateAnnulee = annulees[0].date;

        // Tournée exceptionnelle proposée : créée maintenant
        const tourneesCreees: string[] = [];
        for (const t of demande.tournees) {
            if (t.tourneeId !== ID_TOURNEE_EXCEPTIONNELLE) continue;
            if (!t.date || !/^\d{4}-\d{2}-\d{2}$/.test(t.date) || !t.collecteurId) {
                throw new ErreurEnregistrement("Date et collecteur requis pour la tournée exceptionnelle");
            }
            if (t.clientIds.length === 0) continue;
            const [creee] = await tx<{ tournee_id: string }[]>`
                INSERT INTO tournee (date, tournee_index, tournee_exceptionnelle, tournee_exceptionnelle_raison)
                SELECT ${t.date}::date, COALESCE(MAX(tournee_index), 0) + 1, TRUE,
                       ${`Clients replacés suite à l'annulation du ${dateAnnulee.split("-").reverse().join("/")}`}
                FROM tournee WHERE date = ${t.date}::date
                RETURNING tournee_id
            `;
            t.tourneeId = creee.tournee_id;
            tourneesCreees.push(creee.tournee_id);
        }
        demande = { ...demande, tournees: demande.tournees.filter((t) => t.tourneeId !== ID_TOURNEE_EXCEPTIONNELLE) };
        const idsCiblesFinales = demande.tournees.map((t) => t.tourneeId);

        // Tournées d'accueil : verrouillées et actives
        const cibles = await tx<{ tournee_id: string; statut_tournee: string | null; date: string }[]>`
            SELECT tournee_id, statut_tournee, TO_CHAR(date, 'YYYY-MM-DD') AS date
            FROM tournee WHERE tournee_id = ANY(${idsCiblesFinales}::uuid[]) FOR UPDATE
        `;
        if (cibles.length !== idsCiblesFinales.length) throw new ErreurEnregistrement("Tournée d'accueil introuvable", 404);
        if (cibles.some((t) => t.statut_tournee === STATUT_ANNULEE || t.statut_tournee === "annulee")) {
            throw new ErreurEnregistrement("Une tournée d'accueil a été annulée entre-temps", 409);
        }
        const dateParCible = new Map(cibles.map((t) => [t.tournee_id, t.date]));

        // Un client ne peut être prévu qu'une fois par jour
        const soumisParJour = new Set<string>();
        for (const t of demande.tournees) for (const c of t.clientIds) {
            const cle = `${dateParCible.get(t.tourneeId)}|${c}`;
            if (soumisParJour.has(cle)) throw new ErreurEnregistrement("Un même client apparaît deux fois le même jour");
            soumisParJour.add(cle);
        }

        const lignesCibles = await tx<Ligne[]>`
            SELECT tournee_id, entreprise, tournee_entreprise_index, collecteur_id, commentaire_gestionnaire,
                   tournee_id_origine, TO_CHAR(date, 'YYYY-MM-DD') AS date
            FROM tourneeentreprise WHERE tournee_id = ANY(${idsCiblesFinales}::uuid[])
        `;
        const lignesAnnulees = await tx<Ligne[]>`
            SELECT tournee_id, entreprise, tournee_entreprise_index, collecteur_id, commentaire_gestionnaire,
                   tournee_id_origine, TO_CHAR(date, 'YYYY-MM-DD') AS date
            FROM tourneeentreprise WHERE tournee_id = ANY(${idsAnnulees}::uuid[])
        `;
        // Ligne actuelle d'un client pour une date donnée (un client peut être prévu plusieurs jours)
        const actuelle = new Map(lignesCibles.map((l) => [`${l.date}|${l.entreprise}`, l]));
        const annulee = new Map(lignesAnnulees.map((l) => [l.entreprise, l]));

        // Aucun client déjà prévu ne doit disparaître
        const perdus = lignesCibles.filter((l) => !soumisParJour.has(`${l.date}|${l.entreprise}`));
        if (perdus.length > 0) {
            throw new ErreurEnregistrement(`${perdus.length} client(s) déjà prévu(s) manquent dans la proposition`, 409);
        }
        const inconnus = demande.tournees.flatMap((t) => t.clientIds
            .filter((c) => !actuelle.has(`${dateParCible.get(t.tourneeId)}|${c}`) && !annulee.has(c)));
        if (inconnus.length > 0) {
            throw new ErreurEnregistrement(`${inconnus.length} client(s) ne viennent ni des tournées d'accueil ni des tournées annulées`);
        }

        // Collecteur de chaque tournée d'accueil
        const collecteurParCible = new Map<string, string>();
        for (const t of demande.tournees) {
            const existant = lignesCibles.find((l) => l.tournee_id === t.tourneeId)?.collecteur_id;
            const collecteur = existant ?? t.collecteurId;
            if (!collecteur) throw new ErreurEnregistrement("Collecteur manquant pour une tournée vide");
            collecteurParCible.set(t.tourneeId, collecteur);
        }

        const [redistribution] = await tx<{ id: string }[]>`
            INSERT INTO redistribution (tournees_annulees, date_annulee, mode, cree_par, tournees_creees)
            VALUES (${idsAnnulees}::uuid[], ${dateAnnulee}::date, ${demande.mode}, ${demande.utilisateurId ?? null},
                    ${tourneesCreees}::uuid[])
            RETURNING id
        `;
        const rid = redistribution.id;
        let ajoutes = 0;
        let deplaces = 0;

        for (const t of demande.tournees) {
            const date = dateParCible.get(t.tourneeId)!;
            const collecteur = collecteurParCible.get(t.tourneeId)!;
            for (let i = 0; i < t.clientIds.length; i++) {
                const clientId = t.clientIds[i];
                const avant = actuelle.get(`${date}|${clientId}`);
                if (avant) {
                    const memeTournee = avant.tournee_id === t.tourneeId;
                    if (memeTournee && avant.tournee_entreprise_index === i) continue;
                    await tx`
                        INSERT INTO redistribution_mouvement
                            (redistribution_id, type, entreprise, tournee_avant, index_avant, collecteur_avant, tournee_apres, index_apres)
                        VALUES (${rid}, 'deplacement', ${clientId}, ${avant.tournee_id}, ${avant.tournee_entreprise_index},
                                ${avant.collecteur_id}, ${t.tourneeId}, ${i})
                    `;
                    await tx`
                        UPDATE tourneeentreprise
                        SET tournee_id = ${t.tourneeId}::uuid,
                            collecteur_id = ${collecteur}::uuid,
                            tournee_entreprise_index = ${i},
                            index_avant_redistribution = COALESCE(index_avant_redistribution, ${avant.tournee_entreprise_index}),
                            tournee_id_origine = CASE WHEN ${memeTournee}::boolean THEN tournee_id_origine
                                                      ELSE COALESCE(tournee_id_origine, ${avant.tournee_id}::uuid) END
                        WHERE tournee_id = ${avant.tournee_id}::uuid AND entreprise = ${clientId}::uuid
                    `;
                    deplaces++;
                } else {
                    const source = annulee.get(clientId)!;
                    const note = noteRedistribution(dateAnnulee);
                    const commentaire = source.commentaire_gestionnaire?.trim()
                        ? `${source.commentaire_gestionnaire.trim()}\n${note}` : note;
                    await tx`
                        INSERT INTO tourneeentreprise (
                            tournee_id, entreprise, tournee_entreprise_index, date, collecteur_id,
                            commentaire_gestionnaire, nb_seaux_effectif_5l, nb_seaux_effectif_22l, nb_seaux_effectif_120l,
                            tournee_id_origine, redistribution_id
                        ) VALUES (
                            ${t.tourneeId}::uuid, ${clientId}::uuid, ${i}, ${date}::date, ${collecteur}::uuid,
                            ${commentaire}, -1, -1, -1, ${source.tournee_id}::uuid, ${rid}::uuid
                        )
                    `;
                    await tx`
                        INSERT INTO redistribution_mouvement
                            (redistribution_id, type, entreprise, tournee_avant, tournee_apres, index_apres)
                        VALUES (${rid}, 'ajout', ${clientId}, ${source.tournee_id}, ${t.tourneeId}, ${i})
                    `;
                    ajoutes++;
                }
            }
            await tx`
                UPDATE tournee SET
                    nombre_arrets = ${t.clientIds.length},
                    duree_estimee_minutes = COALESCE(${t.dureeMinutes ?? null}::int, duree_estimee_minutes),
                    distance_estimee_km = COALESCE(${t.distanceKm ?? null}::numeric, distance_estimee_km)
                WHERE tournee_id = ${t.tourneeId}::uuid
            `;
        }

        await tx`UPDATE tournee SET redistribution_validee = TRUE WHERE tournee_id = ANY(${idsAnnulees}::uuid[])`;
        return { redistributionId: rid, ajoutes, deplaces };
    });
}

/** Annule une redistribution validée, tant que les collectes concernées ne sont pas passées */
export async function annulerRedistribution(
    sql: Sql, redistributionId: string, aujourdhui: string, utilisateurId?: number | null,
): Promise<{ retires: number; remis: number }> {
    return sql.begin(async (tx) => {
        const [r] = await tx<{ id: string; tournees_annulees: string[]; tournees_creees: string[]; annulee_le: Date | null }[]>`
            SELECT id, tournees_annulees, tournees_creees, annulee_le FROM redistribution WHERE id = ${redistributionId}::uuid FOR UPDATE
        `;
        if (!r) throw new ErreurEnregistrement("Redistribution introuvable", 404);
        if (r.annulee_le) throw new ErreurEnregistrement("Cette redistribution a déjà été annulée", 409);

        const mouvements = await tx<{
            id: number; type: string; entreprise: string; tournee_avant: string | null; index_avant: number | null;
            collecteur_avant: string | null; tournee_apres: string;
        }[]>`
            SELECT id, type, entreprise, tournee_avant, index_avant, collecteur_avant, tournee_apres
            FROM redistribution_mouvement WHERE redistribution_id = ${redistributionId}::uuid ORDER BY id DESC
        `;
        const [{ premiere }] = await tx<{ premiere: string | null }[]>`
            SELECT TO_CHAR(MIN(t.date), 'YYYY-MM-DD') AS premiere FROM tournee t
            WHERE t.tournee_id = ANY(${mouvements.map((m) => m.tournee_apres)}::uuid[])
        `;
        if (premiere && premiere < aujourdhui) {
            throw new ErreurEnregistrement("Les collectes concernées ont déjà commencé : retour arrière impossible", 409);
        }

        let retires = 0;
        let remis = 0;
        for (const m of mouvements) {
            if (m.type === "ajout") {
                await tx`
                    DELETE FROM tourneeentreprise
                    WHERE tournee_id = ${m.tournee_apres}::uuid AND entreprise = ${m.entreprise}::uuid
                      AND redistribution_id = ${redistributionId}::uuid
                `;
                retires++;
            } else {
                await tx`
                    UPDATE tourneeentreprise
                    SET tournee_id = ${m.tournee_avant}::uuid,
                        tournee_entreprise_index = ${m.index_avant},
                        collecteur_id = COALESCE(${m.collecteur_avant}::uuid, collecteur_id),
                        index_avant_redistribution = NULL,
                        tournee_id_origine = CASE WHEN tournee_id_origine = ${m.tournee_avant}::uuid THEN NULL ELSE tournee_id_origine END
                    WHERE tournee_id = ${m.tournee_apres}::uuid AND entreprise = ${m.entreprise}::uuid
                `;
                remis++;
            }
        }
        // Tournées exceptionnelles créées par cette redistribution : supprimées si elles sont vides
        await tx`
            DELETE FROM tournee t
            WHERE t.tournee_id = ANY(${r.tournees_creees}::uuid[])
              AND NOT EXISTS (SELECT 1 FROM tourneeentreprise te WHERE te.tournee_id = t.tournee_id)
        `;
        await tx`UPDATE tournee SET redistribution_validee = FALSE WHERE tournee_id = ANY(${r.tournees_annulees}::uuid[])`;
        await tx`
            UPDATE redistribution SET annulee_le = now(), annulee_par = ${utilisateurId ?? null}
            WHERE id = ${redistributionId}::uuid
        `;
        return { retires, remis };
    });
}
