import { evaluerTournee } from "../../lib/redistribution/procedureEvaluation";
import { FaisabiliteError } from "../../lib/redistribution/errors";
import type { ArretPE } from "../../lib/redistribution/types";

const TEMPS_SERVICE = 15 * 60;

function arretOk(id: number): ArretPE {
    return {
        id,
        nom: `Arret ${id}`,
        heureArrivee: 9 * 3600,
        ouvertureDebut: 8 * 3600,
        ouvertureFin: 12 * 3600,
        tempsService: TEMPS_SERVICE,
        waitingTime: 0,
    };
}

function arretFerme(id: number): ArretPE {
    return {
        id,
        nom: `Arret ${id}`,
        heureArrivee: 13 * 3600,
        ouvertureDebut: 8 * 3600,
        ouvertureFin: 12 * 3600,
        tempsService: TEMPS_SERVICE,
        waitingTime: 0,
    };
}

function arretDebordement(id: number): ArretPE {
    return {
        id,
        nom: `Arret ${id}`,
        heureArrivee: 11 * 3600 + 50 * 60,
        ouvertureDebut: 8 * 3600,
        ouvertureFin: 12 * 3600,
        tempsService: TEMPS_SERVICE,
        waitingTime: 0,
    };
}

describe("Nominal : tournée réalisable", () => {
    it("retourne REALISABLE si tous les arrêts tiennent dans la fenêtre", () => {
        const resultat = evaluerTournee([arretOk(1), arretOk(2), arretOk(3)]);
        expect(resultat.statut).toBe("REALISABLE");
        expect(resultat.arretsARisque).toHaveLength(0);
        expect(resultat.score).toBe(1);
    });
});

describe("Nominal : tournée irréalisable", () => {
    it("retourne IRREALISABLE si un arret est ferme a l'heure d'arrivee", () => {
        const resultat = evaluerTournee([arretOk(1), arretFerme(2), arretOk(3)]);
        expect(resultat.statut).toBe("IRREALISABLE");
        expect(resultat.arretsARisque).toHaveLength(1);
        expect(resultat.arretsARisque[0].id).toBe(2);
        expect(resultat.score).toBeCloseTo(2 / 3);
    });

    it("retourne IRREALISABLE si le service deborde la fermeture", () => {
        const resultat = evaluerTournee([arretDebordement(1)]);
        expect(resultat.statut).toBe("IRREALISABLE");
        expect(resultat.score).toBe(0);
    });
});

describe("Nominal : tous les arrets irrealisables", () => {
    it("retourne IRREALISABLE avec tous les arrets en arretsARisque", () => {
        const resultat = evaluerTournee([arretFerme(1), arretFerme(2), arretFerme(3)]);
        expect(resultat.statut).toBe("IRREALISABLE");
        expect(resultat.arretsARisque).toHaveLength(3);
        expect(resultat.score).toBe(0);
    });
});

describe("Nominal : mix sur 5 arrets", () => {
    it("identifie 2 irrealisables parmi 5 arrets", () => {
        const arrets: ArretPE[] = [
            arretOk(1),
            arretFerme(2),
            arretOk(3),
            arretDebordement(4),
            arretOk(5),
        ];
        const resultat = evaluerTournee(arrets);
        expect(resultat.statut).toBe("IRREALISABLE");
        expect(resultat.arretsARisque).toHaveLength(2);
        expect(resultat.score).toBeCloseTo(3 / 5);
    });
});

describe("Nominal : score mixte", () => {
    it("retourne score 0.75 pour 3 realisables et 1 irrealisable sur 4", () => {
        const resultat = evaluerTournee([arretOk(1), arretOk(2), arretOk(3), arretFerme(4)]);
        expect(resultat.statut).toBe("IRREALISABLE");
        expect(resultat.score).toBe(0.75);
    });
});
describe("Limite : un seul arret", () => {
    it("ne plante pas sur une liste a 1 element realisable", () => {
        const resultat = evaluerTournee([arretOk(1)]);
        expect(resultat.statut).toBe("REALISABLE");
        expect(resultat.score).toBe(1);
    });
});

describe("Limite : arrivee a la fermeture", () => {
    it("retourne IRREALISABLE si arrivee = fermeture (service deborde)", () => {
        const arret: ArretPE = {
            id: 1,
            nom: "Arret limite",
            heureArrivee: 12 * 3600,
            ouvertureDebut: 8 * 3600,
            ouvertureFin: 12 * 3600,
            tempsService: TEMPS_SERVICE,
            waitingTime: 0,
        };
        expect(evaluerTournee([arret]).statut).toBe("IRREALISABLE");
    });
});

describe("Nominal : arrivee avant ouverture", () => {
    it("retourne REALISABLE si arrivee avant ouverture (attente)", () => {
        const arret: ArretPE = {
            id: 1,
            nom: "Trop tot",
            heureArrivee: 7 * 3600,
            ouvertureDebut: 8 * 3600,
            ouvertureFin: 18 * 3600,
            tempsService: TEMPS_SERVICE,
            waitingTime: 60 * 60,
        };
        expect(evaluerTournee([arret]).statut).toBe("REALISABLE");
    });
});

describe("Erreur : liste vide", () => {
    it("leve FaisabiliteError si le tableau est vide", () => {
        expect(() => evaluerTournee([])).toThrow(FaisabiliteError);
    });
});

describe("Erreur : horaires manquants", () => {
    it("leve FaisabiliteError si ouvertureFin est undefined", () => {
        const arret = {
            id: 1,
            nom: "Casse",
            heureArrivee: 9 * 3600,
            ouvertureDebut: 8 * 3600,
            tempsService: TEMPS_SERVICE,
            waitingTime: 0,
        } as unknown as ArretPE;
        expect(() => evaluerTournee([arret])).toThrow(FaisabiliteError);
    });

    it("leve FaisabiliteError si heureArrivee est undefined", () => {
        const arret = {
            id: 1,
            nom: "Sans arrivee",
            ouvertureDebut: 8 * 3600,
            ouvertureFin: 12 * 3600,
            tempsService: TEMPS_SERVICE,
            waitingTime: 0,
        } as unknown as ArretPE;
        expect(() => evaluerTournee([arret])).toThrow(FaisabiliteError);
    });
});
