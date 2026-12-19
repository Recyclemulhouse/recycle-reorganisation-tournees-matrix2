// app/api/jours-feries/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getJoursFeries } from "@/lib/joursFeries";

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const year = Number(searchParams.get("year")) || 2026;

    const feries = getJoursFeries(year);
    return NextResponse.json({ feries });
}