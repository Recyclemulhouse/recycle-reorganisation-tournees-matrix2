import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const date = searchParams.get("date");
        const tourneeIdExclue = searchParams.get("tournee_id_exclue");

        if (!date) {
            return NextResponse.json(
                { success: false, error: "date requise (format yyyy-MM-dd)", clients: [] },
                { status: 400 }
            );
        }

        // Récupérer les IDs des tournées annulées du jour
        const tourneeRows = tourneeIdExclue
            ? await sql`
                    SELECT tournee_id FROM tournee
                    WHERE date = ${date}::date
                      AND statut_tournee = 'annulée'
                      AND tournee_id != ${tourneeIdExclue}::uuid
            `
            : await sql`
                    SELECT tournee_id FROM tournee
                    WHERE date = ${date}::date
                      AND statut_tournee = 'annulée'
            `;

        const tourneeIds = tourneeRows.map((r: any) => r.tournee_id as string);

        const rows = tourneeIdExclue
            ? await sql`
                SELECT DISTINCT
                    e.entreprise,
                    e.raison_sociale,
                    e.adresse_lat,
                    e.adresse_lng,
                    e.nb_seaux_theorique_5l,
                    e.nb_seaux_theorique_22l,
                    e.nb_seaux_theorique_120l
                FROM tournee t
                    JOIN tourneeentreprise te ON te.tournee_id = t.tournee_id
                    JOIN entreprise e ON e.entreprise = te.entreprise
                WHERE t.date = ${date}::date
                  AND t.statut_tournee = 'annulée'
                  AND t.tournee_id != ${tourneeIdExclue}::uuid
                  AND e.archived = FALSE
                  AND e.adresse_lat IS NOT NULL
                  AND e.adresse_lng IS NOT NULL
                  AND e.adresse_lat <> 0
                  AND e.adresse_lng <> 0
                ORDER BY e.raison_sociale ASC
            `
            : await sql`
                SELECT DISTINCT
                    e.entreprise,
                    e.raison_sociale,
                    e.adresse_lat,
                    e.adresse_lng,
                    e.nb_seaux_theorique_5l,
                    e.nb_seaux_theorique_22l,
                    e.nb_seaux_theorique_120l
                FROM tournee t
                    JOIN tourneeentreprise te ON te.tournee_id = t.tournee_id
                    JOIN entreprise e ON e.entreprise = te.entreprise
                WHERE t.date = ${date}::date
                  AND t.statut_tournee = 'annulée'
                  AND e.archived = FALSE
                  AND e.adresse_lat IS NOT NULL
                  AND e.adresse_lng IS NOT NULL
                  AND e.adresse_lat <> 0
                  AND e.adresse_lng <> 0
                ORDER BY e.raison_sociale ASC
            `;

        const clients = rows.map((row: any) => {
            const seaux =
                Math.max(0, (row.nb_seaux_theorique_5l ?? 0)) +
                Math.max(0, (row.nb_seaux_theorique_22l ?? 0)) +
                Math.max(0, (row.nb_seaux_theorique_120l ?? 0));
            return {
                id: row.entreprise,
                nom: row.raison_sociale ?? "Entreprise",
                seaux: Math.max(1, seaux),
                isNew: true,
                lat: row.adresse_lat ?? undefined,
                lng: row.adresse_lng ?? undefined,
            };
        });

        const dateAffichage = new Date(date + "T00:00:00").toLocaleDateString("fr-FR", {
            weekday: "long", day: "numeric", month: "long"
        });

        console.log(`[API clients-journee] ${clients.length} clients annulés pour ${date}`);

        return NextResponse.json({ success: true, clients, date, dateAffichage, tourneeIds });

    } catch (error: any) {
        console.error("[API clients-journee]", error);
        return NextResponse.json(
            { success: false, error: "Erreur chargement clients journée", clients: [] },
            { status: 500 }
        );
    }
}