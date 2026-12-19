import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";
import { proposerRedistribution, ErreurVroom } from "@/lib/redistribution/moteur/moteur";
import { chargerAutresPassages, chargerClients, chargerTournees, chargerTourneesAnnulees, nomCollecteur, STATUT_ANNULEE } from "@/lib/redistribution/moteur/donnees";
import { aujourdhuiParis, estJourOuvre, jourOuvreDecale, vaguesCandidates } from "@/lib/redistribution/moteur/jours";
import { appelVroomHttp } from "@/lib/redistribution/moteur/vroom";
import type { ModeProposition } from "@/lib/redistribution/moteur/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @swagger
 * /api/redistribution/proposition:
 *   post:
 *     tags: [Redistribution]
 *     summary: Propose où replacer les clients d'une ou plusieurs tournées annulées (J±1 puis J±2)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tourneeAnnuleeIds]
 *             properties:
 *               tourneeAnnuleeIds: { type: array, items: { type: string, format: uuid } }
 *               clientIds: { type: array, items: { type: string, format: uuid }, description: "Sous-ensemble à replacer (tous par défaut)" }
 *               mode: { type: string, enum: [insertion, optimisation], default: insertion }
 *               jours: { type: array, items: { type: string, format: date }, description: "Forcer les jours candidats (une seule vague)" }
 */
export async function POST(request: NextRequest) {
    let corps: {
        tourneeAnnuleeIds?: string[]; clientIds?: string[]; mode?: ModeProposition; jours?: string[];
        exceptionnelle?: { date?: string; collecteurId?: string };
    };
    try {
        corps = await request.json();
    } catch {
        return NextResponse.json({ success: false, error: "Corps JSON invalide" }, { status: 400 });
    }
    const ids = (corps.tourneeAnnuleeIds ?? []).filter((id) => UUID.test(id));
    if (ids.length === 0) {
        return NextResponse.json({ success: false, error: "tourneeAnnuleeIds requis" }, { status: 400 });
    }
    const mode: ModeProposition = corps.mode === "optimisation" ? "optimisation" : "insertion";

    try {
        const annulees = await chargerTourneesAnnulees(sql, ids);
        if (annulees.length !== ids.length) {
            return NextResponse.json({ success: false, error: "Tournée annulée introuvable" }, { status: 404 });
        }
        const pasAnnulees = annulees.filter((t) => t.statut !== STATUT_ANNULEE);
        if (pasAnnulees.length > 0) {
            return NextResponse.json({ success: false, error: "Ces tournées ne sont pas annulées" }, { status: 409 });
        }
        const dates = Array.from(new Set(annulees.map((t) => t.date)));
        if (dates.length > 1) {
            return NextResponse.json({ success: false, error: "Les tournées annulées doivent être du même jour" }, { status: 400 });
        }

        const origineParClient: Record<string, string> = {};
        for (const t of annulees) for (const c of t.clientIds) origineParClient[c] ??= t.id;
        const filtre = corps.clientIds?.length ? new Set(corps.clientIds) : null;
        const clientsAReplacer = Object.keys(origineParClient).filter((c) => !filtre || filtre.has(c));

        const jours = corps.jours?.filter((j) => /^\d{4}-\d{2}-\d{2}$/.test(j));
        const aPartirDe = process.env.REDISTRIBUTION_AUJOURDHUI || aujourdhuiParis();
        const vagues = jours?.length ? [jours] : vaguesCandidates(dates[0], aPartirDe);
        if (vagues.length === 0) {
            return NextResponse.json({ success: false, error: "Aucun jour candidat à venir" }, { status: 422 });
        }
        // Tournée exceptionnelle : par défaut le lendemain ouvré (au plus tôt demain), collecteur de la tournée annulée
        let dateExceptionnelle = corps.exceptionnelle?.date && /^\d{4}-\d{2}-\d{2}$/.test(corps.exceptionnelle.date)
            ? corps.exceptionnelle.date : jourOuvreDecale(dates[0], 1);
        while (dateExceptionnelle <= aPartirDe && !corps.exceptionnelle?.date) dateExceptionnelle = jourOuvreDecale(dateExceptionnelle, 1);
        if (!estJourOuvre(dateExceptionnelle) && !corps.exceptionnelle?.date) dateExceptionnelle = jourOuvreDecale(dateExceptionnelle, 1);
        const collecteurExceptionnelle = corps.exceptionnelle?.collecteurId && UUID.test(corps.exceptionnelle.collecteurId)
            ? corps.exceptionnelle.collecteurId : annulees.find((t) => t.collecteurId)?.collecteurId ?? null;
        const exceptionnelle = collecteurExceptionnelle
            ? { date: dateExceptionnelle, collecteurId: collecteurExceptionnelle, collecteurNom: await nomCollecteur(sql, collecteurExceptionnelle) }
            : undefined;

        const tousLesJours = Array.from(new Set([...vagues.flat(), dateExceptionnelle]));
        const tournees = await chargerTournees(sql, tousLesJours, ids);
        const idsClients = Array.from(new Set([...clientsAReplacer, ...tournees.flatMap((t) => t.clientIds)]));
        const clients = await chargerClients(sql, idsClients, tousLesJours);

        const autresPassages = await chargerAutresPassages(sql, clientsAReplacer, dates[0], ids);
        const proposition = await proposerRedistribution(
            { mode, clientsAReplacer, origineParClient, vagues, tournees, clients, exceptionnelle, autresPassages },
            appelVroomHttp(),
        );
        return NextResponse.json({ success: true, dateAnnulee: dates[0], vagues, ...proposition });
    } catch (error) {
        console.error("[API proposition]", error);
        const message = error instanceof ErreurVroom
            ? `Le calcul d'itinéraire a échoué : ${error.message}`
            : "Erreur serveur";
        return NextResponse.json({ success: false, error: message }, { status: error instanceof ErreurVroom ? 502 : 500 });
    }
}
