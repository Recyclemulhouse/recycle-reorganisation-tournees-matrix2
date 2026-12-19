// Moteur de proposition : replace les clients d'une ou plusieurs tournées annulées
// sur les tournées des jours candidats, vague par vague (J±1 puis J±2).
import {
    construireProbleme, creneauxDuJour, SECONDES_PAR_JOUR, type ProblemeConstruit,
} from "./probleme";
import {
    PARAMETRES_PAR_DEFAUT,
    type AppelVroom, type ArretPropose, type ClientDejaPrevu, type ClientNonPlace,
    type DemandeProposition, type ParametresMoteur, type Proposition, type TourneeMoteur, ID_TOURNEE_EXCEPTIONNELLE,
    type TourneeProposee, type VroomSolution,
} from "./types";

export class ErreurVroom extends Error {
    constructor(message: string, readonly code: number) {
        super(message);
        this.name = "ErreurVroom";
    }
}

function verifier(solution: VroomSolution): VroomSolution {
    if (solution.code !== 0) {
        throw new ErreurVroom(solution.error ?? `VROOM a renvoyé le code ${solution.code}`, solution.code);
    }
    return solution;
}

interface Resolution {
    construit: ProblemeConstruit;
    solution: VroomSolution;
    sansCreneau: Set<string>;
}

/**
 * Résout une vague en trois temps :
 * 1. mesure des tournées actuelles seules (chacune avec toute la journée), pour connaître leur durée
 *    et repérer les clients dont le planning actuel ne respecte pas les horaires ;
 * 2. découpage de la journée de chaque collecteur selon ces durées ;
 * 3. résolution avec les clients à replacer.
 */
async function resoudreVague(
    demande: DemandeProposition, jours: string[], clientsAReplacer: string[],
    tournees: TourneeMoteur[], p: ParametresMoteur, vroom: AppelVroom,
    joursPreferes?: Map<string, Set<string>>,
): Promise<Resolution> {
    const sansCreneau = new Set<string>();
    const base = { mode: "insertion" as const, jours, tournees, clients: demande.clients, parametres: p };

    // 1. Mesure
    const dureesMesurees: Record<string, number> = {};
    for (let essai = 0; essai < 2; essai++) {
        const mesure = construireProbleme({ ...base, clientsAReplacer: [], sansCreneau, journeeEntiere: true });
        if (mesure.probleme.jobs.length === 0) break;
        const sol = verifier(await vroom(mesure.probleme));
        const nonPlaces = (sol.unassigned ?? []).map((u) => mesure.jobs.get(u.id)!.clientId);
        for (const r of sol.routes ?? []) dureesMesurees[mesure.vehicules.get(r.vehicle)!] = r.duration + r.service;
        if (nonPlaces.length === 0) break;
        nonPlaces.forEach((id) => sansCreneau.add(id));
    }

    // 2 et 3. Résolution avec les clients à replacer
    const construit = construireProbleme({
        ...base, mode: demande.mode, clientsAReplacer, sansCreneau, dureesMesurees, joursPreferes,
    });
    if (construit.probleme.vehicles.length === 0) {
        return { construit, solution: { code: 0, routes: [], unassigned: [] }, sansCreneau };
    }
    const solution = verifier(await vroom(construit.probleme));
    return { construit, solution, sansCreneau };
}

const UN_JOUR_MS = 86_400_000;
const ecartJours = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / UN_JOUR_MS;

/**
 * Règle « jour le plus éloigné » : pour un client qui a d'autres passages dans les jours proches,
 * on ne garde que les jours de la vague les plus éloignés de ces passages.
 */
export function calculerJoursPreferes(
    clientIds: string[], jours: string[], autresPassages: Record<string, string[]> = {},
): Map<string, Set<string>> {
    const res = new Map<string, Set<string>>();
    for (const id of clientIds) {
        const autres = (autresPassages[id] ?? []).filter((d) => !jours.includes(d));
        if (autres.length === 0 || jours.length < 2) continue;
        const ecart = (d: string) => Math.min(...autres.map((a) => ecartJours(a, d)));
        const max = Math.max(...jours.map(ecart));
        const meilleurs = jours.filter((d) => ecart(d) === max);
        if (meilleurs.length < jours.length) res.set(id, new Set(meilleurs));
    }
    return res;
}

