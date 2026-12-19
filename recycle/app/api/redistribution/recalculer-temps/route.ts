import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DEPOT = { lat: 47.7620, lng: 7.3594 };
const OSRM_URL = `http://localhost:${process.env.OSRM_PORT || 5000}`;

// Haversine fallback — straight-line distance × road factor
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2
        + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function estimerSansOSRM(points: { lat: number; lng: number }[]): { duree: number; distance: number } {
    const ROAD_FACTOR = 1.35; // routes ≈ 35% plus longues que la ligne droite
    const VITESSE_KMH = 30;  // vitesse moyenne urbaine
    const ARRET_MIN   = 5;   // 5 min par arrêt (chargement/déchargement)

    let totalKm = 0;
    let prev = DEPOT;
    for (const p of points) {
        totalKm += haversineKm(prev.lat, prev.lng, p.lat, p.lng);
        prev = p;
    }
    totalKm += haversineKm(prev.lat, prev.lng, DEPOT.lat, DEPOT.lng);
    totalKm *= ROAD_FACTOR;

    const tempsTrajet = (totalKm / VITESSE_KMH) * 60;
    const tempsArrets = points.length * ARRET_MIN;
    return {
        duree: Math.round(tempsTrajet + tempsArrets),
        distance: Math.round(totalKm * 10) / 10,
    };
}

interface TourneeInput {
    tourneeId: string;
    points: { lat: number; lng: number }[];
}

export async function POST(request: NextRequest) {
    try {
        const { tournees } = (await request.json()) as { tournees: TourneeInput[] };

        if (!tournees?.length) {
            return NextResponse.json({ success: true, dureeParTournee: {}, distanceParTournee: {} });
        }

        const dureeParTournee: Record<string, number> = {};
        const distanceParTournee: Record<string, number> = {};

        for (const t of tournees) {
            if (t.points.length === 0) continue;

            // Try OSRM first
            const coords = [
                `${DEPOT.lng},${DEPOT.lat}`,
                ...t.points.map((p) => `${p.lng},${p.lat}`),
                `${DEPOT.lng},${DEPOT.lat}`,
            ].join(";");

            try {
                const res = await fetch(`${OSRM_URL}/route/v1/driving/${coords}?overview=false`, {
                    signal: AbortSignal.timeout(3000),
                });
                if (res.ok) {
                    const data = await res.json();
                    if (data.code === "Ok" && data.routes?.[0]) {
                        dureeParTournee[t.tourneeId] = Math.round(data.routes[0].duration / 60);
                        distanceParTournee[t.tourneeId] = Math.round(data.routes[0].distance / 100) / 10;
                        continue;
                    }
                }
            } catch {
                // OSRM down — fallback below
            }

            // Fallback: Haversine estimation
            const est = estimerSansOSRM(t.points);
            dureeParTournee[t.tourneeId] = est.duree;
            distanceParTournee[t.tourneeId] = est.distance;
        }

        return NextResponse.json({ success: true, dureeParTournee, distanceParTournee });

    } catch (error: any) {
        console.error("[API recalculer-temps]", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
