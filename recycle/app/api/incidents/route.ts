import { NextResponse } from "next/server";
import { enregistrerIncidentEtMettreEnAttente } from "../../../lib/actionsIncident";

export async function POST(req: Request) {
  try {
    const { entrepriseId, collecteurId, type, commentaire, tourneeId } = await req.json();

    // // 1. Validation des données obligatoires
    if (!entrepriseId || !type) {
      return NextResponse.json({ error: "Données manquantes" }, { status: 400 });
    }

    const result = await enregistrerIncidentEtMettreEnAttente({
      entrepriseId,
      collecteurId,
      tourneeId,
      type,
      commentaire,
    });

    return NextResponse.json({ success: true, ...result });

  } catch (err) {
    console.error("❌ API Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}