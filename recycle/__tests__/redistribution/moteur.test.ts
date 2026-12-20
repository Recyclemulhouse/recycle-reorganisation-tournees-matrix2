import { poidsSeaux } from '@/lib/redistribution/moteur/donnees';
import { construireProbleme, creneauxDuJour, fusionnerFenetres, plagesDeTravail } from '@/lib/redistribution/moteur/probleme';
import { proposerRedistribution, ErreurVroom, calculerJoursPreferes } from '@/lib/redistribution/moteur/moteur';
import { jourOuvreDecale, vaguesCandidates } from '@/lib/redistribution/moteur/jours';
import { PARAMETRES_PAR_DEFAUT, type ClientMoteur, type DemandeProposition, type TourneeMoteur, type VroomProbleme, type VroomSolution } from '@/lib/redistribution/moteur/types';

const P = PARAMETRES_PAR_DEFAUT;
const h = (x: number) => x * 3600;

function client(id: string, creneaux: Record<string, [number, number][]> = {}): ClientMoteur {
  return { id, nom: `Client ${id}`, seaux: 3, lat: 47.75, lng: 7.33, creneauxParDate: creneaux };
}
function tournee(id: string, date: string, index: number, clientIds: string[], collecteurId = 'c1'): TourneeMoteur {
  return { id, date, index, collecteurId, collecteurNom: 'Collecteur', clientIds };
}

describe('jours candidats', () => {
  it('saute le week-end', () => {
    expect(jourOuvreDecale('2026-03-13', 1)).toBe('2026-03-16'); // vendredi -> lundi
    expect(jourOuvreDecale('2026-03-16', -1)).toBe('2026-03-13');
  });
  it('saute Vendredi saint et lundi de Pâques (Alsace-Moselle)', () => {
    expect(jourOuvreDecale('2026-04-02', 1)).toBe('2026-04-07');
  });
  it('donne J-1/J+1 puis J-2/J+2 et exclut les jours passés', () => {
    expect(vaguesCandidates('2026-03-17', '2026-01-01')).toEqual([['2026-03-16', '2026-03-18'], ['2026-03-13', '2026-03-19']]);
    expect(vaguesCandidates('2026-03-17', '2026-03-17')).toEqual([['2026-03-18'], ['2026-03-19']]);
  });
});

describe('créneaux et journée', () => {
  it('fusionne les créneaux qui se chevauchent', () => {
    expect(fusionnerFenetres([[h(13), h(17)], [h(8), h(18)]])).toEqual([[h(8), h(18)]]);
    expect(fusionnerFenetres([[h(8), h(12)], [h(13), h(17)]])).toEqual([[h(8), h(12)], [h(13), h(17)]]);
  });
  it('découpe la journée d\'un collecteur en plages successives de 7h à 15h', () => {
    const plages = plagesDeTravail([tournee('a', '2026-03-18', 1, ['x']), tournee('b', '2026-03-18', 2, ['y'])], P,
      { a: h(2), b: h(2) });
    // 10 min au dépôt entre les deux tournées
    expect(plages.a).toEqual([h(7), h(10) + 55 * 60]);
    expect(plages.b).toEqual([h(11) + 5 * 60, h(15)]);
  });
});

