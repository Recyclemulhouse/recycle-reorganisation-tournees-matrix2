// Relais vers le serveur OSRM de l'application, pour le tracé des tournées sur la carte.
// Remplace le serveur public de démonstration router.project-osrm.org (non prévu pour la production,
// et qui envoyait les coordonnées des clients à un tiers).
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const OSRM_URL = process.env.OSRM_URL || `http://localhost:${process.env.OSRM_PORT || 5000}`;
// Seul le calcul d'itinéraire est relayé : route/v1/driving/lng,lat;lng,lat...
const CHEMIN_AUTORISE = /^route\/v1\/driving\/[-0-9.,;]+$/;

export async function GET(req: NextRequest, { params }: { params: { chemin: string[] } }) {
    const chemin = params.chemin.map(decodeURIComponent).join("/");
    if (!CHEMIN_AUTORISE.test(chemin)) {
        return NextResponse.json({ code: "InvalidUrl", message: "Chemin OSRM non autorisé" }, { status: 400 });
    }
    try {
        const res = await fetch(`${OSRM_URL}/${chemin}${req.nextUrl.search}`, { cache: "no-store" });
        const corps = await res.text();
        return new NextResponse(corps, { status: res.status, headers: { "content-type": "application/json" } });
    } catch {
        return NextResponse.json({ code: "Unreachable", message: "Serveur OSRM injoignable" }, { status: 502 });
    }
}
