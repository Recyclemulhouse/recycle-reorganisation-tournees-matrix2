import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import postgres from "postgres";
import { auth } from "@/auth";
import { enregistrerRedistribution, ErreurEnregistrement, type DemandeEnregistrement } from "@/lib/redistribution/moteur/enregistrement";

export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/redistribution/enregistrer:
 *   post:
 *     tags: [Redistribution]
 *     summary: Enregistre une redistribution validée (sans effacer d'arrêts, avec retour arrière possible)
 */
export async function POST(request: NextRequest) {
    let corps: DemandeEnregistrement;
    try {
        corps = await request.json();
    } catch {
        return NextResponse.json({ success: false, error: "Corps JSON invalide" }, { status: 400 });
    }
    const session = await auth();
    const utilisateurId = Number(session?.user?.id) || null;
    try {
        const resultat = await enregistrerRedistribution(sql, {
            tourneeAnnuleeIds: corps.tourneeAnnuleeIds ?? [],
            mode: corps.mode === "optimisation" ? "optimisation" : "insertion",
            tournees: (corps.tournees ?? []).filter((t) => t?.tourneeId && Array.isArray(t.clientIds)),
            utilisateurId,
        });
        revalidatePath("/planning-redistribution");
        revalidatePath("/dashboard/tournee");
        return NextResponse.json({ success: true, ...resultat });
    } catch (error) {
        if (error instanceof ErreurEnregistrement) {
            return NextResponse.json({ success: false, error: error.message }, { status: error.statut });
        }
        console.error("[API enregistrer]", error);
        return NextResponse.json({ success: false, error: "Erreur lors de l'enregistrement" }, { status: 500 });
    }
}
