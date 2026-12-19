import { getJoursFeries } from "@/lib/joursFeries";

interface JourSemaine { date: string; label: string; }
interface DispoRow {
    entreprise: string;
    jour: string;
    matin_debut: string | null;
    matin_fin: string | null;
    apresmidi_debut: string | null;
    apresmidi_fin: string | null;
}

function getNext5WorkingDays(fromDate: Date): JourSemaine[] {
    const result: JourSemaine[] = [];
    const dayNames = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
    const date = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());

    let count = 0;
    while (count < 5) {
        date.setDate(date.getDate() + 1);
        const dow = date.getDay();
        const dateStr = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
        if (dow !== 0 && dow !== 6 && !getJoursFeries(date.getFullYear()).includes(dateStr)) {
            const dd = String(date.getDate()).padStart(2,'0');
            const mm = String(date.getMonth()+1).padStart(2,'0');
            result.push({ date: dateStr, label: `${dayNames[dow]} ${dd}/${mm}` });
            count++;
        }
    }
    return result;
}

function timeToSeconds(t: string | null): number | null {
    if (!t) return null;
    const parts = t.split(":").map(Number);
    if (parts.length < 2) return null;
    return parts[0] * 3600 + parts[1] * 60 + (parts[2] ?? 0);
}

function getFenetreOuverture(
    dispo: DispoRow,
    heureArrivee: number
): { debut: number; fin: number } | null {
    const matinDebut = timeToSeconds(dispo.matin_debut);
    const matinFin   = timeToSeconds(dispo.matin_fin);
    const apremDebut = timeToSeconds(dispo.apresmidi_debut);
    const apremFin   = timeToSeconds(dispo.apresmidi_fin);

    if (matinDebut !== null && matinFin !== null && heureArrivee <= matinFin) {
        return { debut: matinDebut, fin: matinFin };
    }
    if (apremDebut !== null && apremFin !== null) {
        return { debut: apremDebut, fin: apremFin };
    }
    if (matinDebut !== null && matinFin !== null) {
        return { debut: matinDebut, fin: matinFin };
    }
    return null;
}

const h = (heure: number, minutes = 0) => heure * 3600 + minutes * 60;

function dispoMock(
    matin_debut: string | null,
    matin_fin: string | null,
    apresmidi_debut: string | null = null,
    apresmidi_fin: string | null = null
): DispoRow {
    return { entreprise: "uuid", jour: "lundi", matin_debut, matin_fin, apresmidi_debut, apresmidi_fin };
}

describe("getNext5WorkingDays", () => {

    test("retourne exactement 5 jours", () => {
        const result = getNext5WorkingDays(new Date("2026-04-27"));
        expect(result).toHaveLength(5);
    });

    test("tous les jours retournés sont des jours ouvrés (pas samedi ni dimanche)", () => {
        const result = getNext5WorkingDays(new Date("2026-04-27"));
        result.forEach(({ date }) => {
            const dow = new Date(date).getDay();
            expect(dow).not.toBe(0);
            expect(dow).not.toBe(6);
        });
    });

    test("exclut le week-end — depuis un jeudi, J+1 = vendredi puis lundi", () => {
        const result = getNext5WorkingDays(new Date("2026-04-23"));
        expect(result[0].date).toBe("2026-04-24");
        expect(result[1].date).toBe("2026-04-27");
    });

    test("exclut le week-end — depuis un vendredi, J+1 = lundi", () => {
        const result = getNext5WorkingDays(new Date("2026-04-24"));
        expect(result[0].date).toBe("2026-04-27");
    });

    test("exclut le 1er mai (Fête du Travail)", () => {
        const result = getNext5WorkingDays(new Date("2026-04-30"));
        expect(result[0].date).not.toBe("2026-05-01");
        expect(result[0].date).toBe("2026-05-04");
    });

    test("exclut le 8 mai (Victoire 1945)", () => {
        const result = getNext5WorkingDays(new Date("2026-05-07"));
        expect(result[0].date).not.toBe("2026-05-08");
        expect(result[0].date).toBe("2026-05-11");
    });

    test("exclut le 26 décembre (Saint-Étienne — Alsace-Moselle)", () => {
        const result = getNext5WorkingDays(new Date("2026-12-24"));
        const dates = result.map((r) => r.date);
        expect(dates).not.toContain("2026-12-25");
        expect(dates).not.toContain("2026-12-26");
    });

    test("exclut le Vendredi Saint (Alsace-Moselle)", () => {
        const result = getNext5WorkingDays(new Date("2026-04-01"));
        const dates = result.map((r) => r.date);
        expect(dates).not.toContain("2026-04-03");
    });

    test("le label contient le jour abrégé et la date formatée", () => {
        const result = getNext5WorkingDays(new Date("2026-04-27"));
        expect(result[0].label).toMatch(/Mar 28\/04/);
    });

    test("les dates sont en ordre chronologique croissant", () => {
        const result = getNext5WorkingDays(new Date("2026-04-27"));
        for (let i = 1; i < result.length; i++) {
            expect(result[i].date > result[i - 1].date).toBe(true);
        }
    });

    test("depuis un dimanche, J+1 = lundi", () => {
        const result = getNext5WorkingDays(new Date("2026-04-26"));
        expect(result[0].date).toBe("2026-04-27");
    });
});

