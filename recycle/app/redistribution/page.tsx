"use client";

// Réorganisation des tournées après une annulation (une tournée ou une journée entière).
// Le moteur propose où replacer chaque client (J±1, puis J±2, puis tournée exceptionnelle) ;
// le gestionnaire ajuste par glisser-déposer, puis valide. Une redistribution validée
// peut être annulée tant que les collectes n'ont pas eu lieu.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { TableauKanban } from "@/components/redistribution/TableauKanban";
import { CarteLeaflet } from "@/components/redistribution/CarteLeaflet";
import type { Client, ClientsParTournee, TourneeDisponible } from "@/types/redistribution";
import type { Tournee } from "@/app/ui/map/clientMaps";
import type { ModeProposition, Proposition, TourneeProposee } from "@/lib/redistribution/moteur/types";

const VERT = "#166534";
const GRIS_BORDER = "#e5e7eb";
const COULEURS = ["#2563eb", "#16a34a", "#7c3aed", "#ea580c", "#dc2626", "#0891b2"];
const CAPACITE = 90;

interface ReponseProposition extends Proposition {
  success: boolean;
  error?: string;
  dateAnnulee: string;
  vagues: string[][];
}

interface TourneeAnnuleeListe {
  id: string;
  date: string;
  dateAffichage: string;
  collecteurNom: string;
  nbClients: number;
  dejaRedistribuee: boolean;
  redistributionId: string | null;
}

/** Clé unique d'un arrêt dans le tableau : un client peut être prévu plusieurs jours */
const cle = (date: string, clientId: string) => `${date}|${clientId}`;
const idClient = (cleArret: string) => cleArret.split("|")[1];
const dateFr = (iso: string) => iso.split("-").reverse().join("/");
const heure = (s: number) => `${String(Math.floor(s / 3600)).padStart(2, "0")}h${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;

function libelleTournee(t: TourneeProposee): string {
  const jour = new Date(`${t.date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" });
  return t.exceptionnelle ? `${jour} · Exceptionnelle · ${t.collecteurNom}` : `${jour} · T${t.index} · ${t.collecteurNom}`;
}

