// lib/redistribution/mocks.ts
// À remplacer par des appels API réels (REC-70, REC-71)

import type { Client, DatasetTournee, OptionPerimetre, OptionTournee, TourneesParVehicule, Vehicule } from "@/types/redistribution";
import { evaluerTournee } from "@/lib/redistribution/procedureEvaluation";
import type { ArretPE, ResultatPE } from "@/lib/redistribution/types";

export const VEHICULES: Vehicule[] = [
  { id: 1, nom: "Jumpy 1",    capacite: 100, couleur: "#2563eb", couleurClaire: "#dbeafe" },
  { id: 2, nom: "Jumpy 2",    capacite: 100, couleur: "#16a34a", couleurClaire: "#dcfce7" },
  { id: 3, nom: "Petit véh.", capacite: 50,  couleur: "#7c3aed", couleurClaire: "#ede9fe" },
];

export const BASE_TOURNEES: Record<number, Client[]> = {
  1: [
    { id: "r1", nom: "Boulangerie de la Paix", seaux: 8,  isNew: false },
    { id: "r2", nom: "La Baguette d'Argent",   seaux: 6,  isNew: false },
    { id: "r3", nom: "Le Nomadisme",            seaux: 12, isNew: false },
  ],
  2: [
    { id: "r6", nom: "Boulangerie du Centre",   seaux: 9,  isNew: false },
    { id: "r7", nom: "Le 4 de Cœur",           seaux: 5,  isNew: false },
    { id: "r8", nom: "Sushi Zen",               seaux: 11, isNew: false },
  ],
  3: [
    { id: "r10", nom: "La Filature",            seaux: 6,  isNew: false },
    { id: "r11", nom: "L'Artisan",             seaux: 4,  isNew: false },
  ],
};

export const DATASETS: Record<string, DatasetTournee> = {
  "martin-21": {
    label: "Lundi 21/04 — Collecteur Martin",
    clients: {
      clients: [
        { id: "c1", nom: "Le Moulin de Mulhouse", seaux: 8,  isNew: true },
        { id: "c2", nom: "Bistrot du Boucher",    seaux: 12, isNew: true },
      ],
      tournee: [
        { id: "c1", nom: "Le Moulin de Mulhouse", seaux: 8,  isNew: true },
        { id: "c2", nom: "Bistrot du Boucher",    seaux: 12, isNew: true },
        { id: "c3", nom: "Auberge du Zoo",        seaux: 6,  isNew: true },
        { id: "c4", nom: "Le Grand Chêne",        seaux: 10, isNew: true },
        { id: "c5", nom: "Brasserie L'Escale",   seaux: 7,  isNew: true },
      ],
      journee: [
        { id: "c1", nom: "Le Moulin de Mulhouse", seaux: 8,  isNew: true },
        { id: "c2", nom: "Bistrot du Boucher",    seaux: 12, isNew: true },
        { id: "c3", nom: "Auberge du Zoo",        seaux: 6,  isNew: true },
        { id: "c4", nom: "Le Grand Chêne",        seaux: 10, isNew: true },
        { id: "c5", nom: "Brasserie L'Escale",   seaux: 7,  isNew: true },
        { id: "c6", nom: "Le Taj Mahal",          seaux: 5,  isNew: true },
        { id: "c7", nom: "La Petite Alsace",      seaux: 9,  isNew: true },
      ],
    },
    repartition: {
      clients: { 1: ["c1","c2"], 2: [],           3: []      },
      tournee: { 1: ["c1","c2"], 2: ["c3","c4"],  3: ["c5"]  },
      journee: { 1: ["c1","c2","c6"], 2: ["c3","c4"], 3: ["c5","c7"] },
    },
  },
  "dubois-22": {
    label: "Mardi 22/04 — Collecteur Dubois",
    clients: {
      clients: [
        { id: "d1", nom: "Le Pressoir",          seaux: 10, isNew: true },
        { id: "d2", nom: "Café de la Gare",      seaux: 8,  isNew: true },
      ],
      tournee: [
        { id: "d1", nom: "Le Pressoir",          seaux: 10, isNew: true },
        { id: "d2", nom: "Café de la Gare",      seaux: 8,  isNew: true },
        { id: "d3", nom: "L'Olivier",            seaux: 6,  isNew: true },
        { id: "d4", nom: "Brasserie Alsacienne", seaux: 14, isNew: true },
      ],
      journee: [
        { id: "d1", nom: "Le Pressoir",          seaux: 10, isNew: true },
        { id: "d2", nom: "Café de la Gare",      seaux: 8,  isNew: true },
        { id: "d3", nom: "L'Olivier",            seaux: 6,  isNew: true },
        { id: "d4", nom: "Brasserie Alsacienne", seaux: 14, isNew: true },
        { id: "d5", nom: "Le Strasbourgeois",    seaux: 9,  isNew: true },
        { id: "d6", nom: "Winstub du Coin",      seaux: 7,  isNew: true },
      ],
    },
    repartition: {
      clients: { 1: ["d1"],       2: ["d2"],        3: []          },
      tournee: { 1: ["d1","d4"],  2: ["d2","d3"],   3: []          },
      journee: { 1: ["d1","d4"],  2: ["d2","d3"],   3: ["d5","d6"] },
    },
  },
  "martin-24": {
    label: "Jeudi 24/04 — Collecteur Martin",
    clients: {
      clients: [
        { id: "e1", nom: "Maison Engelmann", seaux: 7, isNew: true },
      ],
      tournee: [
        { id: "e1", nom: "Maison Engelmann",    seaux: 7,  isNew: true },
        { id: "e2", nom: "La Cantina",          seaux: 8,  isNew: true },
        { id: "e3", nom: "Le Nomad",            seaux: 5,  isNew: true },
      ],
      journee: [
        { id: "e1", nom: "Maison Engelmann",    seaux: 7,  isNew: true },
        { id: "e2", nom: "La Cantina",          seaux: 8,  isNew: true },
        { id: "e3", nom: "Le Nomad",            seaux: 5,  isNew: true },
        { id: "e4", nom: "Brasserie du Marché", seaux: 11, isNew: true },
        { id: "e5", nom: "L'Épi d'Or",         seaux: 6,  isNew: true },
      ],
    },
    repartition: {
      clients: { 1: ["e1"],      2: [],          3: []     },
      tournee: { 1: ["e1"],      2: ["e2"],      3: ["e3"] },
      journee: { 1: ["e1","e4"], 2: ["e2","e5"], 3: ["e3"] },
    },
  },
};