describe("timeToSeconds", () => {

    test("convertit 08:00:00 → 28800", () => {
        expect(timeToSeconds("08:00:00")).toBe(28800);
    });

    test("convertit 12:30:00 → 45000", () => {
        expect(timeToSeconds("12:30:00")).toBe(45000);
    });

    test("convertit 18:00:00 → 64800", () => {
        expect(timeToSeconds("18:00:00")).toBe(64800);
    });

    test("gère les secondes : 09:00:30 → 32430", () => {
        expect(timeToSeconds("09:00:30")).toBe(32430);
    });

    test("retourne null si t est null", () => {
        expect(timeToSeconds(null)).toBeNull();
    });

    test("retourne null si format invalide", () => {
        expect(timeToSeconds("invalide")).toBeNull();
    });

    test("gère le format sans secondes : 08:00 → 28800", () => {
        expect(timeToSeconds("08:00")).toBe(28800);
    });
});

describe("getFenetreOuverture", () => {

    test("retourne le créneau matin si arrivée avant matin_fin", () => {
        const dispo = dispoMock("08:00:00", "12:00:00");
        expect(getFenetreOuverture(dispo, h(9))).toEqual({ debut: h(8), fin: h(12) });
    });

    test("retourne le créneau après-midi si arrivée après matin_fin", () => {
        const dispo = dispoMock("08:00:00", "12:00:00", "13:00:00", "17:00:00");
        expect(getFenetreOuverture(dispo, h(14))).toEqual({ debut: h(13), fin: h(17) });
    });

    test("retourne matin si arrivée exactement à matin_fin", () => {
        const dispo = dispoMock("08:00:00", "12:00:00");
        expect(getFenetreOuverture(dispo, h(12))).toEqual({ debut: h(8), fin: h(12) });
    });

    test("retourne après-midi si arrivée 1 seconde après matin_fin", () => {
        const dispo = dispoMock("08:00:00", "12:00:00", "13:00:00", "17:00:00");
        expect(getFenetreOuverture(dispo, h(12) + 1)).toEqual({ debut: h(13), fin: h(17) });
    });

    test("retourne le créneau matin en fallback si après-midi null", () => {
        const dispo = dispoMock("08:00:00", "12:00:00", null, null);
        expect(getFenetreOuverture(dispo, h(14))).toEqual({ debut: h(8), fin: h(12) });
    });

    test("retourne null si toutes les dispos sont null", () => {
        const dispo = dispoMock(null, null, null, null);
        expect(getFenetreOuverture(dispo, h(9))).toBeNull();
    });

    test("retourne null si matin_debut null mais matin_fin renseigné", () => {
        const dispo = dispoMock(null, "12:00:00", null, null);
        expect(getFenetreOuverture(dispo, h(9))).toBeNull();
    });

    test("retourne après-midi si matin null mais après-midi renseigné", () => {
        const dispo = dispoMock(null, null, "13:00:00", "18:00:00");
        expect(getFenetreOuverture(dispo, h(9))).toEqual({ debut: h(13), fin: h(18) });
    });

    test("cas réel : CROUS 08:00-13:00 / 13:00-18:00, arrivée 9h05", () => {
        const dispo = dispoMock("08:00:00", "13:00:00", "13:00:00", "18:00:00");
        expect(getFenetreOuverture(dispo, h(9, 5))).toEqual({ debut: h(8), fin: h(13) });
    });

    test("cas réel : arrivée 13h30 → créneau après-midi", () => {
        const dispo = dispoMock("08:00:00", "13:00:00", "13:00:00", "18:00:00");
        expect(getFenetreOuverture(dispo, h(13, 30))).toEqual({ debut: h(13), fin: h(18) });
    });
});