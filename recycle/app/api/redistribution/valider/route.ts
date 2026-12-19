import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Ancienne validation : elle effaçait les arrêts des tournées concernées avant de les réécrire
 * (perte d'informations, statut 'annulee' incohérent). Remplacée par /api/redistribution/enregistrer.
 */
export async function POST() {
    return NextResponse.json(
        { success: false, error: "Route remplacée par /api/redistribution/enregistrer" },
        { status: 410 },
    );
}