export const OPTIONS_TOURNEES: OptionTournee[] = [
  { key: "martin-21", label: "Tournée lundi 21/04 — Collecteur Martin" },
  { key: "dubois-22", label: "Tournée mardi 22/04 — Collecteur Dubois" },
  { key: "martin-24", label: "Tournée jeudi 24/04 — Collecteur Martin" },
];

export const OPTIONS_PERIMETRE: OptionPerimetre[] = [
  { key: "clients", label: "Client(s)",       icon: "👤", hint: "Sélection manuelle"         },
  { key: "tournee", label: "Tournée entière", icon: "🔄", hint: "Tous les clients"            },
  { key: "journee", label: "Journée entière", icon: "📅", hint: "Toutes les tournées du jour" },
  { key: "semaine", label: "Semaine entière", icon: "📆", hint: "Réorganisation complète"     },
];

export const JOURS = [
  { key: "lun", label: "Lun 21/04" },
  { key: "mar", label: "Mar 22/04" },
  { key: "mer", label: "Mer 23/04" },
  { key: "jeu", label: "Jeu 24/04" },
  { key: "ven", label: "Ven 25/04" },
];

// ── Construit les tournées depuis les mocks ───────────────────────────────────
// À remplacer par un appel à POST /api/redistribution/proposer
export function construireTournees(
    datasetKey: string,
    perimetre: string
): Record<number, Client[]> {
  const ds = DATASETS[datasetKey];
  const annules = ds.clients[perimetre] ?? [];
  const repartition = ds.repartition[perimetre] ?? { 1: [], 2: [], 3: [] };
  const parId = Object.fromEntries(annules.map((c) => [c.id, c]));

  return {
    1: [...BASE_TOURNEES[1], ...repartition[1].map((id) => ({ ...parId[id], isNew: true }))],
    2: [...BASE_TOURNEES[2], ...repartition[2].map((id) => ({ ...parId[id], isNew: true }))],
    3: [...BASE_TOURNEES[3], ...repartition[3].map((id) => ({ ...parId[id], isNew: true }))],
  };
}

