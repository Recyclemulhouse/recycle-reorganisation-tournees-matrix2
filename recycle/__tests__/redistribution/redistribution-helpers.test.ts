/**
 * Tests unitaires — helpers redistribution (suite)
 *
 * Couvre :
 * - quotaParTournee : calcul équilibrage VROOM (ceil(totalSeaux / nbTournees) + MARGE)
 * - getInitiales : extraction initiales depuis nom collecteur
 * - formatRelativeDate : affichage date relative (Aujourd'hui, Hier, Il y a N jours)
 */

// ── Helpers copiés depuis les sources ─────────────────────────────────────────

const MARGE_EQUILIBRAGE = 5;

function quotaParTournee(totalSeaux: number, nbTournees: number): number {
    if (nbTournees <= 0) return totalSeaux + MARGE_EQUILIBRAGE;
    return Math.ceil(totalSeaux / nbTournees) + MARGE_EQUILIBRAGE;
}

function getInitiales(nom: string): string {
    return nom.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

function formatRelativeDate(dateStr: string): string {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((today.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return ""; // date future — cas impossible en prod
    if (diff === 0) return "Aujourd'hui";
    if (diff === 1) return "Hier";
    if (diff < 7) return `Il y a ${diff} jours`;
    return "";
}

// ── Tests : quotaParTournee ───────────────────────────────────────────────────

describe("quotaParTournee", () => {

    test("cas nominal : 20 seaux / 2 tournées = ceil(10) + 5 = 15", () => {
        expect(quotaParTournee(20, 2)).toBe(15);
    });

    test("cas nominal : 30 seaux / 3 tournées = ceil(10) + 5 = 15", () => {
        expect(quotaParTournee(30, 3)).toBe(15);
    });

    test("division non entière : 25 seaux / 3 tournées = ceil(8.33) + 5 = 14", () => {
        expect(quotaParTournee(25, 3)).toBe(14);
    });

    test("1 seule tournée : reçoit tout + marge", () => {
        expect(quotaParTournee(50, 1)).toBe(55);
    });

    test("0 seaux : quota = 0 + marge = 5", () => {
        expect(quotaParTournee(0, 2)).toBe(5);
    });

    test("0 tournées : ne crash pas, retourne totalSeaux + marge", () => {
        expect(quotaParTournee(20, 0)).toBe(25);
    });

    test("la marge est toujours ajoutée (MARGE = 5)", () => {
        // ceil(86/4) = 22, + 5 = 27
        expect(quotaParTournee(86, 4)).toBe(27);
    });

    test("quota toujours >= marge seule", () => {
        const quota = quotaParTournee(1, 10);
        expect(quota).toBeGreaterThanOrEqual(MARGE_EQUILIBRAGE);
    });

    test("grand nombre de seaux : 1000 seaux / 4 tournées = 255", () => {
        expect(quotaParTournee(1000, 4)).toBe(255);
    });
});

// ── Tests : getInitiales ──────────────────────────────────────────────────────

describe("getInitiales", () => {

    test("nom complet standard : 'Collecteur Recycle 1' → 'CR'", () => {
        expect(getInitiales("Collecteur Recycle 1")).toBe("CR");
    });

    test("deux mots : 'Martin Dupont' → 'MD'", () => {
        expect(getInitiales("Martin Dupont")).toBe("MD");
    });

    test("un seul mot : 'Kim' → 'K'", () => {
        expect(getInitiales("Kim")).toBe("K");
    });

    test("nom vide : '' → ''", () => {
        expect(getInitiales("")).toBe("");
    });

    test("espaces multiples ignorés : '  Jean   Paul  ' → 'JP'", () => {
        expect(getInitiales("  Jean   Paul  ")).toBe("JP");
    });

    test("majuscules forcées : 'jean dupont' → 'JD'", () => {
        expect(getInitiales("jean dupont")).toBe("JD");
    });

    test("plus de 2 mots : seuls les 2 premiers comptent", () => {
        expect(getInitiales("Collecteur Recycle Deux")).toBe("CR");
    });

    test("un mot avec chiffre : 'Recycle1' → 'R'", () => {
        expect(getInitiales("Recycle1")).toBe("R");
    });
});

// ── Tests : formatRelativeDate ────────────────────────────────────────────────

describe("formatRelativeDate", () => {

    function dateIl(joursAvant: number): string {
        const d = new Date();
        d.setDate(d.getDate() - joursAvant);
        return d.toISOString().slice(0, 10);
    }

    test("aujourd'hui → 'Aujourd'hui'", () => {
        expect(formatRelativeDate(dateIl(0))).toBe("Aujourd'hui");
    });

    test("hier → 'Hier'", () => {
        expect(formatRelativeDate(dateIl(1))).toBe("Hier");
    });

    test("il y a 2 jours → 'Il y a 2 jours'", () => {
        expect(formatRelativeDate(dateIl(2))).toBe("Il y a 2 jours");
    });

    test("il y a 6 jours → 'Il y a 6 jours'", () => {
        expect(formatRelativeDate(dateIl(6))).toBe("Il y a 6 jours");
    });

    test("il y a 7 jours → '' (vide, affiche la date brute)", () => {
        expect(formatRelativeDate(dateIl(7))).toBe("");
    });

    test("il y a 14 jours → '' (vide)", () => {
        expect(formatRelativeDate(dateIl(14))).toBe("");
    });

    test("date future → '' (diff < 0, géré explicitement)", () => {
        const demain = new Date();
        demain.setDate(demain.getDate() + 1);
        const result = formatRelativeDate(demain.toISOString().slice(0, 10));
        // diff < 0 → aucun cas ne match → retourne ""
        expect(result).toBe("");
    });
});