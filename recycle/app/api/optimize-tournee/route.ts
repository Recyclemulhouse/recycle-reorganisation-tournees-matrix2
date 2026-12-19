import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/app/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type OptimizationRequest = {
  collecteurId: string;
  dateDebut: string;
  dateFin: string;
  capacities?: number[];
  maxStops?: number;
};

type DbRow = {
  entreprise: string;
  raison_sociale: string;
  adresse_lat: number | null;
  adresse_lng: number | null;
  nb_seaux_theorique_5l: number | null;
  nb_seaux_theorique_22l: number | null;
  nb_seaux_theorique_120l: number | null;
  tournee_id: string;
  date: string;
};

const DEPOT = {
  lat: 47.761960679744554,
  lng: 7.3594077260622095,
};

function toRad(value: number): number {
  return (value * Math.PI) / 180;
}

function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const earthRadiusMeters = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  return Math.round(2 * earthRadiusMeters * Math.asin(Math.sqrt(h)));
}

function buildDistanceMatrix(points: Array<{ lat: number; lng: number }>): number[][] {
  return points.map((fromPoint) =>
    points.map((toPoint) => {
      if (fromPoint === toPoint) return 0;
      return haversineMeters(fromPoint.lat, fromPoint.lng, toPoint.lat, toPoint.lng);
    })
  );
}

function buildDemand(row: DbRow): number {
  return (
    (row.nb_seaux_theorique_5l ?? 0) +
    (row.nb_seaux_theorique_22l ?? 0) +
    (row.nb_seaux_theorique_120l ?? 0)
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as OptimizationRequest;
    const { collecteurId, dateDebut, dateFin } = body;

    if (!collecteurId || !dateDebut || !dateFin) {
      return NextResponse.json(
        { success: false, error: 'Parametres manquants: collecteurId, dateDebut, dateFin' },
        { status: 400 }
      );
    }

    const maxStops = Math.max(1, Math.min(body.maxStops ?? 5, 25));
    const capacities = body.capacities && body.capacities.length > 0 ? body.capacities : [400];

    const result = await sql.query(
      `
      SELECT
        te.entreprise,
        e.raison_sociale,
        e.adresse_lat,
        e.adresse_lng,
        e.nb_seaux_theorique_5l,
        e.nb_seaux_theorique_22l,
        e.nb_seaux_theorique_120l,
        te.tournee_id,
        te.date
      FROM TourneeEntreprise te
      JOIN Entreprise e ON te.entreprise = e.entreprise
      WHERE te.collecteur_id = $1
        AND te.date >= $2
        AND te.date <= $3
        AND e.adresse_lat IS NOT NULL
        AND e.adresse_lng IS NOT NULL
      ORDER BY te.date, te.tournee_id, te.tournee_entreprise_index
      LIMIT $4
      `,
      [collecteurId, dateDebut, dateFin, maxStops]
    );

    if (result.rows.length < 2) {
      return NextResponse.json(
        {
          success: false,
          error: 'Pas assez de points pour optimiser (minimum 2 entreprises avec coordonnees).',
          count: result.rows.length,
        },
        { status: 400 }
      );
    }

    const points = [
      { lat: DEPOT.lat, lng: DEPOT.lng },
      ...result.rows.map((row) => ({ lat: Number(row.adresse_lat), lng: Number(row.adresse_lng) })),
    ];

    const distances = buildDistanceMatrix(points);
    const demands = [0, ...result.rows.map(buildDemand)];

    const solverUrl = `${process.env.ORTOOLS_SOLVER_URL ?? 'http://localhost:8000'}/solve-route`;

    const solverRes = await fetch(solverUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ distances, demands, capacities }),
      cache: 'no-store',
    });

    if (!solverRes.ok) {
      const text = await solverRes.text();
      return NextResponse.json(
        { success: false, error: `Solver HTTP ${solverRes.status}: ${text}` },
        { status: 502 }
      );
    }

    const optimization = await solverRes.json();

    if (optimization?.status !== 'success' || !Array.isArray(optimization?.routes)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Le solver n\'a pas retourne de solution exploitable.',
          solver: optimization,
        },
        { status: 422 }
      );
    }

    const firstRoute: number[] = optimization.routes[0] ?? [];
    const orderedStops = firstRoute
      .filter((idx: number) => idx !== 0)
      .map((idx: number) => result.rows[idx - 1])
      .filter(Boolean)
      .map((row: DbRow) => ({
        entreprise: row.entreprise,
        raison_sociale: row.raison_sociale,
        tournee_id: row.tournee_id,
        date: row.date,
      }));

    return NextResponse.json(
      {
        success: true,
        inputCount: result.rows.length,
        capacities,
        demands,
        routes: optimization.routes,
        orderedStops,
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: 'Erreur serveur: ' + (error instanceof Error ? error.message : 'Erreur inconnue'),
      },
      { status: 500 }
    );
  }
}
