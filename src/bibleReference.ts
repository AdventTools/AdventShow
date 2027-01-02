import type { BibleBook } from './vite-env';

function normalizeDiacritics(str: string): string {
    return str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[ăâ]/gi, 'a')
        .replace(/[î]/gi, 'i')
        .replace(/[șş]/gi, 's')
        .replace(/[țţ]/gi, 't')
        .toLowerCase();
}

// ── Bible reference parsing (BibleShow-style) ───────────────────────────────

/**
 * Parse a Bible reference like "deu 12 12", "gen 1:3", "1cor 3 16", "ps 23"
 * Returns the book query string, chapter number, and optional verse/range.
 */
export function parseBibleReference(input: string): {
    bookQuery: string;
    chapter?: number;
    verse?: number;
    endVerse?: number;
} | null {
    let trimmed = input.trim();
    if (!trimmed) return null;

    // Normalize "gen 1:3" or "gen 1:3-5" → "gen 1 3" / "gen 1 3-5"
    trimmed = trimmed.replace(/(\d+)\s*:\s*(\d+)(?:\s*[-–]\s*(\d+))?/, (_, ch, v, ev) =>
        ev ? `${ch} ${v}-${ev}` : `${ch} ${v}`
    );

    const tokens = trimmed.split(/\s+/);
    let verse: number | undefined;
    let endVerse: number | undefined;
    let chapter: number | undefined;

    if (tokens.length >= 2) {
        const last = tokens[tokens.length - 1];
        const rangeMatch = last.match(/^(\d+)[-–](\d+)$/);

        if (rangeMatch) {
            tokens.pop();
            const v1 = parseInt(rangeMatch[1]);
            const v2 = parseInt(rangeMatch[2]);
            if (tokens.length >= 2 && /^\d+$/.test(tokens[tokens.length - 1])) {
                chapter = parseInt(tokens[tokens.length - 1]);
                tokens.pop();
                verse = v1;
                endVerse = v2;
            } else {
                // „Geneza 1-2" = capitolul 1, versetul 2. Mai multe capitole deodată
                // nu se pot afișa, deci cratima fără alt număr desparte capitolul de verset.
                chapter = v1;
                verse = v2;
            }
        } else if (/^\d+$/.test(last)) {
            const num = parseInt(last);
            tokens.pop();
            if (tokens.length >= 2 && /^\d+$/.test(tokens[tokens.length - 1])) {
                verse = num;
                chapter = parseInt(tokens[tokens.length - 1]);
                tokens.pop();
            } else {
                chapter = num;
            }
        }
    }

    const bookQuery = tokens.join(' ').trim();
    if (!bookQuery) return null;

    return { bookQuery, chapter, verse, endVerse };
}

/**
 * BibleShow-style book matching. Matches any prefix of the book name or
 * abbreviation, with diacritics stripped and spaces collapsed.
 * Handles numeric prefixes: "1 imp" matches "1 Împărați", "2cor" matches "2 Corinteni".
 * Returns the best-matching book or null.
 */
export function matchBibleBook(query: string, booksList: BibleBook[]): BibleBook | null {
    const q = normalizeDiacritics(query).replace(/\s+/g, '');
    if (!q) return null;

    // Extract leading number prefix if present (e.g. "1", "2", "3")
    const numPrefixMatch = q.match(/^(\d+)(.*)$/);
    const qNumPrefix = numPrefixMatch ? numPrefixMatch[1] : '';
    const qRest = numPrefixMatch ? numPrefixMatch[2] : q;

    const scored: { book: BibleBook; score: number }[] = [];

    for (const book of booksList) {
        const name = normalizeDiacritics(book.name);
        const nameCompact = name.replace(/\s+/g, '');
        const abbr = normalizeDiacritics(book.abbreviation);
        const abbrCompact = abbr.replace(/\s+/g, '');

        let score = 0;

        if (abbrCompact === q) score = 100;           // Exact abbreviation
        else if (nameCompact === q) score = 95;        // Exact name
        else if (abbrCompact.startsWith(q)) score = 80; // Abbreviation prefix
        else if (nameCompact.startsWith(q)) score = 70; // Name prefix
        else if (nameCompact.includes(q)) score = 30;   // Name contains

        // Handle numeric prefix matching: "1 imp" → "1 imparati"
        // Check if book name starts with same number and rest matches
        if (score === 0 && qNumPrefix) {
            const bookNumMatch = nameCompact.match(/^(\d+)(.*)$/);
            const bookAbbrMatch = abbrCompact.match(/^(\d+)(.*)$/);
            if (bookNumMatch && bookNumMatch[1] === qNumPrefix && qRest) {
                const bookNameRest = bookNumMatch[2];
                if (bookNameRest === qRest) score = 93;
                else if (bookNameRest.startsWith(qRest)) score = 68;
                else if (bookNameRest.includes(qRest)) score = 28;
            }
            if (bookAbbrMatch && bookAbbrMatch[1] === qNumPrefix && qRest) {
                const bookAbbrRest = bookAbbrMatch[2];
                if (bookAbbrRest === qRest) score = Math.max(score, 98);
                else if (bookAbbrRest.startsWith(qRest)) score = Math.max(score, 78);
            }
        }

        if (score > 0) scored.push({ book, score });
    }

    scored.sort((a, b) => b.score - a.score || a.book.book_order - b.book.book_order);
    return scored.length > 0 ? scored[0].book : null;
}