// ── Écran de choix ───────────────────────────────────────────────────────────
function ListeTourneesAnnulees() {
  const [tournees, setTournees] = useState<TourneeAnnuleeListe[] | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);

  const charger = useCallback(() => {
    fetch("/api/redistribution/tournees-annulees?jours=60")
      .then((r) => r.json())
      .then((d) => setTournees(d.success ? d.tournees : []))
      .catch(() => setTournees([]));
  }, []);
  useEffect(charger, [charger]);

  const annulerRedistribution = async (redistributionId: string) => {
    setEnCours(redistributionId);
    try {
      const res = await fetch("/api/redistribution/annuler-redistribution", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ redistributionId }),
      });
      const d = await res.json();
      if (!d.success) throw new Error(d.error);
      toast.success(`Redistribution annulée : ${d.retires} client(s) retiré(s), ${d.remis} remis à leur place`);
      charger();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setEnCours(null);
    }
  };

  const parDate = useMemo(() => {
    const m = new Map<string, TourneeAnnuleeListe[]>();
    for (const t of tournees ?? []) m.set(t.date, [...(m.get(t.date) ?? []), t]);
    return Array.from(m.entries());
  }, [tournees]);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold" style={{ color: VERT }}>Tournées annulées à réorganiser</h1>
          <Link href="/planning-redistribution" className="text-xs font-semibold underline" style={{ color: VERT }}>Retour au planning</Link>
        </div>
        {tournees === null && <p className="text-sm text-gray-500">Chargement…</p>}
        {tournees?.length === 0 && <p className="text-sm text-gray-500">Aucune tournée annulée ces 60 derniers jours.</p>}
        {parDate.map(([date, liste]) => {
          const aTraiter = liste.filter((t) => !t.dejaRedistribuee);
          return (
            <div key={date} className="bg-white rounded-xl border p-4 space-y-2" style={{ borderColor: GRIS_BORDER }}>
              <div className="flex items-center justify-between">
                <p className="font-semibold text-sm">{liste[0].dateAffichage}</p>
                {aTraiter.length > 1 && (
                  <Link href={`/redistribution?date=${date}`} className="text-xs font-semibold px-3 py-1 rounded-full text-white" style={{ background: VERT }}>
                    Réorganiser toute la journée ({aTraiter.length} tournées)
                  </Link>
                )}
              </div>
              {liste.map((t) => (
                <div key={t.id} className="flex items-center justify-between text-sm border-t pt-2" style={{ borderColor: GRIS_BORDER }}>
                  <span>{t.collecteurNom} · {t.nbClients} client(s)</span>
                  {t.dejaRedistribuee ? (
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-green-700 font-semibold">Redistribuée</span>
                      {t.redistributionId && (
                        <button
                          onClick={() => annulerRedistribution(t.redistributionId!)}
                          disabled={enCours === t.redistributionId}
                          className="text-xs underline text-red-700 disabled:opacity-50"
                        >
                          {enCours === t.redistributionId ? "Annulation…" : "Annuler la redistribution"}
                        </button>
                      )}
                    </span>
                  ) : (
                    <Link href={`/redistribution?tournee_id=${t.id}`} className="text-xs font-semibold underline" style={{ color: VERT }}>
                      Réorganiser
                    </Link>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function PageRedistribution() {
  const params = useSearchParams();
  const tourneeId = params.get("tournee_id");
  const date = params.get("date");

  const [idsAnnulees, setIdsAnnulees] = useState<string[] | null>(null);
  const [mode, setMode] = useState<ModeProposition>("insertion");
  const [exceptionnelle, setExceptionnelle] = useState<{ date?: string; collecteurId?: string }>({});
  const [collecteurs, setCollecteurs] = useState<{ collecteur_id: string; name: string }[]>([]);
  const [proposition, setProposition] = useState<ReponseProposition | null>(null);
  const [kanban, setKanban] = useState<ClientsParTournee>({});
  const [modifie, setModifie] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistrement, setEnregistrement] = useState(false);
  const [resultat, setResultat] = useState<{ redistributionId: string; ajoutes: number; deplaces: number } | null>(null);

  // Tournées annulées concernées
  useEffect(() => {
    setProposition(null); setResultat(null); setErreur(null);
    if (tourneeId) { setIdsAnnulees([tourneeId]); return; }
    if (!date) { setIdsAnnulees(null); return; }
    fetch("/api/redistribution/tournees-annulees?jours=90")
      .then((r) => r.json())
      .then((d) => {
        const ids = (d.tournees ?? []).filter((t: TourneeAnnuleeListe) => t.date === date && !t.dejaRedistribuee).map((t: TourneeAnnuleeListe) => t.id);
        if (ids.length === 0) setErreur("Aucune tournée annulée à réorganiser ce jour-là.");
        setIdsAnnulees(ids);
      });
  }, [tourneeId, date]);

  useEffect(() => {
    fetch("/api/redistribution/collecteurs").then((r) => r.json()).then((d) => setCollecteurs(d.collecteurs ?? [])).catch(() => {});
  }, []);

  const proposer = useCallback(async () => {
    if (!idsAnnulees?.length) return;
    setChargement(true); setErreur(null);
    try {
      const res = await fetch("/api/redistribution/proposition", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourneeAnnuleeIds: idsAnnulees, mode, exceptionnelle }),
      });
      const d = (await res.json()) as ReponseProposition;
      if (!d.success) throw new Error(d.error ?? "Erreur");
      setProposition(d);
      const k: ClientsParTournee = {};
      for (const t of d.tournees) {
        k[t.tourneeId] = t.arrets.map((a) => ({
          id: cle(t.date, a.clientId), nom: a.horsCreneau ? `${a.nom} (hors créneau ${heure(a.arrivee)})` : a.nom,
          seaux: Math.max(1, a.seaux), isNew: a.isNew, lat: a.lat, lng: a.lng,
          statutPE: a.horsCreneau ? "IRREALISABLE" : "REALISABLE", tourneeOrigine: a.tourneeOrigine,
        }));
      }
      setKanban(k);
      setModifie(false);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Erreur");
    } finally {
      setChargement(false);
    }
  }, [idsAnnulees, mode, exceptionnelle]);

  useEffect(() => { proposer(); }, [proposer]);

  const tourneesKanban: TourneeDisponible[] = useMemo(() => (proposition?.tournees ?? []).map((t) => {
    const historiques = (kanban[t.tourneeId] ?? []).filter((c) => !c.isNew).reduce((s, c) => s + c.seaux, 0);
    return {
      id: t.tourneeId, collecteurNom: libelleTournee(t), collecteurId: t.collecteurId, date: t.date, horizon: "J+1",
      vehiculeNom: t.exceptionnelle ? "À créer" : "Véhicule", capaciteVehicule: CAPACITE,
      seauxDejaPlaces: historiques, capaciteRestante: Math.max(0, CAPACITE - historiques), tourneeIndex: t.index,
    };
  }), [proposition, kanban]);

  const dateParTournee = useMemo(() => new Map((proposition?.tournees ?? []).map((t) => [t.tourneeId, t.date])), [proposition]);

  const deplacer = (client: Client, source: string, dest: string, index: number) => {
    const dateSource = dateParTournee.get(source)!;
    const dateDest = dateParTournee.get(dest)!;
    if (dateSource !== dateDest) {
      if (!client.isNew) { toast.error("Un client déjà prévu ne change pas de jour."); return; }
      if ((kanban[dest] ?? []).some((c) => idClient(c.id) === idClient(client.id)) ||
          Object.entries(kanban).some(([tid, cs]) => dateParTournee.get(tid) === dateDest && cs.some((c) => idClient(c.id) === idClient(client.id)))) {
        toast.error("Ce client est déjà prévu ce jour-là : pas de deuxième passage.");
        return;
      }
    }
    setKanban((k) => {
      const src = (k[source] ?? []).filter((c) => c.id !== client.id);
      const dst = [...(k[dest] ?? [])];
      dst.splice(index, 0, { ...client, id: cle(dateDest, idClient(client.id)), statutPE: "REALISABLE" });
      return { ...k, [source]: src, [dest]: dst };
    });
    setModifie(true);
  };

  const reordonner = (tid: string, de: number, vers: number) => {
    setKanban((k) => {
      const l = [...(k[tid] ?? [])];
      const [c] = l.splice(de, 1);
      l.splice(vers, 0, c);
      return { ...k, [tid]: l };
    });
    setModifie(true);
  };

  const valider = async () => {
    if (!proposition || !idsAnnulees) return;
    setEnregistrement(true);
    try {
      const res = await fetch("/api/redistribution/enregistrer", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tourneeAnnuleeIds: idsAnnulees,
          mode: proposition.mode,
          tournees: proposition.tournees.map((t) => ({
            tourneeId: t.tourneeId,
            clientIds: (kanban[t.tourneeId] ?? []).map((c) => idClient(c.id)),
            collecteurId: t.collecteurId,
            date: t.date,
            // Après un glisser-déposer, les durées calculées ne sont plus à jour : on ne les enregistre pas
            dureeMinutes: modifie ? undefined : t.dureeMinutes,
            distanceKm: modifie ? undefined : t.distanceKm,
          })),
        }),
      });
      const d = await res.json();
      if (!d.success) throw new Error(d.error);
      setResultat(d);
      toast.success("Redistribution enregistrée");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setEnregistrement(false);
    }
  };

  const annulerRedistribution = async () => {
    if (!resultat) return;
    const res = await fetch("/api/redistribution/annuler-redistribution", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ redistributionId: resultat.redistributionId }),
    });
    const d = await res.json();
    if (!d.success) { toast.error(d.error); return; }
    toast.success("Redistribution annulée, chaque client est revenu à sa place");
    setResultat(null);
    proposer();
  };

  const carte: Tournee[] = useMemo(() => (proposition?.tournees ?? []).map((t, i) => ({
    id: t.tourneeId, color: COULEURS[i % COULEURS.length], date: new Date(`${t.date}T12:00:00`),
    waypoints: (kanban[t.tourneeId] ?? []).filter((c) => c.lat && c.lng).map((c) => ({ lat: c.lat!, lng: c.lng!, name: c.nom, entreprise: idClient(c.id) })),
  })), [proposition, kanban]);

  if (!tourneeId && !date) return <ListeTourneesAnnulees />;

  if (resultat) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-xl border p-6 max-w-md space-y-3 text-center" style={{ borderColor: GRIS_BORDER }}>
          <p className="text-lg font-bold" style={{ color: VERT }}>Redistribution enregistrée</p>
          <p className="text-sm text-gray-600">{resultat.ajoutes} client(s) replacé(s), {resultat.deplaces} arrêt(s) réordonné(s) ou déplacé(s).</p>
          <div className="flex gap-2 justify-center">
            <Link href="/planning-redistribution" className="px-4 py-2 rounded-full text-xs font-semibold text-white" style={{ background: VERT }}>Voir le planning</Link>
            <button onClick={annulerRedistribution} className="px-4 py-2 rounded-full text-xs font-semibold border text-red-700">Annuler la redistribution</button>
          </div>
        </div>
      </div>
    );
  }

  const nbNouveaux = Object.values(kanban).flat().filter((c) => c.isNew).length;
  const exc = proposition?.tournees.find((t) => t.exceptionnelle);

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <header className="px-4 py-3 flex items-center gap-3 bg-white border-b flex-wrap" style={{ borderColor: GRIS_BORDER }}>
        <Link href="/redistribution" className="px-4 py-1.5 rounded-full text-xs font-bold text-white" style={{ background: VERT }}>← Tournées annulées</Link>
        <h1 className="text-sm font-bold" style={{ color: VERT }}>
          {date && !tourneeId ? `Journée du ${dateFr(date)}` : proposition ? `Tournée annulée du ${dateFr(proposition.dateAnnulee)}` : "Réorganisation"}
        </h1>
        <div className="flex items-center gap-1 ml-auto text-xs">
          <span className="text-gray-500 mr-1">Proposition :</span>
          {(["insertion", "optimisation"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)}
                    className="px-3 py-1 rounded-full border font-semibold"
                    style={mode === m ? { background: VERT, color: "#fff", borderColor: VERT } : { borderColor: GRIS_BORDER }}
                    title={m === "insertion" ? "Les clients habituels restent dans leur tournée" : "Les clients habituels peuvent changer de tournée (même jour)"}>
              {m === "insertion" ? "Insérer seulement" : "Optimiser les tournées"}
            </button>
          ))}
          <button onClick={proposer} disabled={chargement} className="px-3 py-1 rounded-full border font-semibold ml-2 disabled:opacity-50" style={{ borderColor: GRIS_BORDER }}>
            {chargement ? "Calcul…" : "Recalculer"}
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 flex flex-col gap-3">
        {erreur && <div className="rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm p-3">{erreur}</div>}

        {proposition && (
          <div className="grid gap-2 md:grid-cols-3 text-xs">
            <div className="bg-white border rounded-lg p-3" style={{ borderColor: GRIS_BORDER }}>
              <p className="font-semibold">Jours proposés</p>
              <p className="text-gray-600">{proposition.vagues.map((v) => v.map(dateFr).join(" et ")).join(", puis ")}</p>
              <p className="text-gray-600 mt-1">{nbNouveaux} client(s) replacé(s)</p>
            </div>
            <div className="bg-white border rounded-lg p-3" style={{ borderColor: GRIS_BORDER }}>
              <p className="font-semibold">Déjà prévus le jour de report ({proposition.dejaPrevus.length})</p>
              <p className="text-gray-600">{proposition.dejaPrevus.length === 0 ? "Aucun" : proposition.dejaPrevus.map((c) => `${c.nom} (${dateFr(c.date)})`).join(", ")}</p>
              {proposition.nonPlaces.length > 0 && (
                <p className="text-red-700 mt-1 font-semibold">Non placés : {proposition.nonPlaces.map((c) => c.nom).join(", ")}</p>
              )}
            </div>
            <div className="bg-white border rounded-lg p-3" style={{ borderColor: GRIS_BORDER }}>
              <p className="font-semibold">Tournée exceptionnelle</p>
              {exc ? (
                <div className="flex flex-wrap items-center gap-1 mt-1">
                  <input type="date" className="border rounded px-1" value={exceptionnelle.date ?? exc.date}
                         onChange={(e) => setExceptionnelle((x) => ({ ...x, date: e.target.value }))} />
                  <select className="border rounded px-1" value={exceptionnelle.collecteurId ?? exc.collecteurId}
                          onChange={(e) => setExceptionnelle((x) => ({ ...x, collecteurId: e.target.value }))}>
                    {collecteurs.map((c) => <option key={c.collecteur_id} value={c.collecteur_id}>{c.name}</option>)}
                  </select>
                  <span className="text-gray-500">{exc.arrets.length} client(s), {heure(exc.debut)}–{heure(exc.fin)}</span>
                </div>
              ) : <p className="text-gray-600">Pas nécessaire</p>}
            </div>
          </div>
        )}

        {proposition && proposition.avertissements.length > 0 && (
          <details className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-900">
            <summary className="cursor-pointer font-semibold">{proposition.avertissements.length} point(s) à vérifier</summary>
            <ul className="list-disc ml-5 mt-1">{proposition.avertissements.map((a, i) => <li key={i}>{a}</li>)}</ul>
          </details>
        )}

        {proposition && (
          <div className="overflow-x-auto flex-1">
            <TableauKanban
              tourneesDisponibles={tourneesKanban}
              clientsParTournee={kanban}
              dureeParTournee={modifie ? {} : Object.fromEntries(proposition.tournees.map((t) => [t.tourneeId, t.dureeMinutes]))}
              distanceParTournee={modifie ? {} : Object.fromEntries(proposition.tournees.map((t) => [t.tourneeId, t.distanceKm]))}
              onReorder={reordonner}
              onMoveBetween={deplacer}
            />
          </div>
        )}

        {proposition && <CarteLeaflet tournees={carte} />}

        {proposition && (
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-600">
              {modifie ? "Modifié à la main : les durées seront recalculées au prochain « Recalculer »." : "Proposition calculée : horaires d'ouverture, arrivée au plus tard 10 min avant la fermeture, 4 min par arrêt, 90 seaux, 10 min au dépôt entre deux tournées, journée 7h–15h."}
            </p>
            <button onClick={valider} disabled={enregistrement || chargement}
                    className="px-6 py-2 rounded-full text-sm font-semibold text-white disabled:opacity-50" style={{ background: VERT }}>
              {enregistrement ? "Enregistrement…" : "Valider la redistribution"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
