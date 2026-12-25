/**
 * Mărimea mesajului de la finalul numărătorii, aceeași pe proiecție și în
 * previzualizare. Mesajul nu mai primește mărimea cifrelor ceasului (22vw): un
 * „Bine ați venit la serviciul de închinare" ieșea din ecran. Rezultatul e în
 * procente din lățimea ecranului; unitatea o pune fiecare (vw sau cqi).
 */
export function zeroMessageSize(message: string, withTitle: boolean): number {
    const lines = message.split('\n');
    const longest = Math.max(1, ...lines.map(l => l.trim().length));
    // pe lățime: rândul cel mai lung încape (litere groase ≈ 0,6 din înălțime)
    const byWidth = 170 / longest;
    // pe înălțime, în procente din lățime la 16:9: 56,25 = toată înălțimea
    const usable = withTitle ? 40 : 48;
    const byHeight = usable / (lines.length * 1.2);
    return Math.max(3, Math.min(16, byWidth, byHeight));
}

/**
 * Mărimea anunțului scris (Anunțuri → Text simplu), în procente din lățimea ecranului:
 * cu cât rândul cel mai lung e mai scurt, cu atât textul e mai mare. Aceeași pe
 * proiecție și în previzualizare, ca rândurile să se rupă în aceleași locuri.
 */
export function freeTextVw(text: string): number {
    const longest = Math.max(1, ...text.split('\n').map(l => l.trim().length));
    return Math.min(9, Math.max(3, 140 / longest));
}

/**
 * Limitele din proiecție (2rem … 9rem), în procente din lățime pe un ecran de 1920 px:
 * previzualizarea nu știe lățimea proiectorului, iar 1920 e cel obișnuit.
 */
export const FREE_TEXT_MIN_VW = (2 * 16 / 1920) * 100;
export const FREE_TEXT_MAX_VW = (9 * 16 / 1920) * 100;

/**
 * Fontul ecranului de proiecție când nu e ales altul în Setări; măsurarea rândurilor
 * și previzualizarea anunțului scris îl folosesc pe același (pe Mac, fereastra
 * principală ar cădea altfel pe fontul sistemului, mai îngust).
 */
export const FONT_PROIECTIE = "'Inter', 'Segoe UI', sans-serif";