describe('construction du problème VROOM', () => {
  const clients = { x: client('x'), y: client('y'), n: client('n') };
  const tournees = [tournee('a', '2026-03-18', 1, ['x'], 'c1'), tournee('b', '2026-03-18', 1, ['y'], 'c2')];

  it('mode insertion : chaque client prévu reste dans sa tournée', () => {
    const { probleme } = construireProbleme({ mode: 'insertion', jours: ['2026-03-18'], tournees, clientsAReplacer: ['n'], clients, parametres: P });
    const x = probleme.jobs.find((j) => j.description === 'Client x')!;
    expect(x.skills).toEqual([1]);
    expect(x.service).toBe(240);
    const n = probleme.jobs.find((j) => j.description === 'Client n')!;
    expect(n.skills).toBeUndefined();
    expect(probleme.vehicles.every((v) => v.capacity[0] === 90)).toBe(true);
  });

  it('mode optimisation : un client prévu peut changer de tournée mais pas de jour', () => {
    const { probleme } = construireProbleme({ mode: 'optimisation', jours: ['2026-03-16', '2026-03-18'], tournees, clientsAReplacer: [], clients, parametres: P });
    expect(probleme.jobs[0].skills).toEqual([1001]);
  });

  it('un client à replacer fermé tous les jours candidats est signalé', () => {
    const fermeClients = { ...clients, n: client('n', { '2026-03-18': [] }) };
    const r = construireProbleme({ mode: 'insertion', jours: ['2026-03-18'], tournees, clientsAReplacer: ['n'], clients: fermeClients, parametres: P });
    expect(r.fermes).toEqual(['n']);
  });

  it('les créneaux du 2e jour candidat sont décalés de 24 h', () => {
    const c = { ...clients, n: client('n', { '2026-03-16': [[h(8), h(12)]], '2026-03-18': [[h(14), h(16)]] }) };
    const t2 = [tournee('a', '2026-03-16', 1, []), tournee('b', '2026-03-18', 1, [])];
    const { probleme } = construireProbleme({ mode: 'insertion', jours: ['2026-03-16', '2026-03-18'], tournees: t2, clientsAReplacer: ['n'], clients: c, parametres: P });
    expect(probleme.jobs[0].time_windows).toEqual([[h(8), h(12) - 600], [h(24 + 14), h(24 + 16) - 600]]);
  });
});

/** Faux VROOM : place chaque job sur le premier véhicule compatible, sans contrainte */
function fauxVroom(nonPlaces: (p: VroomProbleme) => number[] = () => []) {
  return async (p: VroomProbleme): Promise<VroomSolution> => {
    const exclus = new Set(nonPlaces(p));
    const routes = p.vehicles.map((v) => ({
      vehicle: v.id, duration: 600, service: 0, waiting_time: 0, distance: 1000,
      steps: [
        { type: 'start', arrival: v.time_window[0], duration: 0 },
        ...p.jobs.filter((j) => !exclus.has(j.id) && (j.skills ?? []).every((s) => (v.skills ?? []).includes(s)))
          .filter((j, _, arr) => p.vehicles.find((w) => (j.skills ?? []).every((s) => (w.skills ?? []).includes(s)))!.id === v.id && arr)
          .map((j) => ({ type: 'job', id: j.id, arrival: (j.time_windows?.[0]?.[0] ?? v.time_window[0]), duration: 0 })),
        { type: 'end', arrival: v.time_window[1], duration: 0 },
      ],
    }));
    return { code: 0, routes, unassigned: Array.from(exclus).map((id) => ({ id })) };
  };
}

