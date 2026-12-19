import { ArretPE, ResultatArretPE, ResultatPE, StatutPE } from "./types";
import { FaisabiliteError } from "./errors";

/**
 * Évalue la faisabilité d'une tournée arrêt par arrêt.
 * Logique binaire : un arrêt est REALISABLE si l'arrivée + service tient
 * dans la fenêtre d'ouverture, IRREALISABLE sinon.
 *
 * Retourne toujours un ResultatPE — y compris quand le statut global
 * est IRREALISABLE. L'appelant doit vérifier resultat.statut pour réagir.
 *
 * @throws FaisabiliteError si la liste est vide ou si des données sont manquantes
 */
export function evaluerTournee(arrets: ArretPE[]): ResultatPE {
    if (!arrets || arrets.length === 0) {
        throw new FaisabiliteError("La liste d'arrêts est vide.");
    }
    const resultatsArretes: ResultatArretPE[] = [];
    for (const arret of arrets) {
        if (
            arret.heureArrivee === undefined ||
            arret.ouvertureDebut === undefined ||
            arret.ouvertureFin === undefined
        ) {
            throw new FaisabiliteError(
                `Données manquantes pour l'arrêt ${arret.nom} (id: ${arret.id}).`
            );
        }
        const heureFinService = arret.heureArrivee + arret.tempsService;
        const marge = arret.ouvertureFin - heureFinService;

        // Binaire : arrivée après fermeture OU service qui déborde = irréalisable
        const statut: StatutPE =
            arret.heureArrivee > arret.ouvertureFin || heureFinService > arret.ouvertureFin
                ? "IRREALISABLE"
                : "REALISABLE";

        resultatsArretes.push({
            id: arret.id,
            nom: arret.nom,
            statut,
            margeSecondes: marge,
        });
    }
    const statutGlobal = calculerStatutGlobal(resultatsArretes);
    const score = calculerScore(resultatsArretes);
    const arretsARisque = resultatsArretes.filter((a) => a.statut !== "REALISABLE");
    return {
        statut: statutGlobal,
        arretsARisque,
        score,
    };
}

/**
 * Le statut global est le pire statut individuel :
 * IRREALISABLE > REALISABLE
 */
function calculerStatutGlobal(resultats: ResultatArretPE[]): StatutPE {
    if (resultats.some((r) => r.statut === "IRREALISABLE")) return "IRREALISABLE";
    return "REALISABLE";
}

/**
 * Score entre 0 et 1 : ratio d'arrêts réalisables.
 */
function calculerScore(resultats: ResultatArretPE[]): number {
    if (resultats.length === 0) return 0;
    const total = resultats.reduce(
        (acc, r) => (r.statut === "REALISABLE" ? acc + 1 : acc),
        0
    );
    return total / resultats.length;
}