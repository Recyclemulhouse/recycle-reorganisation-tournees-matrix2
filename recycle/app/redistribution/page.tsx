"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { BarreLaterale } from "@/components/redistribution/BarreLaterale";
import { TableauKanban } from "@/components/redistribution/TableauKanban";
import { NavigateurTournees } from "@/components/redistribution/NavigateurTournees";
import { NavigateurSemaine } from "@/components/redistribution/NavigateurSemaine";
import { BandeauInfo } from "@/components/redistribution/BandeauInfo";
import { CarteLeaflet } from "@/components/redistribution/CarteLeaflet";
import { EcranSelectionTournee } from "@/components/redistribution/EcranSelectionTournee";
import { EcranValidation } from "@/components/redistribution/EcranValidation";
import { ModaleTourneeExceptionnelle } from "@/components/redistribution/ModaleTourneeExceptionnelle";
import { ModalConfirmation } from "@/components/ui/ModalConfirmation";
import { handleRedistributionError } from "@/lib/redistribution/errors";
import { OPTIONS_PERIMETRE } from "@/lib/redistribution/constants";
import { useTourneeAnnulee } from "@/app/lib/hooks/redistribution/useTourneeAnnulee";
import { useTourneesDisponibles } from "@/app/lib/hooks/redistribution/useTourneesDisponibles";
import { useModeSemaine } from "@/app/lib/hooks/redistribution/useModeSemaine";
import type {
  Client,
  FeasibilityResponse,
  PropositionResponse,
  TourneeDisponible,
  ClientsParTournee,
} from "@/types/redistribution";
import type { ResultatPE } from "@/lib/redistribution/types";
import type { Tournee } from "@/app/ui/map/clientMaps";

const COULEURS    = ["#2563eb", "#16a34a", "#7c3aed", "#ea580c", "#dc2626", "#0891b2"];
const VERT        = "#166534";
const VERT_MOYEN  = "#16a34a";
const GRIS_FOND   = "#f9fafb";
const GRIS_BORDER = "#e5e7eb";

type Perimetre = "clients" | "tournee" | "journee" | "semaine";