function horsCreneau(demande: DemandeProposition, clientId: string, date: string, arrivee: number, p: ParametresMoteur): boolean {
    const c = demande.clients[clientId];
    if (!c || c.creneauxParDate[date] === undefined) return false;
    const cr = creneauxDuJour(c, date, p);
    if (!cr) return true;
    return !cr.some(([a, b]) => arrivee >= a && arrivee <= b);
}

export async function proposerRedistribution(demandeInitiale: DemandeProposition, vroom: AppelVroom): Promise<Proposition> {
    // Copie : les vagues modifient les listes de clients des tournées
    const demande: DemandeProposition = {
        ...demandeInitiale,
        tournees: demandeInitiale.tournees.map((t) => ({ ...t, clientIds: [...t.clientIds] })),
    };
    const p: ParametresMoteur = { ...PARAMETRES_PAR_DEFAUT, ...demande.parametres };
    const avertissements: string[] = [];
    const tourneesParId = new Map(demande.tournees.map((t) => [t.id, t]));

    // 1. Clients déjà prévus un jour de la première vague : on ne double pas le passage
    const joursVague1 = new Set(demande.vagues[0] ?? []);
    const dejaPrevus: ClientDejaPrevu[] = [];
    let restants: string[] = [];
    for (const clientId of Array.from(new Set(demande.clientsAReplacer))) {
        const tournee = demande.tournees
            .filter((t) => joursVague1.has(t.date))
            .find((t) => t.clientIds.includes(clientId));
        if (tournee) {
            dejaPrevus.push({ clientId, nom: demande.clients[clientId]?.nom ?? "Client", date: tournee.date, tourneeId: tournee.id });
        } else if (demande.clients[clientId]) {
            restants.push(clientId);
        } else {
            avertissements.push(`Client ${clientId} introuvable ou sans coordonnées : non replacé.`);
        }
    }

    // 2. Vagues successives
    const resultats = new Map<string, TourneeProposee>();
    const fermesPartout = new Set<string>();
    for (const jours of demande.vagues) {
        if (restants.length === 0) break;
        const tournees = demande.tournees.filter((t) => jours.includes(t.date));
        if (tournees.length === 0) continue;
        const joursOuverts = jours.filter((d) => tournees.some((t) => t.date === d));
        const joursPreferes = calculerJoursPreferes(restants, joursOuverts, demande.autresPassages);
        let resolution = await resoudreVague(demande, jours, restants, tournees, p, vroom, joursPreferes);
        if (joursPreferes.size > 0) {
            const bloques = (resolution.solution.unassigned ?? [])
                .map((u) => resolution.construit.jobs.get(u.id))
                .filter((j) => j?.isNew && joursPreferes.has(j.clientId));
            if (bloques.length > 0) {
                // Le jour le plus éloigné est plein : on autorise les autres jours de la vague
                const sansPreference = await resoudreVague(demande, jours, restants, tournees, p, vroom);
                const nbPlaces = (r: Resolution) => r.construit.probleme.jobs.length - (r.solution.unassigned ?? []).length;
                if (nbPlaces(sansPreference) > nbPlaces(resolution)) {
                    resolution = sansPreference;
                    avertissements.push(`${bloques.length} client(s) n'ont pas pu aller sur le jour le plus éloigné de leur autre passage : placés sur un autre jour.`);
                }
            }
        }
        const { construit, solution, sansCreneau } = resolution;
        sansCreneau.forEach((id) => avertissements.push(
            `${demande.clients[id]?.nom ?? id} : le planning actuel ne respecte pas ses horaires d'ouverture, ils ont été ignorés pour ce client.`,
        ));
        construit.fermes.forEach((id) => fermesPartout.add(id));

        for (const route of solution.routes ?? []) {
            const tourneeId = construit.vehicules.get(route.vehicle)!;
            const t = tourneesParId.get(tourneeId)!;
            const k = jours.indexOf(t.date);
            const decalage = k * SECONDES_PAR_JOUR;
            const arrets: ArretPropose[] = [];
            for (const step of route.steps) {
                if (step.type !== "job" || step.id === undefined) continue;
                const job = construit.jobs.get(step.id)!;
                const c = demande.clients[job.clientId];
                const arrivee = step.arrival - decalage;
                arrets.push({
                    clientId: job.clientId, nom: c.nom, seaux: c.seaux, lat: c.lat, lng: c.lng,
                    isNew: job.isNew,
                    tourneeOrigine: job.isNew ? (demande.origineParClient[job.clientId] ?? null) : job.tourneeActuelle,
                    arrivee,
                    horsCreneau: horsCreneau(demande, job.clientId, t.date, arrivee, p),
                });
            }
            const debut = route.steps[0]?.arrival - decalage;
            const fin = route.steps[route.steps.length - 1]?.arrival - decalage;
            resultats.set(tourneeId, {
                tourneeId, date: t.date, index: t.index, collecteurId: t.collecteurId, collecteurNom: t.collecteurNom,
                arrets,
                seaux: arrets.reduce((s, a) => s + Math.max(1, a.seaux), 0),
                dureeMinutes: Math.round((fin - debut) / 60),
                distanceKm: Math.round((route.distance ?? 0) / 100) / 10,
                debut, fin,
            });
        }
        // Un client déjà prévu ne doit jamais disparaître : s'il n'a pas trouvé de place,
        // on le remet à la fin de sa tournée actuelle et on le signale.
        for (const u of solution.unassigned ?? []) {
            const job = construit.jobs.get(u.id);
            if (!job || job.isNew || !job.tourneeActuelle) continue;
            const t = tourneesParId.get(job.tourneeActuelle)!;
            const c = demande.clients[job.clientId];
            const r = resultats.get(t.id) ?? {
                tourneeId: t.id, date: t.date, index: t.index, collecteurId: t.collecteurId,
                collecteurNom: t.collecteurNom, arrets: [], seaux: 0, dureeMinutes: 0, distanceKm: 0, debut: 0, fin: 0,
            };
            r.arrets.push({
                clientId: c.id, nom: c.nom, seaux: c.seaux, lat: c.lat, lng: c.lng, isNew: false,
                tourneeOrigine: t.id, arrivee: r.fin, horsCreneau: true,
            });
            r.seaux += Math.max(1, c.seaux);
            resultats.set(t.id, r);
            avertissements.push(`${c.nom} (déjà prévu le ${t.date}) ne tient plus dans la journée : laissé à la fin de sa tournée, à vérifier.`);
        }

        // Clients prévus sans coordonnées (ou archivés) : VROOM ne peut pas les traiter,
        // on les garde à la fin de leur tournée pour ne jamais les perdre.
        for (const t of tournees) {
            const inconnus = t.clientIds.filter((id) => !demande.clients[id]);
            if (inconnus.length === 0) continue;
            const r = resultats.get(t.id) ?? {
                tourneeId: t.id, date: t.date, index: t.index, collecteurId: t.collecteurId,
                collecteurNom: t.collecteurNom, arrets: [], seaux: 0, dureeMinutes: 0, distanceKm: 0, debut: 0, fin: 0,
            };
            for (const id of inconnus) {
                r.arrets.push({
                    clientId: id, nom: "Client sans coordonnées", seaux: 0, lat: 0, lng: 0, isNew: false,
                    tourneeOrigine: t.id, arrivee: r.fin, horsCreneau: false, nonCalcule: true,
                });
            }
            resultats.set(t.id, r);
            avertissements.push(`${inconnus.length} client(s) sans coordonnées GPS dans la tournée ${t.index} du ${t.date} : laissés en fin de tournée, non calculés.`);
        }

        // Tournées sans aucun arrêt dans la solution : on les garde visibles, vides
        for (const t of tournees) {
            if (!resultats.has(t.id)) {
                resultats.set(t.id, {
                    tourneeId: t.id, date: t.date, index: t.index, collecteurId: t.collecteurId,
                    collecteurNom: t.collecteurNom, arrets: [], seaux: 0, dureeMinutes: 0, distanceKm: 0, debut: 0, fin: 0,
                });
            }
        }

        const nonPlacesIci = new Set(
            (solution.unassigned ?? []).map((u) => construit.jobs.get(u.id)).filter((j) => j?.isNew).map((j) => j!.clientId),
        );
        construit.fermes.forEach((id) => nonPlacesIci.add(id));
        restants = restants.filter((id) => nonPlacesIci.has(id));

        // Les clients placés font désormais partie des tournées pour la vague suivante
        for (const t of tournees) {
            const r = resultats.get(t.id)!;
            t.clientIds = r.arrets.map((a) => a.clientId);
        }
    }

    // 3. Tournée exceptionnelle pour ceux qui restent
    if (restants.length > 0 && demande.exceptionnelle) {
        const ex = demande.exceptionnelle;
        const tournee: TourneeMoteur = {
            id: ID_TOURNEE_EXCEPTIONNELLE, date: ex.date, index: 99,
            collecteurId: ex.collecteurId, collecteurNom: ex.collecteurNom, clientIds: [],
        };
        tourneesParId.set(tournee.id, tournee);
        const construit = construireProbleme({
            mode: "insertion", jours: [ex.date], tournees: [tournee], clientsAReplacer: restants,
            clients: demande.clients, parametres: p, journeeEntiere: true,
        });
        if (construit.probleme.jobs.length > 0) {
            const solution = verifier(await vroom(construit.probleme));
            const route = solution.routes?.[0];
            if (route) {
                const arrets: ArretPropose[] = route.steps
                    .filter((s) => s.type === "job" && s.id !== undefined)
                    .map((s) => {
                        const job = construit.jobs.get(s.id!)!;
                        const c = demande.clients[job.clientId];
                        return {
                            clientId: c.id, nom: c.nom, seaux: c.seaux, lat: c.lat, lng: c.lng, isNew: true,
                            tourneeOrigine: demande.origineParClient[c.id] ?? null, arrivee: s.arrival,
                            horsCreneau: horsCreneau(demande, c.id, ex.date, s.arrival, p),
                        };
                    });
                const debut = route.steps[0].arrival;
                const fin = route.steps[route.steps.length - 1].arrival;
                resultats.set(tournee.id, {
                    tourneeId: tournee.id, exceptionnelle: true, date: ex.date, index: tournee.index,
                    collecteurId: ex.collecteurId, collecteurNom: ex.collecteurNom, arrets,
                    seaux: arrets.reduce((s, a) => s + Math.max(1, a.seaux), 0),
                    dureeMinutes: Math.round((fin - debut) / 60), distanceKm: Math.round((route.distance ?? 0) / 100) / 10,
                    debut, fin,
                });
                const places = new Set(arrets.map((a) => a.clientId));
                restants = restants.filter((id) => !places.has(id));
            }
        }
    }

    const nonPlaces: ClientNonPlace[] = restants.map((clientId) => {
        const c = demande.clients[clientId];
        const joursCandidats = demande.vagues.flat();
        const aucuneTournee = !demande.tournees.some((t) => joursCandidats.includes(t.date));
        return {
            clientId, nom: c.nom, seaux: c.seaux,
            raison: aucuneTournee ? "aucune_tournee" : fermesPartout.has(clientId) && joursCandidats.every((d) => creneauxDuJour(c, d, p) === null)
                ? "ferme_les_jours_candidats" : "capacite_ou_horaires",
        };
    });

    const tournees = Array.from(resultats.values()).sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index);
    return { mode: demande.mode, tournees, nonPlaces, dejaPrevus, avertissements };
}
