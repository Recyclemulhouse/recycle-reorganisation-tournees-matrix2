import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";
import type { PropositionRequest, PropositionResponse } from "@/types/redistribution";
import { evaluerTournee } from "@/lib/redistribution/procedureEvaluation";
import type { ArretPE, ResultatPE } from "@/lib/redistribution/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });
const DEPOT = { lat: 47.7620, lng: 7.3594 };

const TEMPS_SERVICE_DEFAUT = 15 * 60;

const JOURS_FR: Record<string, number> = {
    dimanche: 0, lundi: 1, mardi: 2, mercredi: 3,
    jeudi: 4, vendredi: 5, samedi: 6,
};
const JOURS_INDEX_TO_FR = Object.fromEntries(
    Object.entries(JOURS_FR).map(([k, v]) => [v, k])
);

type ClientRow = {
    entreprise: string;
    raison_sociale: string | null;
    adresse_lat: number | null;
    adresse_lng: number | null;
    nb_seaux_theorique_5l: number | null;
    nb_seaux_theorique_22l: number | null;
    nb_seaux_theorique_120l: number | null;
};

type DispoRow = {
    entreprise: string;
    jour: string;
    matin_debut: string | null;
    matin_fin: string | null;
    apresmidi_debut: string | null;
    apresmidi_fin: string | null;
};

type VroomStep = { type: string; id?: number; arrival?: number };
type VroomRoute = {
    vehicle: number;
    steps: VroomStep[];
    duration?: number;
    distance?: number;
};
type VroomResponse = {
    routes?: VroomRoute[];
    unassigned?: Array<{ id: number }>;
};

type StatutPE = "REALISABLE" | "IRREALISABLE";

type ClientResult = {
    id: string;
    nom: string;
    seaux: number;
    isNew: boolean;
    lat?: number;
    lng?: number;
    statutPE?: StatutPE;
    margeSecondes?: number;
};

function timeToSeconds(t: string | null): number | null {
    if (!t) return null;
    const parts = t.split(":").map(Number);
    if (parts.length < 2) return null;
    return parts[0] * 3600 + parts[1] * 60 + (parts[2] ?? 0);
}

function getJourFr(date: Date): string {
    return JOURS_INDEX_TO_FR[date.getDay()] ?? "lundi";
}

function getFenetreOuverture(
    dispo: DispoRow,
    heureArrivee: number
): { debut: number; fin: number } | null {
    const matinDebut = timeToSeconds(dispo.matin_debut);
    const matinFin   = timeToSeconds(dispo.matin_fin);
    const apremDebut = timeToSeconds(dispo.apresmidi_debut);
    const apremFin   = timeToSeconds(dispo.apresmidi_fin);

    if (matinDebut !== null && matinFin !== null && heureArrivee <= matinFin) {
        return { debut: matinDebut, fin: matinFin };
    }
    if (apremDebut !== null && apremFin !== null) {
        return { debut: apremDebut, fin: apremFin };
    }
    if (matinDebut !== null && matinFin !== null) {
        return { debut: matinDebut, fin: matinFin };
    }
    return null;
}

/**
 * @swagger
 * /api/redistribution/proposer:
 *   post:
 *     tags: [Redistribution]
 *     summary: Optimisation VROOM — propose une redistribution avec évaluation PE
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [clientIds, tourneesDisponibles]
 *             properties:
 *               clientIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: uuid
 *               tourneesDisponibles:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id: { type: string, format: uuid }
 *                     collecteurNom: { type: string }
 *                     capaciteRestante: { type: integer }
 *                     date: { type: string, format: date }
 *               clientsInitiaux:
 *                 type: object
 *               horizon:
 *                 type: string
 *                 enum: [J-1, J+1, J+2]
 *                 default: J+1
 *     responses:
 *       200:
 *         description: Proposition VROOM optimisée + évaluation PE par tournée
 *       400:
 *         description: Paramètres manquants
 *       422:
 *         description: Aucun client éligible
 *       500:
 *         description: Erreur VROOM ou base de données
 */

