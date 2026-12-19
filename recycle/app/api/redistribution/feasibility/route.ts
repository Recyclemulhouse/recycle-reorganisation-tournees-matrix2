import { NextRequest, NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import type { FeasibilityRequest, FeasibilityResponse } from "@/types/redistribution";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const JOUR_LABELS: Record<string, string> = {
  lun: "lundi",
  mar: "mardi",
  mer: "mercredi",
  jeu: "jeudi",
  ven: "vendredi",
  sam: "samedi",
  dim: "dimanche",
};

type DisponibiliteRow = {
  matin_debut: string | null;
  matin_fin: string | null;
  apresmidi_debut: string | null;
  apresmidi_fin: string | null;
};

async function hasDisponibiliteJour(clientId: string, jourLabel: string): Promise<boolean> {
  const result = await sql<DisponibiliteRow>`
    SELECT matin_debut, matin_fin, apresmidi_debut, apresmidi_fin
    FROM disponibilites
    WHERE entreprise = ${clientId}
      AND jour = ${jourLabel}
      AND current IS NOT FALSE
      LIMIT 1
  `;
  if (result.rows.length === 0) return false;
  const row = result.rows[0];
  return Boolean(
      (row.matin_debut && row.matin_fin) ||
      (row.apresmidi_debut && row.apresmidi_fin)
  );
}/**
 * @swagger
 * /api/redistribution/feasibility:
 *   post:
 *     tags: [Redistribution]
 *     summary: Vérifie si un client peut être déplacé manuellement vers une tournée
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [clientId, tourneeId, capaciteRestante, clientSeaux]
 *             properties:
 *               clientId:
 *                 type: string
 *                 format: uuid
 *               tourneeId:
 *                 type: string
 *                 format: uuid
 *               capaciteRestante:
 *                 type: integer
 *               clientSeaux:
 *                 type: integer
 *               horizon:
 *                 type: string
 *                 enum: [J+1, J+2]
 *     responses:
 *       200:
 *         description: Résultat de faisabilité
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 feasible:
 *                   type: boolean
 *                 raisons:
 *                   type: array
 *                   items:
 *                     type: string
 *                 capaciteRestante:
 *                   type: integer
 *       500:
 *         description: Erreur serveur
 */



export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as FeasibilityRequest;
    const { clientId, tourneeId, capaciteRestante, clientSeaux, jourKey } = body;

    if (!clientId || !tourneeId || capaciteRestante === undefined || clientSeaux === undefined) {
      return NextResponse.json(
          { feasible: false, raisons: ["Parametres manquants"], capaciteRestante: 0 } satisfies FeasibilityResponse,
          { status: 400 }
      );
    }

    const raisons: string[] = [];

    // Vérification capacité
    if (clientSeaux > capaciteRestante) {
      raisons.push("Capacité insuffisante pour cette tournée");
    }

    // Vérification disponibilité du client sur ce jour
    if (jourKey) {
      const labelJour = JOUR_LABELS[jourKey] ?? jourKey;
      const okJour = await hasDisponibiliteJour(clientId, labelJour);
      if (!okJour) {
        raisons.push(`Client indisponible le ${labelJour}`);
      }
    }

    const feasible = raisons.length === 0;
    const capaciteApres = feasible ? Math.max(0, capaciteRestante - clientSeaux) : capaciteRestante;

    return NextResponse.json(
        { feasible, raisons, capaciteRestante: capaciteApres } satisfies FeasibilityResponse,
        { status: 200 }
    );
  } catch (error) {
    console.error("[API feasibility]", error);
    return NextResponse.json(
        { feasible: false, raisons: ["Erreur serveur"], capaciteRestante: 0 } satisfies FeasibilityResponse,
        { status: 500 }
    );
  }
}