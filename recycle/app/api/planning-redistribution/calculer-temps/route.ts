import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });
const DEPOT = { lat: 47.7620, lng: 7.3594 };
const OSRM_URL = process.env.OSRM_URL || `http://localhost:${process.env.OSRM_PORT || 5000}`;

type WaypointRow = {
    tournee_id: string;
    adresse_lat: number;
    adresse_lng: number;
};

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { tourneeIds, date } = body as { tourneeIds?: string[]; date?: string };

        let ids: string[];
        if (tourneeIds?.length) {
            ids = tourneeIds;
        } else if (date) {
            const rows = await sql`
                SELECT tournee_id FROM tournee
                WHERE date = ${date}
                  AND duree_estimee_minutes IS NULL
                  AND statut_tournee IS DISTINCT FROM 'annulée'
            `;
            ids = rows.map((r) => r.tournee_id as string);
        } else {
            return NextResponse.json({ success: false, error: "tourneeIds ou date requis" }, { status: 400 });
        }

        if (ids.length === 0) {
            return NextResponse.json({ success: true, updated: 0 });
        }

        const waypoints = await sql`
            SELECT te.tournee_id, e.adresse_lat, e.adresse_lng
            FROM tourneeentreprise te
            JOIN entreprise e ON e.entreprise = te.entreprise
            WHERE te.tournee_id = ANY(${ids}::uuid[])
              AND e.adresse_lat IS NOT NULL
              AND e.adresse_lng IS NOT NULL
              AND e.adresse_lat <> 0
              AND e.adresse_lng <> 0
            ORDER BY te.tournee_id, te.tournee_entreprise_index
        ` as unknown as WaypointRow[];

        const parTournee = new Map<string, { lat: number; lng: number }[]>();
        waypoints.forEach((w) => {
            if (!parTournee.has(w.tournee_id)) parTournee.set(w.tournee_id, []);
            parTournee.get(w.tournee_id)!.push({ lat: w.adresse_lat, lng: w.adresse_lng });
        });

        let updated = 0;

        for (const [tourneeId, points] of parTournee.entries()) {
            if (points.length === 0) continue;

            const coords = [
                `${DEPOT.lng},${DEPOT.lat}`,
                ...points.map((p) => `${p.lng},${p.lat}`),
                `${DEPOT.lng},${DEPOT.lat}`,
            ].join(";");

            try {
                const res = await fetch(`${OSRM_URL}/route/v1/driving/${coords}?overview=false`);
                if (!res.ok) continue;
                const data = await res.json();
                if (data.code !== "Ok" || !data.routes?.[0]) continue;

                const route = data.routes[0];
                const dureeMinutes = Math.round(route.duration / 60);
                const distanceKm = Math.round(route.distance / 100) / 10;

                await sql`
                    UPDATE tournee
                    SET duree_estimee_minutes = ${dureeMinutes},
                        distance_estimee_km = ${distanceKm}
                    WHERE tournee_id = ${tourneeId}::uuid
                `;
                updated++;
            } catch (err) {
                console.error(`[OSRM] Erreur tournée ${tourneeId}:`, err);
            }
        }

        return NextResponse.json({ success: true, updated, total: ids.length });

    } catch (error: any) {
        console.error("[API calculer-temps]", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}