// ── Horaires fictifs par client (secondes depuis minuit) ──────────────────────
// À remplacer par les vraies données BDD via REC-100
const HORAIRES_MOCK: Record<string, { ouvertureDebut: number; ouvertureFin: number }> = {
  r1:  { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  r2:  { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  r3:  { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  r6:  { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  r7:  { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  r8:  { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  r10: { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  r11: { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  c1: { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  c2: { ouvertureDebut: 8 * 3600, ouvertureFin: 9 * 3600 + 600 },
  c3: { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  c4: { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  c5: { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  c6: { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
  c7: { ouvertureDebut: 8 * 3600, ouvertureFin: 18 * 3600 },
};

const ARRIVEES_MOCK: Record<string, number> = {
  r1: 9 * 3600, r2: 10 * 3600, r3: 11 * 3600,
  r6: 9 * 3600, r7: 10 * 3600, r8: 11 * 3600,
  r10: 9 * 3600, r11: 10 * 3600,
  c1: 9 * 3600,
  c2: 9 * 3600,
  c3: 10 * 3600,
  c4: 11 * 3600,
  c5: 13 * 3600,
  c6: 14 * 3600,
  c7: 15 * 3600,
};

export function calculerPEMock(
    tournees: Record<number, Client[]>
): Record<number, ResultatPE | undefined> {
  const resultats: Record<number, ResultatPE | undefined> = {};

  for (const [vehiculeIdStr, clients] of Object.entries(tournees)) {
    const vehiculeId = Number(vehiculeIdStr);

    const arrets: ArretPE[] = clients
        .filter((c) => HORAIRES_MOCK[c.id] && ARRIVEES_MOCK[c.id] !== undefined)
        .map((c) => ({
          id: Number(c.id.replace(/\D/g, "")) || 0,
          nom: c.nom,
          heureArrivee: ARRIVEES_MOCK[c.id],
          ouvertureDebut: HORAIRES_MOCK[c.id].ouvertureDebut,
          ouvertureFin: HORAIRES_MOCK[c.id].ouvertureFin,
          tempsService: 600,
          waitingTime: 0,
        }));

    if (arrets.length === 0) {
      resultats[vehiculeId] = undefined;
      continue;
    }

    try {
      resultats[vehiculeId] = evaluerTournee(arrets);
    } catch {
      resultats[vehiculeId] = undefined;
    }
  }

  return resultats;
}

export function enrichirClientsAvecPE(
    tournees: Record<number, Client[]>,
    peParVehicule: Record<number, ResultatPE | undefined>
): Record<number, Client[]> {
  const enrichi: Record<number, Client[]> = {};

  for (const [vehiculeIdStr, clients] of Object.entries(tournees)) {
    const vehiculeId = Number(vehiculeIdStr);
    const pe = peParVehicule[vehiculeId];

    enrichi[vehiculeId] = clients.map((client) => {
      if (!pe) return client;
      const arretRisque = pe.arretsARisque.find((a) => a.nom === client.nom);
      return {
        ...client,
        statutPE: arretRisque?.statut ?? "REALISABLE",
        margeSecondes: arretRisque?.margeSecondes,
      };
    });
  }

  return enrichi;
}

export const TOURNEES_SEMAINE: Record<string, TourneesParVehicule> = {
  lun: {
    1: [
      { id: "r1",  nom: "Boulangerie de la Paix",  seaux: 8,  isNew: false },
      { id: "wl1", nom: "Le Moulin de Mulhouse",   seaux: 8,  isNew: true  },
      { id: "wl2", nom: "Bistrot du Boucher",      seaux: 12, isNew: true  },
    ],
    2: [
      { id: "r6",  nom: "Boulangerie du Centre",   seaux: 9,  isNew: false },
      { id: "wl3", nom: "Auberge du Zoo",          seaux: 6,  isNew: true  },
    ],
    3: [
      { id: "r10", nom: "La Filature",             seaux: 6,  isNew: false },
      { id: "wl4", nom: "Brasserie L'Escale",      seaux: 7,  isNew: true  },
    ],
  },
  mar: {
    1: [
      { id: "r2",  nom: "La Baguette d'Argent",    seaux: 6,  isNew: false },
      { id: "wm1", nom: "Le Pressoir",             seaux: 10, isNew: true  },
      { id: "wm2", nom: "Brasserie Alsacienne",    seaux: 14, isNew: true  },
    ],
    2: [
      { id: "r8",  nom: "Sushi Zen",               seaux: 11, isNew: false },
      { id: "wm3", nom: "Café de la Gare",         seaux: 8,  isNew: true  },
    ],
    3: [
      { id: "r11", nom: "L'Artisan",               seaux: 4,  isNew: false },
      { id: "wm4", nom: "Winstub du Coin",         seaux: 7,  isNew: true  },
    ],
  },
  mer: {
    1: [
      { id: "r3",  nom: "Le Nomadisme",            seaux: 12, isNew: false },
      { id: "wme1",nom: "Le Grand Chêne",          seaux: 10, isNew: true  },
    ],
    2: [
      { id: "r7",  nom: "Le 4 de Cœur",            seaux: 5,  isNew: false },
      { id: "wme2",nom: "Le Strasbourgeois",       seaux: 9,  isNew: true  },
    ],
    3: [
      { id: "r10", nom: "La Filature",             seaux: 6,  isNew: false },
      { id: "wme3",nom: "Le Taj Mahal",            seaux: 5,  isNew: true  },
    ],
  },
  jeu: {
    1: [
      { id: "r1",  nom: "Boulangerie de la Paix",  seaux: 8,  isNew: false },
      { id: "wj1", nom: "Maison Engelmann",        seaux: 7,  isNew: true  },
    ],
    2: [
      { id: "r6",  nom: "Boulangerie du Centre",   seaux: 9,  isNew: false },
      { id: "wj2", nom: "La Cantina",              seaux: 8,  isNew: true  },
    ],
    3: [
      { id: "r10", nom: "La Filature",             seaux: 6,  isNew: false },
      { id: "wj3", nom: "Le Nomad",                seaux: 5,  isNew: true  },
    ],
  },
  ven: {
    1: [
      { id: "r2",  nom: "La Baguette d'Argent",    seaux: 6,  isNew: false },
      { id: "wv1", nom: "Brasserie du Marché",     seaux: 11, isNew: true  },
    ],
    2: [
      { id: "r8",  nom: "Sushi Zen",               seaux: 11, isNew: false },
      { id: "wv2", nom: "L'Épi d'Or",             seaux: 6,  isNew: true  },
    ],
    3: [
      { id: "r11", nom: "L'Artisan",               seaux: 4,  isNew: false },
      { id: "wv3", nom: "La Petite Alsace",        seaux: 9,  isNew: true  },
    ],
  },
};