export default function PageRedistribution() {
  const searchParams      = useSearchParams();
  const tourneeAnnuleeKey = searchParams.get("tournee_id");
  const dateKey           = searchParams.get("date");

  // ── Tous les états en haut — avant tout return conditionnel ───────────────
  const [perimetre, setPerimetre]               = useState<Perimetre>("tournee");
  const [horizon, setHorizon]                   = useState<"J-1" | "J+1" | "J+2">("J+1");
  const [lance, setLance]                       = useState(false);
  const [valide, setValide]                     = useState(false);
  const [isValidating, setIsValidating]         = useState(false);
  const [modaleOuverte, setModaleOuverte]       = useState(false);
  const [feasibilityError, setFeasibilityError] = useState<string | null>(null);
  const [clientsSelectionnes, setClientsSelectionnes] = useState<string[]>([]);
  const [peParTournee, setPeParTournee]         = useState<Record<string, ResultatPE | undefined>>({});
  const [unassignedClients, setUnassignedClients]       = useState<Client[]>([]);
  const [modaleExceptionnelle, setModaleExceptionnelle] = useState(false);
  const [isCreatingTournee, setIsCreatingTournee]       = useState(false);
  const [isMettantEnAttente, setIsMettantEnAttente]     = useState(false);
  const [dureeParTournee, setDureeParTournee]           = useState<Record<string, number>>({});
  const [distanceParTournee, setDistanceParTournee]     = useState<Record<string, number>>({});
  const errorTimeoutRef = useRef<number | null>(null);
  const recalcTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    client: Client; sourceId: string; destId: string; destIndex: number;
  } | null>(null);

  // Recalcul temps/distance après un drag-and-drop (débouncé 500ms)
  const recalculerTemps = useCallback((kanban: ClientsParTournee, affectedIds?: string[]) => {
    if (recalcTimerRef.current) clearTimeout(recalcTimerRef.current);
    recalcTimerRef.current = setTimeout(async () => {
      const tournees = Object.entries(kanban)
          .filter(([tid]) => !affectedIds || affectedIds.includes(tid))
          .map(([tourneeId, clients]) => ({
            tourneeId,
            points: clients
                .filter((c) => c.lat && c.lng && c.lat !== 0 && c.lng !== 0)
                .map((c) => ({ lat: c.lat!, lng: c.lng! })),
          }))
          .filter((t) => t.points.length > 0);

      if (tournees.length === 0) return;

      try {
        const res = await fetch('/api/redistribution/recalculer-temps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tournees }),
        });
        const data = await res.json();
        if (data.success) {
          if (data.dureeParTournee) setDureeParTournee(prev => ({ ...prev, ...data.dureeParTournee }));
          if (data.distanceParTournee) setDistanceParTournee(prev => ({ ...prev, ...data.distanceParTournee }));
        }
      } catch {
        // Silently fail — keep existing values
      }
    }, 500);
  }, []);

  const modeSemaine = perimetre === "semaine";

  // ── Hooks ──────────────────────────────────────────────────────────────────
  const { clientsDb, clientsJournee, dateAffichage, collecteurNom, isLoadingJournee, tourneeIdsAnnulees } =
      useTourneeAnnulee(tourneeAnnuleeKey, dateKey);

  const {
    tourneesDisponibles, setTourneesDisponibles,
    isLoadingTournees, clientsParTournee, setClientsParTournee,
    clientsInitiauxRef, resetKanban,
    dureeParTourneeInit, distanceParTourneeInit,
  } = useTourneesDisponibles(horizon, tourneeAnnuleeKey, modeSemaine, dateKey);

  const semaine = useModeSemaine(modeSemaine, tourneeAnnuleeKey, setLance);

  // Reset quand on change de tournée ou de date
  useEffect(() => {
    setLance(false); setValide(false); setPerimetre("tournee"); setClientsSelectionnes([]);
    setUnassignedClients([]); setModaleExceptionnelle(false);
    semaine.resetSemaine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourneeAnnuleeKey, dateKey]);

  //  En mode semaine, ouvrir la modale quand des clients sont non-assignés
  useEffect(() => {
    if (!modeSemaine) return;
    if (semaine.unassignedActif.length > 0) {
      setUnassignedClients(semaine.unassignedActif);
      setModaleExceptionnelle(true);
    }
  }, [modeSemaine, semaine.unassignedActif]);

  // ── Computed ────────────────────────────────────────────────────────────────
  const getIds = (p: Perimetre, db: Client[], journee: Client[], selection: string[]): string[] => {
    switch (p) {
      case "clients":  return selection.length > 0 ? selection : db.map((c) => c.id);
      case "tournee":  return db.map((c) => c.id);
      case "journee":
      case "semaine":  return journee.map((c) => c.id);
    }
  };

  const kanbanActif         = modeSemaine ? semaine.kanbanActif   : clientsParTournee;
  const tourneesActif       = modeSemaine ? semaine.tourneesActif : tourneesDisponibles;
  const dynamicTourneesActif = tourneesActif.map((t) => {
    const clientsDansTournee = kanbanActif[t.id] ?? [];
    const historicalSeaux = clientsDansTournee
      .filter((c) => !c.isNew)
      .reduce((sum, c) => sum + c.seaux, 0);
    return {
      ...t,
      capaciteVehicule: 90,
      seauxDejaPlaces: historicalSeaux,
      capaciteRestante: Math.max(0, 90 - historicalSeaux),
    };
  });
  const clientsNew          = Object.values(kanbanActif).flat().filter((c) => c.isNew);
  const totalClients        = getIds(perimetre, clientsDb, clientsJournee, clientsSelectionnes).length;
  const clientsAnnulesCount = Math.max(0, totalClients - clientsNew.length);
  const totalNew            = modeSemaine ? semaine.totalNew : clientsNew.length;

  // ── Helpers VROOM ──────────────────────────────────────────────────────────
  const buildTourneesAvecPlace = () =>
      dynamicTourneesActif.map((t) => ({
        id: t.id,
        collecteurNom: t.collecteurNom,
        capaciteRestante: t.capaciteRestante,
        capaciteVehicule: t.capaciteVehicule,
        seauxDejaPlaces: t.seauxDejaPlaces,
        date: t.date,
      }));

  const fusionnerResultat = (result: PropositionResponse) => {
    setClientsParTournee(result.tournees);
    if (result.dureeParTournee)    setDureeParTournee(result.dureeParTournee);
    if (result.distanceParTournee) setDistanceParTournee(result.distanceParTournee);
    if (result.peParTournee)       setPeParTournee(result.peParTournee);
    setLance(true);

    if (result.unassigned.length > 0) {
      setUnassignedClients(result.unassigned);
      setModaleExceptionnelle(true);
    } else {
      setUnassignedClients([]);
      toast.success("Redistribution proposée avec succès");
    }
  };

  // ── Auto-lancer VROOM ──────────────────────────────────────────────────────
  useEffect(() => {
    if (modeSemaine || isLoadingTournees || isLoadingJournee) return;
    if (lance) return;
    if (tourneesDisponibles.length === 0) return;
    const ids = getIds(perimetre, clientsDb, clientsJournee, clientsSelectionnes);
    if (ids.length === 0) return;
    const tourneesAvecPlace = buildTourneesAvecPlace();
    if (tourneesAvecPlace.length === 0) return;

    fetch("/api/redistribution/proposer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientIds: ids, tourneesDisponibles: tourneesAvecPlace, clientsInitiaux: clientsInitiauxRef.current, horizon }),
    })
        .then((r) => r.json())
        .then((result: PropositionResponse) => {
          if (!result.success) throw new Error(result.error ?? "Erreur VROOM");
          fusionnerResultat(result);
        })
        .catch((error) => { const { message } = handleRedistributionError(error); toast.error(message); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perimetre, clientsDb, clientsJournee, clientsSelectionnes, tourneesDisponibles, isLoadingTournees, isLoadingJournee, modeSemaine, lance]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleLancer = () => {
    if (modeSemaine && semaine.jourActifDate) {
      delete semaine.kanbanParJourRef.current[semaine.jourActifDate];
      semaine.chargerEtLancerJour(semaine.jourActifDate);
      return;
    }
    const ids = getIds(perimetre, clientsDb, clientsJournee, clientsSelectionnes);
    if (ids.length === 0) { toast.error(perimetre === "clients" ? "Sélectionnez au moins un client" : "Aucun client"); return; }
    const tourneesAvecPlace = buildTourneesAvecPlace();
    if (tourneesAvecPlace.length === 0) { toast.error("Aucune capacité disponible"); return; }

    fetch("/api/redistribution/proposer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientIds: ids, tourneesDisponibles: tourneesAvecPlace, clientsInitiaux: clientsInitiauxRef.current, horizon }),
    })
        .then((r) => r.json())
        .then((result: PropositionResponse) => {
          if (!result.success) throw new Error(result.error ?? "Erreur VROOM");
          fusionnerResultat(result);
        })
        .catch((error) => { const { message } = handleRedistributionError(error); toast.error(message); });
  };

  // ── Tournée exceptionnelle ────────────────────────────────────────────────
  const handleCreerTourneeExceptionnelle = async (collecteurId: string) => {
    setIsCreatingTournee(true);
    try {
      const date = modeSemaine
          ? (semaine.jourActifDate ?? tourneesActif[0]?.date)
          : (tourneesDisponibles[0]?.date ?? tourneesActif[0]?.date);
      if (!date) throw new Error("Date introuvable");

      const response = await fetch("/api/redistribution/creer-tournee-exceptionnelle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          collecteurId,
          clients: unassignedClients.map((c) => ({ id: c.id, seaux: c.seaux })),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error ?? "Erreur création");

      const tourneesRef = modeSemaine ? semaine.tourneesActif : tourneesDisponibles;
      const nbExceptionnelles = tourneesRef.filter((t) =>
          t.collecteurNom.startsWith("Tournée exceptionnelle")
      ).length;
      const nomExceptionnelle = nbExceptionnelles === 0
          ? "Tournée exceptionnelle"
          : `Tournée exceptionnelle ${nbExceptionnelles + 1}`;

      const nouvelleTournee: TourneeDisponible = {
        id: data.tourneeId,
        collecteurNom: nomExceptionnelle,
        collecteurId,
        date,
        horizon,
        vehiculeNom: "Véhicule Borée",
        capaciteVehicule: 100,
        seauxDejaPlaces: 0,
        capaciteRestante: 100,
      };

      const clientsNew = unassignedClients.map((c) => ({ ...c, isNew: true }));

      if (modeSemaine && semaine.jourActifDate) {
        const jour = semaine.jourActifDate;
        semaine.tourneesParJourRef.current[jour] = [
          ...(semaine.tourneesParJourRef.current[jour] ?? []),
          nouvelleTournee,
        ];
        semaine.kanbanParJourRef.current[jour] = {
          ...(semaine.kanbanParJourRef.current[jour] ?? {}),
          [data.tourneeId]: clientsNew,
        };
        semaine.clearUnassigned();
      } else {
        setTourneesDisponibles((prev) => [...prev, nouvelleTournee]);
        setClientsParTournee((prev: ClientsParTournee) => ({
          ...prev,
          [data.tourneeId]: clientsNew,
        }));
      }

      setUnassignedClients([]);
      setModaleExceptionnelle(false);
      toast.success(`Tournée exceptionnelle créée — ${data.nbClients} clients assignés`);

    } catch (error) {
      const { message } = handleRedistributionError(error);
      toast.error(message);
    } finally {
      setIsCreatingTournee(false);
    }
  };

  const handleMettreEnAttente = async (clients: Client[], motif: string) => {
    setIsMettantEnAttente(true);
    try {
      const tourneeId = tourneesDisponibles[0]?.id ?? tourneesActif[0]?.id;
      const date      = tourneesDisponibles[0]?.date ?? tourneesActif[0]?.date;
      if (!tourneeId || !date) throw new Error("Tournée introuvable");

      const response = await fetch("/api/planning-redistribution/mettre-en-attente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clients, motif, tourneeId, date }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error ?? "Erreur");

      setUnassignedClients([]);
      setModaleExceptionnelle(false);
      toast.success(`${clients.length} client(s) mis en attente — visible dans le planning redistribution`);
    } catch (error) {
      const { message } = handleRedistributionError(error);
      toast.error(message);
    } finally {
      setIsMettantEnAttente(false);
    }
  };

  const handleValider = async () => {
    setIsValidating(true);
    try {
      const kanbanAValider = modeSemaine
          ? Object.values(semaine.kanbanParJourRef.current).reduce<ClientsParTournee>((acc, jour) => ({ ...acc, ...jour }), {})
          : clientsParTournee;

      // Injecter tourneeOrigine sur chaque client NEW
      const idsAnnules = tourneeIdsAnnulees?.length
          ? tourneeIdsAnnulees
          : tourneeAnnuleeKey
              ? [tourneeAnnuleeKey]
              : [];

      const kanbanAvecOrigine: ClientsParTournee = {};
      for (const [tid, clients] of Object.entries(kanbanAValider)) {
        kanbanAvecOrigine[tid] = clients.map((c) =>
            c.isNew ? { ...c, tourneeOrigine: c.tourneeOrigine ?? idsAnnules[0] ?? null } : c
        );
      }

      const tourneesPayload = modeSemaine
          ? Object.values(semaine.tourneesParJourRef.current).flat()
          : tourneesActif.map((t) => ({ id: t.id, collecteurId: t.collecteurId, date: t.date }));

      const response = await fetch("/api/redistribution/valider", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tourneeAnnuleeId: tourneeAnnuleeKey ?? null,
          tourneeAnnuleeIds: !tourneeAnnuleeKey && dateKey ? tourneeIdsAnnulees : null,
          clientsParTournee: kanbanAvecOrigine,
          tourneesDisponibles: tourneesPayload,
          dureeParTournee,
          distanceParTournee,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error ?? "Erreur validation");
      toast.success(`${data.insertedCount} client(s) enregistrés`);
      setModaleOuverte(false);
      setValide(true);
    } catch (error) {
      const { message } = handleRedistributionError(error);
      toast.error(message);
    } finally {
      setIsValidating(false);
    }
  };

  const afficherErreur = (message: string) => {
    setFeasibilityError(message);
    if (errorTimeoutRef.current !== null) window.clearTimeout(errorTimeoutRef.current);
    errorTimeoutRef.current = window.setTimeout(() => { setFeasibilityError(null); errorTimeoutRef.current = null; }, 3500);
  };
  useEffect(() => () => { if (errorTimeoutRef.current !== null) window.clearTimeout(errorTimeoutRef.current); }, []);

  const verifierFaisabilite = async (clientId: string, tourneeId: string, capaciteRestante: number, clientSeaux: number) => {
    setFeasibilityError(null);
    try {
      const response = await fetch("/api/redistribution/feasibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, tourneeId, capaciteRestante, clientSeaux, horizon }),
      });
      const data = (await response.json()) as FeasibilityResponse;
      if (!response.ok || !data.feasible) { afficherErreur(data?.raisons?.[0] ?? "Redistribution impossible"); return false; }
      return true;
    } catch { afficherErreur("Validation indisponible"); return false; }
  };

  const handleAssignVehicule = async (
    tourneeId: string,
    vehiculeId: number | null,
    vehiculeNom: string,
    capacite: number
  ) => {
    setTourneesDisponibles((prev) =>
      prev.map((t) => {
        if (t.id === tourneeId) {
          const clientsDansTournee = kanbanActif[tourneeId] ?? [];
          const historicalSeaux = clientsDansTournee
            .filter((c) => !c.isNew)
            .reduce((sum, c) => sum + c.seaux, 0);
          return {
            ...t,
            vehiculeNom,
            capaciteVehicule: capacite,
            capaciteRestante: Math.max(0, capacite - historicalSeaux),
          };
        }
        return t;
      })
    );

    if (modeSemaine && semaine.jourActifDate) {
      const activeDate = semaine.jourActifDate;
      if (semaine.tourneesParJourRef.current[activeDate]) {
        semaine.tourneesParJourRef.current[activeDate] = semaine.tourneesParJourRef.current[activeDate].map((t) => {
          if (t.id === tourneeId) {
            const clientsDansTournee = kanbanActif[tourneeId] ?? [];
            const historicalSeaux = clientsDansTournee
              .filter((c) => !c.isNew)
              .reduce((sum, c) => sum + c.seaux, 0);
            return {
              ...t,
              vehiculeNom,
              capaciteVehicule: capacite,
              capaciteRestante: Math.max(0, capacite - historicalSeaux),
            };
          }
          return t;
        });
      }
    }

    try {
      const res = await fetch("/api/planning-redistribution/assigner-vehicule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourneeId, vehiculeId }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(vehiculeId ? `Véhicule ${vehiculeNom} assigné` : "Véhicule retiré");
    } catch (error) {
      console.error("[Assign vehicle]", error);
      toast.error("Erreur d'assignation");
    }
  };

  const handleReorder = (tourneeId: string, sourceIndex: number, destIndex: number) => {
    const update = (prev: ClientsParTournee) => {
      const col = [...(prev[tourneeId] ?? [])];
      const [item] = col.splice(sourceIndex, 1);
      // Si on remonte un client IRREALISABLE, on efface son statut PE
      const cleared = item.statutPE === "IRREALISABLE" && destIndex < sourceIndex
          ? { ...item, statutPE: undefined, margeSecondes: undefined }
          : item;
      col.splice(destIndex, 0, cleared);
      return { ...prev, [tourneeId]: col };
    };
    if (modeSemaine && semaine.jourActifDate) {
      semaine.kanbanParJourRef.current[semaine.jourActifDate] = update(semaine.kanbanParJourRef.current[semaine.jourActifDate] ?? {});
    } else {
      setClientsParTournee((prev) => {
        const next = update(prev);
        recalculerTemps(next, [tourneeId]);
        return next;
      });
    }
  };

  const executerMove = (client: Client, sourceId: string, destId: string, destIndex: number) => {
    const movedClient = { ...client, statutPE: undefined, margeSecondes: undefined };
    const update = (prev: ClientsParTournee) => {
      const source = (prev[sourceId] ?? []).filter((c) => c.id !== client.id);
      const dest   = [...(prev[destId] ?? [])];
      dest.splice(destIndex, 0, movedClient);
      return { ...prev, [sourceId]: source, [destId]: dest };
    };
    if (modeSemaine && semaine.jourActifDate) {
      semaine.kanbanParJourRef.current[semaine.jourActifDate] = update(semaine.kanbanParJourRef.current[semaine.jourActifDate] ?? {});
    } else {
      setClientsParTournee((prev) => {
        const next = update(prev);
        recalculerTemps(next, [sourceId, destId]);
        return next;
      });
    }
  };

  const handleMoveBetween = async (client: Client, sourceId: string, destId: string, destIndex: number) => {
    const tournee = dynamicTourneesActif.find((t) => t.id === destId);
    if (!tournee) return;
    const chargeActuelle = (kanbanActif[destId] ?? [])
        .filter((c) => c.isNew)
        .reduce((s, c) => s + c.seaux, 0);
    const ok = await verifierFaisabilite(client.id, destId, tournee.capaciteRestante - chargeActuelle, client.seaux);
    if (!ok) return;

    if (client.statutPE === "IRREALISABLE") {
      setPendingMove({ client, sourceId, destId, destIndex });
      return;
    }

    executerMove(client, sourceId, destId, destIndex);
  };

  const handleReset = () => {
    setValide(false); setLance(false); setClientsSelectionnes([]);
    setUnassignedClients([]); setModaleExceptionnelle(false);
    setPeParTournee({});
    if (modeSemaine) {
      semaine.resetSemaine();
      if (semaine.jourActifDate) semaine.chargerEtLancerJour(semaine.jourActifDate);
    } else {
      resetKanban();
    }
  };

  const tourneesCarteData: Tournee[] = Object.entries(kanbanActif)

      .map(([tourneeId, clients], index) => ({
        id: tourneeId, color: COULEURS[index % COULEURS.length], date: new Date(),
        waypoints: clients.map((c) => ({ lat: c.lat || 47.75, lng: c.lng || 7.33, name: c.nom, entreprise: c.id })),
      }));

  // ── Returns conditionnels — après tous les hooks ───────────────────────────
  if (valide) return <EcranValidation onReset={handleReset} />;
  if (!tourneeAnnuleeKey && !dateKey) return <EcranSelectionTournee />;

  const isLoading = isLoadingTournees || isLoadingJournee || semaine.isLoadingJour;
  const labelMode = dateKey && !tourneeAnnuleeKey ? `Journée du ${dateAffichage ?? dateKey}` : "Redistribution";

  return (
      <div className="flex flex-col min-h-screen" style={{ background: GRIS_FOND }}>
        <header className="px-4 py-3 flex items-center gap-2 shrink-0 bg-white border-b flex-wrap" style={{ borderColor: GRIS_BORDER }}>
          <Link href="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold text-white transition-opacity hover:opacity-90"
                style={{ background: VERT }}
          >
            ← Planning
          </Link>
          <Link href="/redistribution"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all border hover:bg-gray-50"
                style={{ borderColor: GRIS_BORDER, color: "#374151" }}
          >
            ☰ Toutes les redistributions
          </Link>
          <div className="w-2 h-2 rounded-full shrink-0" style={{ background: VERT_MOYEN }} />
          <span className="font-semibold text-sm shrink-0" style={{ color: VERT }}>{labelMode}</span>
          {tourneeAnnuleeKey && <NavigateurTournees tourneeActiveId={tourneeAnnuleeKey} />}

          <div className="ml-auto flex gap-2 items-center shrink-0">
            {!modeSemaine && (
                <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: GRIS_BORDER }}>
                  {(["J-1", "J+1", "J+2"] as const).map((h) => (
                      <button
                          key={h}
                          onClick={() => { setHorizon(h); setLance(false); }}
                          className="px-4 py-1.5 text-xs font-semibold transition-all"
                          style={{
                            background: horizon === h ? VERT : "#fff",
                            color: horizon === h ? "#fff" : "#6b7280",
                            borderLeft: h !== "J-1" ? `1px solid ${GRIS_BORDER}` : 'none',
                          }}
                      >
                        {h}
                      </button>
                  ))}
                </div>
            )}
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden">
          <BarreLaterale
              tourneeKey={tourneeAnnuleeKey}
              collecteurNom={collecteurNom}
              dateAffichage={dateAffichage}
              perimetre={perimetre}
              onPerimetreChange={(p) => { setPerimetre(p as Perimetre); setLance(false); setClientsSelectionnes([]); }}
              optionsPerimetre={OPTIONS_PERIMETRE}
              clientsSelectionnes={clientsSelectionnes}
              onToggleClient={(id) => setClientsSelectionnes((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])}
              clientsDisponibles={clientsDb}
              lance={lance}
              onLancer={handleLancer}
              clientsRedistribues={clientsNew}
              totalCancelled={clientsAnnulesCount}
              modeSemaine={modeSemaine}
              isOptimizing={isLoading}
          />

          <main className="flex-1 flex flex-col p-4 gap-3 overflow-hidden">
            {modeSemaine && (
                <NavigateurSemaine
                    weekDates={semaine.semaineWeekDates}
                    jourActif={semaine.jourActifDate ?? ""}
                    onJourChange={semaine.setJourActifDate}
                    newParJour={semaine.newParJour}
                    isLoading={semaine.isLoadingJour}
                />
            )}
            <BandeauInfo
                modeSemaine={modeSemaine}
                horizon={horizon}
                jourActifDate={semaine.jourActifDate}
                clientsAnnulesCount={clientsAnnulesCount}
                totalNew={totalNew}
                totalClients={totalClients}
            />

            {feasibilityError && (
                <div className="rounded-lg px-3 py-2 text-xs border bg-red-50 text-red-700" style={{ borderColor: "#fecaca" }}>{feasibilityError}</div>
            )}
            {isLoading && (
                <div className="rounded-lg px-3 py-2 text-xs bg-blue-50 text-blue-700 border border-blue-200">
                  {semaine.isLoadingJour ? `Optimisation pour le ${semaine.jourActifDate}...` : "Chargement en cours..."}
                </div>
            )}
            {!isLoading && tourneesActif.length === 0 && (
                <div className="rounded-lg px-3 py-2 text-xs bg-orange-50 text-orange-700 border border-orange-200">
                  {modeSemaine ? `Aucune tournée disponible pour le ${semaine.jourActifDate}.` : `Aucune tournée disponible pour ${horizon}. Essayez J+2.`}
                </div>
            )}

            <div className="flex-1 overflow-auto">
              <TableauKanban
                  tourneesDisponibles={dynamicTourneesActif}
                  clientsParTournee={kanbanActif}
                  peParTournee={peParTournee}
                  dureeParTournee={{ ...dureeParTourneeInit, ...dureeParTournee }}
                  distanceParTournee={{ ...distanceParTourneeInit, ...distanceParTournee }}
                  onReorder={handleReorder}
                  onMoveBetween={handleMoveBetween}
                  onAssignVehicule={handleAssignVehicule}
              />
            </div>

            <CarteLeaflet tournees={tourneesCarteData} />

            <div className="flex items-center justify-between shrink-0">
              <p className="text-xs font-semibold" style={{ color: VERT }}>
                {lance
                    ? modeSemaine
                        ? `✓ ${totalNew} client(s) redistribués sur la semaine`
                        : `✓ ${clientsNew.length} client(s) redistribués sur ${tourneesDisponibles.length} tournée(s)`
                    : "⚠ Optimisation en cours..."}
              </p>
              <Button
                  onClick={() => setModaleOuverte(true)}
                  disabled={!lance || isValidating}
                  className="px-7 font-semibold hover:opacity-90 transition-all"
                  style={{ background: VERT, color: "#fff" }}
              >
                Valider la redistribution →
              </Button>
            </div>
          </main>
        </div>

        {modaleExceptionnelle && (
            <ModaleTourneeExceptionnelle
                clients={unassignedClients}
                date={modeSemaine ? (semaine.jourActifDate ?? "") : (tourneesDisponibles[0]?.date ?? tourneesActif[0]?.date ?? "")}
                onConfirmer={handleCreerTourneeExceptionnelle}
                onIgnorer={() => {
                  setModaleExceptionnelle(false);
                  toast.error(`${unassignedClients.length} client(s) non assignés — redistribution partielle`);
                }}
                onMettreEnAttente={handleMettreEnAttente}
                isLoading={isCreatingTournee || isMettantEnAttente}
            />
        )}

        <ModalConfirmation
            ouvert={modaleOuverte}
            titre="Valider la redistribution ?"
            description={
              modeSemaine
                  ? `Les ${totalNew} clients redistribués sur la semaine seront enregistrés.`
                  : `Les ${clientsNew.length} clients redistribués seront intégrés aux tournées existantes.`
            }
            labelConfirmer={isValidating ? "Enregistrement..." : "Oui, valider"}
            labelAnnuler="Annuler"
            variante="success"
            onConfirmer={handleValider}
            onAnnuler={() => setModaleOuverte(false)}
        />

        <ModalConfirmation
            ouvert={pendingMove !== null}
            titre="Client hors créneau d'ouverture"
            description={`Le client "${pendingMove?.client.nom}" a été signalé hors créneau par la PE. Confirmez-vous le déplacement ?`}
            labelConfirmer="Oui, déplacer"
            labelAnnuler="Annuler"
            variante="danger"
            onConfirmer={() => {
              if (pendingMove) {
                executerMove(pendingMove.client, pendingMove.sourceId, pendingMove.destId, pendingMove.destIndex);
              }
              setPendingMove(null);
            }}
            onAnnuler={() => setPendingMove(null)}
        />

      </div>
  );
}