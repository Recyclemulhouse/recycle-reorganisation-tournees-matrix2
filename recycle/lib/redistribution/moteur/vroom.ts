import type { AppelVroom, VroomProbleme, VroomSolution } from "./types";

/** Appel HTTP à vroom-express (ou au script local scripts/vroom-http-local.mjs) */
export function appelVroomHttp(url: string = process.env.VROOM_URL || "http://localhost:3002"): AppelVroom {
    return async (probleme: VroomProbleme): Promise<VroomSolution> => {
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(probleme),
        });
        const texte = await res.text();
        let json: VroomSolution;
        try {
            json = JSON.parse(texte);
        } catch {
            throw new Error(`Réponse VROOM illisible (HTTP ${res.status}) : ${texte.slice(0, 200)}`);
        }
        // vroom-express renvoie le JSON d'erreur avec un statut HTTP d'erreur : on garde le code VROOM
        if (!res.ok && json.code === undefined) json.code = res.status;
        return json;
    };
}
