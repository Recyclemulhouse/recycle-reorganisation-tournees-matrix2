import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import postgres from "postgres";
import { auth } from "@/auth";
import { annulerRedistribution, ErreurEnregistrement } from "@/lib/redistribution/moteur/enregistrement";
import { aujourdhuiParis } from "@/lib/redistribution/moteur/jours";

export const dynamic = "force-dynamic";
const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

/**
 * @swagger
 * /api/redistribution/annuler-redistribution:
 *   post:
 *     tags: [Redistribution]
 *     summary: Annule une redistribution validée, tant que les collectes concernées ne sont pas passées
 */
export async function POST(request: NextRequest) {
    const corps = await request.json().catch(() => ({}));
    const id = typeof corps.redistributionId === "string" ? corps.redistributionId : "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
        return NextResponse.json({ success: false, error: "redistributionId requis" }, { status: 400 });
    }
    const session = await auth();
    try {
        const resultat = await annulerRedistribution(
            sql, id, process.env.REDISTRIBUTION_AUJOURDHUI || aujourdhuiParis(), Number(session?.user?.id) || null,
        );
        revalidatePath("/planning-redistribution");
        revalidatePath("/dashboard/tournee");
        return NextResponse.json({ success: true, ...resultat });
    } catch (error) {
        if (error instanceof ErreurEnregistrement) {
            return NextResponse.json({ success: false, error: error.message }, { status: error.statut });
        }
        console.error("[API annuler-redistribution]", error);
        return NextResponse.json({ success: false, error: "Erreur lors de l'annulation" }, { status: 500 });
    }
}
