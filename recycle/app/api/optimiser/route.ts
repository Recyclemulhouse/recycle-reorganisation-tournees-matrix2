import { NextRequest, NextResponse } from "next/server";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { ssl: false });
const DEPOT = [7.3594, 47.7620]; // [lng, lat] para VROOM
const VROOM_URL = process.env.VROOM_URL || "http://localhost:3002";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const perimetre = searchParams.get("perimetre"); // "semaine" o "tournee"
        const vehiculoNom = searchParams.get("vehiculo_nom") || "Jumpy 1";

        // --- MODO SEMANA ---
        if (perimetre === "semaine") {
            const vehiculos = await sql`SELECT id, nom, capacite FROM vehicule`;
            const empresasPool = await sql`
                SELECT id, raison_sociale, adresse_lat, adresse_lng, nb_seaux_theorique_22l
                FROM entreprise
                WHERE adresse_lat IS NOT NULL AND adresse_lng IS NOT NULL
                LIMIT 100
            `;

            if (empresasPool.length === 0) return NextResponse.json({ error: "No hay empresas" });

            const resultadosSemana = [];
            const paradasPorDia = Math.ceil(empresasPool.length / 5);

            for (let i = 0; i < 5; i++) {
                const fecha = new Date();
                fecha.setDate(fecha.getDate() + i);
                const fechaStr = fecha.toISOString().split('T')[0];

                const [nuevaT] = await sql`
                    INSERT INTO tournee (nom, date_tournee, statut_tournee)
                    VALUES (${`Semaine - Jour ${i + 1}`}, ${fechaStr}, 'PLANIFIÉ') RETURNING id
                `;

                const empresasDia = empresasPool.slice(i * paradasPorDia, (i + 1) * paradasPorDia);
                if (empresasDia.length === 0) continue;

                // Appelle a vroom simplifie pour l'exemple
                resultadosSemana.push({ dia: i + 1, tournee_id: nuevaT.id, paradas: empresasDia.length });
            }

            return NextResponse.json({ success: true, resultadoSemanal: resultadosSemana });
        }

        // --- MODE JOUR / TOURNEE UNIQUE ---
  // --- MODE JOUR / REPARTITION MULTI-VEHICULES ---
else {
    // 1. Obtenir tout les vehicules actifs (pour separer entre les 3)
    const vehiculos = await sql`
        SELECT id, nom, capacite FROM vehicule WHERE activo = true
    `;

    if (vehiculos.length === 0) return NextResponse.json({ error: "No hay vehículos disponibles" }, { status: 404 });

    // 2. Obtenir les entreprises (UUID est 'entreprise')
    const empresas = await sql`
        SELECT 
            entreprise as id, 
            raison_sociale as nom, 
            adresse_lat as lat, 
            adresse_lng as lng, 
            nb_seaux_theorique_22l as seaux
        FROM entreprise
        WHERE adresse_lat IS NOT NULL AND archived = false
        LIMIT 50 -- Aumentamos el límite para que haya trabajo para los 3
    `;

    // 3. Prepare les vehicules pour VROOM
    const vroomVehicles = vehiculos.map((v, idx) => ({
        id: idx,
        description: v.nom,
        start: DEPOT,
        end: DEPOT,
        capacity: [v.capacite || 100], // Utilise la capacite reele sur la table 
        skills: [idx] // Optionelle: pour forcer les tournees spécifiques
    }));

    // 4. Prepare les Jobs
    const jobs = empresas.map((e, index) => ({
        id: index,
        description: e.nom,
        location: [e.lng, e.lat],
        amount: [e.seaux || 1]
    }));

    // 5. Appel a VROOM
    const vroomRes = await fetch(VROOM_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicles: vroomVehicles, jobs, options: { g: true } }),
    });

    const result = await vroomRes.json();

    // 6. Formate le resultat pour kanban (Repartido)
    // Initialise l'objet avec tout les vehicules trouvées
    const finalKanban: Record<string, any[]> = {};
    vehiculos.forEach(v => { finalKanban[String(v.id)] = []; });

    if (result.code === 0 && result.routes) {
        // VROOM as repartie le travail 
        result.routes.forEach((route: any) => {
            // On recherche l'id reel du vehicule basé sur l'index de vroom 
            const vehiculoReal = vehiculos[route.vehicle];
            const key = String(vehiculoReal.id);

            finalKanban[key] = route.steps
                .filter((s: any) => s.type === "job")
                .map((step: any) => {
                    const empresaOriginal = empresas[step.id];
                    return {
                        id: String(empresaOriginal.id),
                        nom: empresaOriginal.nom,
                        seaux: empresaOriginal.seaux || 0,
                        lat: empresaOriginal.lat,
                        lng: empresaOriginal.lng,
                        isNew: true,
                        statutPE: "REALISABLE"
                    };
                });
        });
    } else {
        // Fallback:  Si VROOM ne fonctionne pas , repartir equitativament "a main" pour le moment
        empresas.forEach((e, idx) => {
            const vehiculoAsignado = vehiculos[idx % vehiculos.length];
            finalKanban[String(vehiculoAsignado.id)].push({
                id: String(e.id),
                nom: e.nom,
                seaux: e.seaux || 0,
                isNew: true,
                statutPE: "REALISABLE"
            });
        });
    }

    return NextResponse.json({ success: true, resultado: finalKanban });
}

    } catch (error: any) {
        console.error("Error API:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { tournees } = body;

        if (!tournees) {
            return NextResponse.json({ error: "No hay datos de tournees" }, { status: 400 });
        }

        // iterer l'objet envoye depuis le frontend 
        for (const [vehiculoId, clientes] of Object.entries(tournees)) {
            const clientesArray = clientes as any[];

            //Mise a jour de chaque entreprise dans la bdd 
            for (let i = 0; i < clientesArray.length; i++) {
                const cliente = clientesArray[i];

                await sql`
                    UPDATE entreprise 
                    SET 
                        -- Aquí puedes actualizar el vehículo asignado o el orden
                        -- Por ejemplo, asumiendo que tienes una columna 'vehiculo_actual_id'
                        nb_seaux_theorique_22l = ${cliente.seaux}
                    WHERE id = ${cliente.id}
                `;
            }
        }

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Error al guardar en BD:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}