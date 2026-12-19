import { NextResponse } from "next/server";
import { approuverEnvoiIncident } from "../../../../lib/actionsIncident";

export async function POST(req: Request) {
  try {
    const { incidentId, message } = await req.json();

    if (!incidentId) {
      return NextResponse.json({ error: "incidentId manquant" }, { status: 400 });
    }

    const result = await approuverEnvoiIncident(incidentId, message);

    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    console.error("❌ API Error (approve):", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
