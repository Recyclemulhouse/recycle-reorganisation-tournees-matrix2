export function getJoursFeries(year: number): string[] {
    // Calcul de Pâques (algorithme de Gauss)
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;

    const paques = new Date(year, month - 1, day);

    const addDays = (date: Date, days: number): string => {
        const d = new Date(date);
        d.setDate(d.getDate() + days);
        return fmt(d);
    };

    const fmt = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const date = (m: number, d: number) => new Date(year, m - 1, d);

    return [
        // Fixes nationaux
        fmt(date(1, 1)),    // Jour de l'an
        fmt(date(5, 1)),    // Fête du Travail
        fmt(date(5, 8)),    // Victoire 1945
        fmt(date(7, 14)),   // Fête Nationale
        fmt(date(8, 15)),   // Assomption
        fmt(date(11, 1)),   // Toussaint
        fmt(date(11, 11)),  // Armistice
        fmt(date(12, 25)),  // Noël
        // Alsace-Moselle
        addDays(paques, -2), // Vendredi Saint
        fmt(date(12, 26)),   // Saint-Étienne
        // Mobiles
        addDays(paques, 1),  // Lundi de Pâques
        addDays(paques, 39), // Ascension
        addDays(paques, 50), // Lundi de Pentecôte
    ];
}