describe('moteur de proposition', () => {
  const base = (): DemandeProposition => ({
    mode: 'insertion',
    clientsAReplacer: ['n1', 'n2'],
    origineParClient: { n1: 'annulee', n2: 'annulee' },
    vagues: [['2026-03-16', '2026-03-18'], ['2026-03-13', '2026-03-19']],
    tournees: [tournee('a', '2026-03-18', 1, ['x', 'n2'])],
    clients: { x: client('x'), n1: client('n1'), n2: client('n2') },
  });

  it('ne double pas un client déjà prévu le jour de report', async () => {
    const r = await proposerRedistribution(base(), fauxVroom());
    expect(r.dejaPrevus.map((d) => d.clientId)).toEqual(['n2']);
    const arrets = r.tournees.flatMap((t) => t.arrets);
    expect(arrets.filter((a) => a.clientId === 'n2')).toHaveLength(1);
    expect(arrets.find((a) => a.clientId === 'n1')).toMatchObject({ isNew: true, tourneeOrigine: 'annulee' });
  });

  it('passe à J±2 pour un client qui ne rentre pas à J±1', async () => {
    const d = base();
    d.tournees.push(tournee('z', '2026-03-19', 1, []));
    const premierAppelPrincipal = (p: VroomProbleme) =>
      p.vehicles.length === 1 && p.vehicles[0].description?.includes('2026-03-18') && p.jobs.some((j) => j.description === 'Client n1')
        ? p.jobs.filter((j) => j.description === 'Client n1').map((j) => j.id) : [];
    const r = await proposerRedistribution(d, fauxVroom(premierAppelPrincipal));
    const z = r.tournees.find((t) => t.tourneeId === 'z')!;
    expect(z.arrets.map((a) => a.clientId)).toEqual(['n1']);
    expect(r.nonPlaces).toHaveLength(0);
  });

  it('signale les clients qui ne rentrent nulle part', async () => {
    const tous = (p: VroomProbleme) => p.jobs.filter((j) => j.description === 'Client n1').map((j) => j.id);
    const r = await proposerRedistribution(base(), fauxVroom(tous));
    expect(r.nonPlaces.map((c) => c.clientId)).toEqual(['n1']);
  });

  it('remonte une erreur VROOM au lieu de renvoyer des tournées vides', async () => {
    await expect(proposerRedistribution(base(), async () => ({ code: 3, error: 'Too many table coordinates' })))
      .rejects.toBeInstanceOf(ErreurVroom);
  });
});

describe('jour le plus éloigné de l\'autre passage', () => {
  it('garde le jour le plus loin de l\'autre passage du client', () => {
    // tournée du jeudi 19/03 annulée ; le client passe aussi le mardi 17/03 -> vendredi 20/03 plutôt que mercredi 18/03
    const pref = calculerJoursPreferes(['n', 'm'], ['2026-03-18', '2026-03-20'], { n: ['2026-03-17'] });
    expect(Array.from(pref.get('n')!)).toEqual(['2026-03-20']);
    expect(pref.has('m')).toBe(false);
  });
  it('le problème VROOM ne propose que le jour préféré', () => {
    const tournees = [tournee('a', '2026-03-18', 1, []), tournee('b', '2026-03-20', 1, [])];
    const { probleme } = construireProbleme({
      mode: 'insertion', jours: ['2026-03-18', '2026-03-20'], tournees, clientsAReplacer: ['n'],
      clients: { n: client('n') }, parametres: P, joursPreferes: new Map([['n', new Set(['2026-03-20'])]]),
    });
    expect(probleme.jobs[0].time_windows).toEqual([[86400 + h(7), 86400 + h(15)]]);
  });
});

describe('poids des bacs', () => {
  it('1 bac = 1 seau par défaut', () => {
    expect(poidsSeaux(undefined)).toEqual({ l5: 1, l22: 1, l120: 1 });
  });
  it('lit le réglage REDISTRIBUTION_POIDS_SEAUX', () => {
    expect(poidsSeaux('5L:0.25, 22L:1, 120L:5')).toEqual({ l5: 0.25, l22: 1, l120: 5 });
    expect(poidsSeaux('120L:abc')).toEqual({ l5: 1, l22: 1, l120: 1 });
  });
});

describe('marge avant fermeture', () => {
  it('impose d\'arriver au plus tard 10 min avant la fermeture', () => {
    const c = client('x', { '2026-03-18': [[h(8), h(12)], [h(14), h(18)]] });
    expect(creneauxDuJour(c, '2026-03-18', P)).toEqual([[h(8), h(11) + 50 * 60], [h(14), h(17) + 50 * 60]]);
  });
  it('ne coupe pas entre deux créneaux qui se touchent', () => {
    const c = client('x', { '2026-03-18': [[h(8), h(13)], [h(13), h(18)]] });
    expect(creneauxDuJour(c, '2026-03-18', P)).toEqual([[h(8), h(17) + 50 * 60]]);
  });
});