export async function POST(request: NextRequest) {
    try {
        const body = (await request.json()) as PropositionRequest;
        const { clientIds, tourneesDisponibles, clientsInitiaux = {}, horizon = "J+1" } = body;

        if (!clientIds?.length || !tourneesDisponibles?.length) {
            return NextResponse.json(
                { success: false, tournees: {}, unassigned: [], error: "Parametres manquants" } satisfies PropositionResponse,
                { status: 400 }
            );
        }

        // ── 1. Set des clients redistribués (isNew) ───────────────────────────────
        const newClientIds = new Set<string>(clientIds);

        // ── 2. Collecter TOUS les IDs (historiques + new) ─────────────────────────
        const historiquesIds = new Set<string>();
        Object.values(clientsInitiaux).forEach((clients) => {
            clients.forEach((c) => historiquesIds.add(c.id));
        });
        const tousLesIds = [...new Set([...Array.from(newClientIds), ...Array.from(historiquesIds)])];

        // ── 3. Fetch données entreprises ──────────────────────────────────────────
        const rows = await sql`
            SELECT entreprise, raison_sociale, adresse_lat, adresse_lng,
                   nb_seaux_theorique_5l, nb_seaux_theorique_22l, nb_seaux_theorique_120l
            FROM entreprise
            WHERE entreprise = ANY(${tousLesIds}::uuid[])
              AND archived = FALSE
              AND adresse_lat IS NOT NULL
              AND adresse_lng IS NOT NULL
              AND adresse_lat <> 0
              AND adresse_lng <> 0
        ` as unknown as ClientRow[];

        if (rows.length === 0) {
            return NextResponse.json(
                { success: false, tournees: {}, unassigned: [], error: "Aucun client eligible" } satisfies PropositionResponse,
                { status: 422 }
            );
        }

        const rowMap = new Map<string, ClientRow>();
        rows.forEach((r) => rowMap.set(r.entreprise, r));

        // ── 4. Disponibilités pour la PE ──────────────────────────────────────────
        const dateStr = tourneesDisponibles[0]?.date ?? null;
        let dateCible = dateStr ? new Date(dateStr) : new Date();

        if (horizon === "J-1") {
            dateCible.setDate(dateCible.getDate() - 1);
        } else if (horizon === "J+2") {
            dateCible.setDate(dateCible.getDate() + 1);
        }

        const jourFr = getJourFr(dateCible);

        const dispos = await sql`
            SELECT entreprise, jour, matin_debut, matin_fin, apresmidi_debut, apresmidi_fin
            FROM disponibilites
            WHERE entreprise = ANY(${tousLesIds}::uuid[])
              AND jour = ${jourFr}
              AND current = true
        ` as unknown as DispoRow[];

        const dispoMap = new Map<string, DispoRow>();
        dispos.forEach((d) => dispoMap.set(d.entreprise, d));

        // ── 5. Construire les jobs VROOM ──────────────────────────────────────────
        let jobIndex = 1;
        const jobIdToEntrepriseId = new Map<number, string>();
        const allJobs: object[] = [];

        for (const id of Array.from(newClientIds)) {
            const row = rowMap.get(id);
            if (!row) continue;
            const seaux =
                (row.nb_seaux_theorique_5l ?? 0) +
                (row.nb_seaux_theorique_22l ?? 0) +
                (row.nb_seaux_theorique_120l ?? 0);
            allJobs.push({
                id: jobIndex,
                description: row.raison_sociale ?? "Entreprise",
                location: [Number(row.adresse_lng), Number(row.adresse_lat)],
                amount: [Math.max(1, seaux)],
            });
            jobIdToEntrepriseId.set(jobIndex, id);
            jobIndex++;
        }

        const historiquesParTournee = new Map<string, number[]>();
        for (const [tourneeId, clients] of Object.entries(clientsInitiaux)) {
            const jobIds: number[] = [];
            for (const c of clients) {
                const row = rowMap.get(c.id);
                if (!row) continue;
                const seaux =
                    (row.nb_seaux_theorique_5l ?? 0) +
                    (row.nb_seaux_theorique_22l ?? 0) +
                    (row.nb_seaux_theorique_120l ?? 0);
                allJobs.push({
                    id: jobIndex,
                    description: row.raison_sociale ?? "Entreprise",
                    location: [Number(row.adresse_lng), Number(row.adresse_lat)],
                    amount: [Math.max(1, seaux)],
                });
                jobIdToEntrepriseId.set(jobIndex, c.id);
                jobIds.push(jobIndex);
                jobIndex++;
            }
            historiquesParTournee.set(tourneeId, jobIds);
        }

        if (allJobs.length === 0) {
            return NextResponse.json(
                { success: false, tournees: {}, unassigned: [], error: "Aucun client eligible" } satisfies PropositionResponse,
                { status: 422 }
            );
        }

        // ── 6. Véhicules ──────────────────────────────────────────────────────────
        const nbTournees = tourneesDisponibles.length;

        const vehicles = tourneesDisponibles.map((tournee, index) => ({
            id: index,
            description: tournee.collecteurNom,
            start: [DEPOT.lng, DEPOT.lat],
            end:   [DEPOT.lng, DEPOT.lat],
            capacity: [tournee.capaciteVehicule],
            time_window: [28800, 57600], // 8h00 - 16h00
        }));

        // ── 7. Appel VROOM ────────────────────────────────────────────────────────
        const vroomUrl = process.env.VROOM_URL || "http://localhost:3002";
        let vroomData  = await callVroom(vroomUrl, allJobs, vehicles);

        if ((vroomData.unassigned ?? []).length > 0 && nbTournees > 1) {
            const vehiclesSansPlafond = tourneesDisponibles.map((t, i) => ({
                id: i, description: t.collecteurNom,
                start: [DEPOT.lng, DEPOT.lat], end: [DEPOT.lng, DEPOT.lat],
                capacity: [t.capaciteVehicule],
                time_window: [28800, 57600],
            }));
            const vroomData2 = await callVroom(vroomUrl, allJobs, vehiclesSansPlafond);
            if ((vroomData2.unassigned ?? []).length === 0) vroomData = vroomData2;
        }

        // ── 8. Construction résultat + PE ─────────────────────────────────────────
        const indexToTourneeId = new Map<number, string>();
        tourneesDisponibles.forEach((t, i) => indexToTourneeId.set(i, t.id));

        const tournees: Record<string, ClientResult[]> = {};
        tourneesDisponibles.forEach((t) => { tournees[t.id] = []; });

        const dureeParTournee:    Record<string, number> = {};
        const distanceParTournee: Record<string, number> = {};
        const peParTournee:       Record<string, ResultatPE> = {};

        for (const route of vroomData.routes ?? []) {
            const tourneeId = indexToTourneeId.get(route.vehicle);
            if (!tourneeId) continue;

            if (route.duration !== undefined) {
                dureeParTournee[tourneeId] = Math.round(route.duration / 60);
            }
            if (route.distance !== undefined) {
                distanceParTournee[tourneeId] = Math.round(route.distance / 100) / 10;
            }

            const jobSteps = route.steps.filter(
                (s) => s.type === "job" && typeof s.id === "number"
            );

            const arretsAvecDispo: ArretPE[] = [];
            const arretsMap = new Map<number, { entrepriseId: string; arrival: number }>();

            jobSteps.forEach((step) => {
                const entrepriseId = jobIdToEntrepriseId.get(step.id as number);
                const arrival      = step.arrival ?? 0;
                if (!entrepriseId) return;
                arretsMap.set(step.id as number, { entrepriseId, arrival });

                const dispo = dispoMap.get(entrepriseId);
                if (dispo) {
                    const fenetre = getFenetreOuverture(dispo, arrival);
                    if (fenetre) {
                        arretsAvecDispo.push({
                            id: step.id as number,
                            nom: rowMap.get(entrepriseId)?.raison_sociale ?? "Entreprise",
                            heureArrivee: arrival,
                            ouvertureDebut: fenetre.debut,
                            ouvertureFin: fenetre.fin,
                            tempsService: TEMPS_SERVICE_DEFAUT,
                            waitingTime: 0,
                        });
                    }
                }
            });

            // PE binaire — REALISABLE ou IRREALISABLE pour chaque arrêt évalué
            const peResultats = new Map<number, { statut: StatutPE; marge: number }>();
            if (arretsAvecDispo.length > 0) {
                try {
                    const resultatPE = evaluerTournee(arretsAvecDispo);
                    peParTournee[tourneeId] = resultatPE;
                    resultatPE.arretsARisque.forEach((a) => {
                        peResultats.set(a.id, { statut: a.statut, marge: a.margeSecondes });
                    });
                    arretsAvecDispo.forEach((a) => {
                        if (!peResultats.has(a.id)) {
                            peResultats.set(a.id, { statut: "REALISABLE", marge: 0 });
                        }
                    });
                } catch (err) {
                    console.error(`[PE] Erreur évaluation tournée ${tourneeId}:`, err);
                }
            }

            tournees[tourneeId] = jobSteps
                .map((step): ClientResult | null => {
                    const entry = arretsMap.get(step.id as number);
                    if (!entry) return null;
                    const { entrepriseId } = entry;
                    const row = rowMap.get(entrepriseId);
                    if (!row) return null;
                    const seaux =
                        (row.nb_seaux_theorique_5l ?? 0) +
                        (row.nb_seaux_theorique_22l ?? 0) +
                        (row.nb_seaux_theorique_120l ?? 0);
                    const pe = peResultats.get(step.id as number);
                    return {
                        id: entrepriseId,
                        nom: row.raison_sociale ?? "Entreprise",
                        seaux,
                        isNew: newClientIds.has(entrepriseId),
                        lat: row.adresse_lat ?? undefined,
                        lng: row.adresse_lng ?? undefined,
                        statutPE:      pe?.statut,
                        margeSecondes: pe?.marge,
                    };
                })
                .filter((c): c is ClientResult => c !== null);
        }

        // ── 9. Clients non-assignés ───────────────────────────────────────────────
        const unassigned: ClientResult[] = (vroomData.unassigned ?? [])
            .map((u) => jobIdToEntrepriseId.get(u.id))
            .filter((id): id is string => id !== undefined && newClientIds.has(id))
            .map((id) => {
                const row = rowMap.get(id);
                if (!row) return null;
                const seaux =
                    (row.nb_seaux_theorique_5l ?? 0) +
                    (row.nb_seaux_theorique_22l ?? 0) +
                    (row.nb_seaux_theorique_120l ?? 0);
                return { id, nom: row.raison_sociale ?? "Entreprise", seaux, isNew: true };
            })
            .filter((c): c is ClientResult => c !== null);

        return NextResponse.json(
            { success: true, tournees, unassigned, dureeParTournee, distanceParTournee, peParTournee } satisfies PropositionResponse,
            { status: 200 }
        );

    } catch (error) {
        console.error("[API proposer]", error);
        return NextResponse.json(
            { success: false, tournees: {}, unassigned: [], error: "Erreur serveur" } satisfies PropositionResponse,
            { status: 500 }
        );
    }
}

async function callVroom(url: string, jobs: object[], vehicles: object[]): Promise<VroomResponse> {
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobs, vehicles }),
    });
    if (!res.ok) throw new Error(`VROOM error ${res.status}: ${await res.text()}`);
    return res.json();
}