import { NextResponse } from 'next/server';
import { sql } from '@/app/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type AnyRow = Record<string, any>;

type RoutePoint = {
  lat: number;
  lng: number;
  name: string;
  ordre: number;
};

function pickFirst(row: AnyRow, keys: string[]) {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) {
      return row[key];
    }
  }
  return null;
}

export async function GET() {
  try {
    const { rows } = await sql.query(`
      SELECT *
      FROM tournee_optimisee
      ORDER BY nom_tournee, ordre;
    `);

    const groups = new Map<string, { id: string; name: string; date: string | null; points: RoutePoint[] }>();

    for (const row of rows as AnyRow[]) {
      const idRaw =
        pickFirst(row, ['nom_tournee', 'tournee_id', 'route_id', 'vehicule', 'vehicle_id']) ?? 'tournee';
      const routeId = String(idRaw);
      const routeNameRaw = pickFirst(row, ['nom_tournee', 'tournee_label', 'route_name', 'name']) ?? routeId;
      const routeName = String(routeNameRaw);

      const latRaw = pickFirst(row, ['lat', 'latitude', 'adresse_lat']);
      const lngRaw = pickFirst(row, ['lng', 'longitude', 'adresse_lng']);
      const lat = Number(latRaw);
      const lng = Number(lngRaw);

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        continue;
      }

      const ordreRaw = pickFirst(row, ['ordre', 'order_index', 'sequence', 'position']) ?? 0;
      const ordre = Number(ordreRaw);

      const nameRaw =
        pickFirst(row, ['raison_sociale', 'nom_client', 'entreprise_nom', 'name', 'entreprise']) ??
        `Stop ${ordre}`;

      const dateRaw = pickFirst(row, ['date_tournee', 'date', 'tournee_date']);
      const date = dateRaw ? new Date(dateRaw).toISOString() : null;

      if (!groups.has(routeId)) {
        groups.set(routeId, { id: routeId, name: routeName, date, points: [] });
      }

      groups.get(routeId)!.points.push({
        lat,
        lng,
        name: String(nameRaw),
        ordre: Number.isFinite(ordre) ? ordre : 0,
      });
    }

    const tournees = Array.from(groups.values()).map((group) => ({
      id: group.id,
      name: group.name,
      date: group.date,
      waypoints: group.points
        .sort((a, b) => a.ordre - b.ordre)
        .map((p) => ({ lat: p.lat, lng: p.lng, name: p.name })),
    }));

    return NextResponse.json({
      success: true,
      count: tournees.length,
      tournees,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: 'Erreur chargement tournee_optimisee: ' + (error instanceof Error ? error.message : 'Erreur inconnue'),
      },
      { status: 500 },
    );
  }
}
