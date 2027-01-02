import {
    AlertCircle,
    Book,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Download,
    Edit3,
    Film,
    Pencil,
    FolderOpen,
    Loader,
    Lock,
    Monitor,
    MonitorOff,
    Music,
    ListMusic,
    CloudDownload,
    Globe,
    Pause,
    Plus,
    Play,
    RefreshCw,
    Search,
    Settings,
    Square,
    Trash2,
    Upload,
    Volume2,
    Images,
    SlidersHorizontal,
    Church,
    Info,
    CircleQuestionMark,
    X,
    Bold,
    Italic,
    Underline,
    Strikethrough,
    AlignLeft,
    AlignCenter,
    AlignRight,
    AlignJustify,
    List,
    ListOrdered,
    IndentIncrease,
    IndentDecrease,
    Undo2,
    Redo2,
    Baseline,
    Eraser,
    Columns3,
    AlignVerticalJustifyStart,
    AlignVerticalJustifyCenter,
    AlignVerticalJustifyEnd,
    Copy,
    Check,
    RotateCcw,
    Image as ImageIcon,
    MoreHorizontal,
    FileText,
    VolumeX,
    Headphones,
    HelpCircle,
    Mail,
    Sparkles,
    Bug,
    Lightbulb,
    TriangleAlert,
    createLucideIcon,
} from 'lucide-react';

// lucide a scos din 1.0 iconițele de mărci; YouTube rămâne desenat exact ca înainte.
const Youtube = createLucideIcon('youtube', [
    ['path', { d: 'M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17', key: '1q2vi4' }],
    ['path', { d: 'm10 15 5-3-5-3z', key: '1jp15x' }],
]);
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { etichetaSectiunii, initLang, setLang, useLang, useT } from './i18n';
import { MESAJ_PREVIZUALIZARE, MESAJ_PREVIZUALIZARE_GATA, type MesajPrevizualizare } from './projectionPreview';
import { versionsBetween } from './changelog';
import { WhatsNewModal } from './WhatsNew';
import { ProjectorController } from './ProjectorController';
import { keyAction } from './projectionKeys';
import type { AccompanimentControl } from './ProjectorController';
import {
    accDownloadLabel, accPlayOnlyTitle, accPlayOnlyVisible, accReadyLabel, accStateLabel, accStateText,
    accTitle, accWarnText,
} from './accompaniment-ui';
import { FONT_PROIECTIE, FREE_TEXT_MAX_VW, FREE_TEXT_MIN_VW, freeTextVw, zeroMessageSize } from './timerText';
import logoUrl from './assets/logo.svg';
import type {
    AccompanimentInfo,
    AccompanimentStats,
    AppSettings,
    SettingsImportResult,
    BibleBook,
    BibleTranslationInfo,
    BibleVerse,
    Category,
    Hymn,
    HymnSection,
    HymnState,
    HymnToReview,
    ImportResult,
    PendingDecision,
    Presentation,
    PresShape,
    DisplayList,
    ProjectionTextData,
    ProjectionSlideData,
    SentMessage,
    Announcement,
    SyncMarkerStatus,
    SyncWarning,
    SyncWorkItem,
    TemplateInfo,
    YouTubeEntry,
    MarimeProiectie,
    PresEffect,
} from './vite-env';
import { PRES_EFFECTS, presEffectStyle } from './presEffects';

// ── Constants ────────────────────────────────────────────────────────────────

const GRACE_PERIOD_MS = 24 * 60 * 60 * 1000; // 24 hours

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Cheia unui imn în stările din contrib.ts (`colecție|număr`, numărul pe trei cifre). */
function cheieImn(categorie: string, numar: string): string {
    const n = String(numar).trim();
    return `${categorie}|${/^\d+$/.test(n) ? String(parseInt(n, 10)).padStart(3, '0') : n}`;
}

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

function getSnippetFirstLine(snippet?: string): string {
    if (!snippet) return '';
    // Remove stanza numbers (e.g. "1. ") and collapse all whitespace into single spaces
    return snippet.replace(/\d+\.\s*/g, '').replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

function stripStanzaNumber(text: string): string {
    return text.replace(/^\d+\.\s*/, '');
}

/**
 * Ordinea slide-urilor unui imn. Refrenul scris după o strofă e al ei, deci imnurile
 * cu refrene diferite (IC 500: alt vers final la fiecare) le arată pe fiecare la locul
 * lui. Strofa fără refren după ea îl primește pe ultimul de dinaintea ei, sau pe primul
 * din imn: un refren scris o singură dată se repetă după toate strofele.
 * O strofă sau un refren prea lung pentru un ecran are în text un rând „---”: se arată
 * pe mai multe slide-uri cu aceeași etichetă, iar refrenul vine după ultima parte a strofei.
 */
function expandHymnSections(sections: HymnSection[]) {
    const primulRefren = sections.find(s => s.type === 'refren');
    const result: { text: string; type: string; label: string; continuare?: boolean }[] = [];
    let stanzaNum = 0;
    let ultimulRefren: HymnSection | undefined;
    const adauga = (text: string, type: 'strofa' | 'refren', label: string) =>
        text.split(/\n-{3,}\n/).forEach((parte, i) => {
            result.push(i === 0
                ? { text: parte, type, label }
                : { text: parte, type, label: `${label} (continuare)`, continuare: true });
        });
    sections.forEach((sec, idx) => {
        if (sec.type === 'strofa') {
            stanzaNum++;
            adauga(stripStanzaNumber(sec.text), 'strofa', `Strofa ${stanzaNum}`);
            const urmator = sections[idx + 1];
            const refren = urmator?.type === 'refren' ? urmator : (ultimulRefren ?? primulRefren);
            if (refren) {
                ultimulRefren = refren;
                adauga(refren.text, 'refren', 'Refren');
            }
        } else if (idx === 0 || sections[idx - 1].type !== 'strofa') {
            // refrenul de la început (sau unul după alt refren) se arată o dată, la locul lui
            ultimulRefren = sec;
            adauga(sec.text, 'refren', 'Refren');
        }
    });
    return result;
}

/**
 * Forma unui imn, așa cum o văd marcajele: o literă pe slide, `S` strofă sau `R`
 * refren, după `expandHymnSections`. O strofă împărțită cu `---` dă două litere.
 * Hangarul o ține lângă fiecare set de marcaje; aceeași formă = aceleași marcaje bune.
 */
function formaImnului(slides: { type: string }[]): string {
    return slides.map(s => (s.type === 'refren' ? 'R' : 'S')).join('');
}

/**
 * `.focus()` sincron la montare poate rămâne fără efect pe Windows dacă
 * fereastra Electron nu are încă focus la nivel de OS în exact acel moment
 * (Chromium ignoră focusul cerut de pagină cât timp fereastra e în fundal).
 * Reîncearcă pe câteva cadre și reia focusul dacă fereastra îl recapătă mai
 * târziu, cât timp modalul e încă montat.
 */
function useReliableAutofocus(ref: React.RefObject<HTMLInputElement | null>) {
    useEffect(() => {
        let cancelled = false;
        let attempts = 0;
        const tryFocus = () => {
            if (cancelled) return;
            const el = ref.current;
            if (!el) return;
            el.focus();
            attempts++;
            if (document.activeElement !== el && attempts < 10) {
                requestAnimationFrame(tryFocus);
            }
        };
        requestAnimationFrame(tryFocus);
        const onWindowFocus = () => { ref.current?.focus(); };
        window.addEventListener('focus', onWindowFocus);
        return () => {
            cancelled = true;
            window.removeEventListener('focus', onWindowFocus);
        };
    }, [ref]);
}

function isWithinGracePeriod(createdAt?: string): boolean {
    if (!createdAt) return false;
    const created = new Date(createdAt).getTime();
    if (isNaN(created)) return false;
    return Date.now() - created < GRACE_PERIOD_MS;
}

// ── Bible reference parsing (BibleShow-style) ───────────────────────────────

/**
 * Parse a Bible reference like "deu 12 12", "gen 1:3", "1cor 3 16", "ps 23"
 * Returns the book query string, chapter number, and optional verse/range.
 */
function parseBibleReference(input: string): {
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
function matchBibleBook(query: string, booksList: BibleBook[]): BibleBook | null {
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

type Tab = 'imnuri' | 'biblia' | 'video' | 'timer' | 'mesaj';

// ═════════════════════════════════════════════════════════════════════════════
// App
// ═════════════════════════════════════════════════════════════════════════════

function App() {
    const t = useT();
    // ── Tab ──
    const [tab, setTab] = useState<Tab>('imnuri');

    // ── Hymn state ──
    const [categories, setCategories] = useState<Category[]>([]);
    const [activeCategoryId, setActiveCategoryId] = useState<number | undefined>(undefined);
    const [hymns, setHymns] = useState<Hymn[]>([]);
    const [selectedHymnId, setSelectedHymnId] = useState<number | null>(null);
    const [refSearch, setRefSearch] = useState('');
    const [contentSearch, setContentSearch] = useState('');

    // ── Bible state ──
    const [bibleTranslation, setBibleTranslation] = useState<string>('cornilescu');
    const [availableTranslations, setAvailableTranslations] = useState<BibleTranslationInfo[]>([]);
    const [books, setBooks] = useState<BibleBook[]>([]);
    const [selectedBookId, setSelectedBookId] = useState<number | null>(null);
    const [selectedBookName, setSelectedBookName] = useState('');
    const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
    const [chapters, setChapters] = useState<number[]>([]);
    const [verses, setVerses] = useState<BibleVerse[]>([]);
    const [selectedVerseIdx, setSelectedVerseIdx] = useState(0);
    const [bibleSearchResults, setBibleSearchResults] = useState<BibleVerse[] | null>(null);
    // Căutarea în text merge în toată Biblia. Doar în capitolul (sau cartea) deschis(ă)
    // numai dacă omul alege asta explicit din rezultate — altfel un clic pe un rezultat
    // din Ioan 3 lega pe tăcute toate căutările următoare de Ioan 3.
    const [bibleSearchScope, setBibleSearchScope] = useState<{ bookId: number; chapter: number | null; label: string } | null>(null);
    // pasaj biblic activ (interval ex: gen 1:3-5) — contorul n/N și săgețile rămân în pasaj
    const [biblePassage, setBiblePassage] = useState<{ bookId: number; chapter: number; endVerse: number } | null>(null);
    // eroare referință nerezolvată sub câmpul de căutare (dispare la tastare)
    const [bibleRefError, setBibleRefError] = useState<string | null>(null);

    // ── Preview state ──
    const [previewType, setPreviewType] = useState<'hymn' | 'bible' | null>(null);
    const [previewSections, setPreviewSections] = useState<{ text: string; type: string; label: string; continuare?: boolean }[]>([]);
    const [previewTitle, setPreviewTitle] = useState('');
    const [previewNumber, setPreviewNumber] = useState('');
    // Categoria imnului pregătit — acompaniamentul (numerotat 1-921, doar Imnuri Creștine
    // deocamdată) nu trebuie oferit la un imn din altă colecție doar pentru că are
    // întâmplător același număr (ex. Exploratori #23 ≠ Imnuri Creștine #23).
    const [previewCategoryId, setPreviewCategoryId] = useState<number | undefined>(undefined);
    const imnuriCrestineCategoryId = useMemo(
        () => categories.find(c => c.name === 'Imnuri Creștine')?.id,
        [categories]);
    const previewAreAcompaniament = previewType === 'hymn'
        && previewCategoryId !== undefined
        && previewCategoryId === imnuriCrestineCategoryId;

    // ── Projection state ──
    const [projecting, setProjecting] = useState(false);
    /** Ecranul de proiecție ales nu e conectat (numele lui); null = totul e în regulă. */
    const [ecranLipsa, setEcranLipsa] = useState<string | null>(null);
    const [projSlideIndex, setProjSlideIndex] = useState(0);
    // true = previzualizarea reflectă EXACT ce e pe proiector; false (în proiecție) = imn PREGĂTIT, încă neproiectat
    const [previewLive, setPreviewLive] = useState(false);
    // Mărimea textului raportată de proiecție. Stă aici, nu în bara de control: bara
    // se demontează cât e ceva „pregătit" și ar fi pornit iar de la 100%.
    const [marimeProiectie, setMarimeProiectie] = useState<MarimeProiectie | null>(null);
    useEffect(() => {
        window.electron.projection.onZoomLevel(setMarimeProiectie);
        return () => { window.electron.projection.offZoomLevel(); };
    }, []);
    // eticheta a ceea ce e LIVE pe ecran (capturată la proiectare) — ca badge-ul global
    // să arate imnul de pe proiector, nu previzualizarea „pregătită" a altui imn
    const [liveLabel, setLiveLabel] = useState('');
    // Ce e pe ecranul mare (imn sau verset), pentru bara cu taste; rămâne valabil și
    // când în previzualizare stă pregătit altceva.
    const [liveKind, setLiveKind] = useState<'hymn' | 'bible' | null>(null);
    useEffect(() => {
        if (!projecting) setLiveKind(null);
        else if (previewLive && previewType) setLiveKind(previewType);
    }, [projecting, previewLive, previewType]);
    const [showKeyBar, setShowKeyBar] = useState(true);

    // ── Acompaniament instrumental ──
    // Sunetul iese din fereastra PRINCIPALĂ, nu din cea de proiecție: proiectorul
    // e pe HDMI, iar boxele bisericii sunt legate de laptop.
    const accRef = useRef<HTMLAudioElement | null>(null);
    const accFadeRef = useRef<number | null>(null);
    // Blob-ul curent: se ține minte pentru ce imn e, ca să nu-l refacem la
    // fiecare apăsare, și se eliberează când trecem la alt imn.
    const accBlobUrl = useRef<string | null>(null);
    const accBlobFor = useRef<number | null>(null);
    /** Ceasul care mută de pe titlu pe prima strofă după pornirea introducerii. */
    const accTitluRef = useRef<number | null>(null);
    /** Marcajele imnului curent: [index_slide, sfârșit_ms, reintrare_ms]. */
    const accMarks = useRef<[number, number, number][] | null>(null);
    /** Operatorul a navigat singur → nu-i mai luăm comanda din mână la imnul ăsta. */
    const accAutoOprit = useRef(false);
    /** Marcajul nostru, ca navigateSlide să știe că nu e mâna operatorului. */
    const accAutoNav = useRef(false);
    /** Ceasul care oprește proiecția după ce s-a terminat de cântat. */
    const accFinalRef = useRef<number | null>(null);
    /** Reglajele de avans, citite din setări la fiecare pornire. 3000 = implicit. */
    const accTitleDelay = useRef(3000);
    const accLead = useRef(3000);
    const [accStates, setAccStates] = useState<AccStates>(ACC_STATES_GOALE);
    const [accPlaying, setAccPlaying] = useState(false);
    const [accLoading, setAccLoading] = useState(false);
    const [accRemaining, setAccRemaining] = useState(0);
    const [accInfo, setAccInfo] = useState<AccompanimentInfo | null>(null);
    const [accError, setAccError] = useState('');
    const [adminOpen, setAdminOpen] = useState(false);
    const [accSync, setAccSync] = useState(false);
    const [accPreluat, setAccPreluat] = useState(false);
    /**
     * Imnul PREGĂTIT are marcaje — se știe înainte de apăsare, nu după.
     * `accSync` spune altceva: că avansul automat chiar merge acum. Erau același
     * lucru cât timp marcajele se citeau după `play()`, iar eticheta „auto" apărea
     * când operatorul nu mai avea ce alege.
     */
    const [accHasMarks, setAccHasMarks] = useState(false);
    /** Înregistrarea imnului pregătit nu se potrivește cu textul — se spune înainte de apăsare. */
    const [accWarn, setAccWarn] = useState<SyncWarning | null>(null);
    /** Crește la fiecare schimbare de marcaje (salvare în meniu, publicare), ca să fie recitite. */
    const [accMarksRev, setAccMarksRev] = useState(0);
    /** Apăsarea din timpul descărcării: „am apăsat din greșeală, nu porni". */
    const accAutoplayAnulat = useRef(false);
    /** Crește la fiecare schimbare de imn: o descărcare veche știe că nu mai e a ei. */
    const accGeneratie = useRef(0);

    // ── Update state ──
    const [updateInfo, setUpdateInfo] = useState<{
        available: boolean; version?: string; notes?: string;
    } | null>(null);
    const [updateDownloading, setUpdateDownloading] = useState(false);
    const [updateProgress, setUpdateProgress] = useState(0);
    const [updateTransferred, setUpdateTransferred] = useState(0);
    const [updateTotal, setUpdateTotal] = useState(0);
    const [updateReady, setUpdateReady] = useState(false);
    const [updateError, setUpdateError] = useState<string | null>(null);
    /** Crește după fiecare verificare la hangar: caseta de mesaje se reîncarcă. */
    const [mesajeRev, setMesajeRev] = useState(0);
    const reincarcaCasetaRef = useRef<(() => void) | null>(null);
    /** Imnurile cu o alegere de făcut în casetă (`colecție|număr`): au un semn în listă. */
    const [deAles, setDeAles] = useState<Set<string>>(new Set());
    // Rutina de conținut poate muta un imn acceptat din „Imnurile mele" în colecția
    // oficială; fără reîncărcare, numărul din dreptul colecției rămânea vechi.
    const reincarcaListeleRef = useRef<(() => void) | null>(null);
    // Update OBLIGATORIU (decis în hangar). Nu se poate refuza, dar nici nu întrerupe
    // o proiecție în curs — instalarea așteaptă închiderea ecranului.
    const [forcedUpdate, setForcedUpdate] = useState<{
        version: string | null; reason: string; waitingForProjection: boolean;
    } | null>(null);

    // ── Video state ──
    const [videoStatus, setVideoStatus] = useState<{
        currentTime: number; duration: number; paused: boolean;
    } | null>(null);
    const [videoName, setVideoName] = useState('');
    const [videoUrl, setVideoUrl] = useState('');
    const [videoLoading, setVideoLoading] = useState(false);
    const [videoConverting, setVideoConverting] = useState(false);
    const [videoVolume, setVideoVolume] = useState(1);
    const [videoMuted, setVideoMuted] = useState(false);
    // eroare de redare vizibilă (fișier mutat/corupt) — altfel operatorul apasă degeaba
    const [videoError, setVideoError] = useState<string | null>(null);
    // monitorul de retur plutitor (Ceas/Realtime) — ascuns manual până la următorul video
    const [floatingMonitorHidden, setFloatingMonitorHidden] = useState(false);
    // badge LIVE global: re-randează când ceasul/anunțul (registre de modul) pornesc/opresc
    const [, setLiveTick] = useState(0);
    // YouTube playlist
    const [youtubePlaylist, setYoutubePlaylist] = useState<YouTubeEntry[]>([]);
    const [youtubeProgress, setYoutubeProgress] = useState<Record<string, number>>({});

    // ── Modal state ──
    const [modalOpen, setModalOpen] = useState<string | null>(null);
    const [feedbackKind, setFeedbackKind] = useState<'bug' | 'suggestion' | null>(null);
    // „Ce e nou" după o actualizare (from→to) sau tot istoricul (all), din Setări → Despre
    const [whatsNew, setWhatsNew] = useState<{ from: string | null; to: string; all?: boolean } | null>(null);

    // meniul butonului „+" — imn scris de mână sau adus din PowerPoint
    const [addMenuOpen, setAddMenuOpen] = useState(false);

    // ── Video filter state ──
    const [videoFilter, setVideoFilter] = useState<VideoFilter>('all');

    // ── Context menu state ──
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; hymn: Hymn } | null>(null);

    // ── Password state ──
    const [adminPasswordHash, setAdminPasswordHash] = useState<string | null>(null);
    const [needsPasswordSetup, setNeedsPasswordSetup] = useState(false);
    const [needsChurchInfo, setNeedsChurchInfo] = useState(false);
    const [forgotPwOpen, setForgotPwOpen] = useState(false);
    const [setPwOpen, setSetPwOpen] = useState<'change' | 'reset' | null>(null);
    const [passwordModal, setPasswordModal] = useState<{
        action: () => void;
        title: string;
    } | null>(null);
    const [confirmReq, setConfirmReq] = useState<{
        message: string;
        resolve: (ok: boolean) => void;
    } | null>(null);
    useEffect(() => {
        confirmGate.ask = (message) => new Promise<boolean>(resolve => setConfirmReq({ message, resolve }));
    }, []);

    // ── Add/Edit Hymn modal ──
    const [hymnEditor, setHymnEditor] = useState<{
        mode: 'add' | 'edit';
        hymnId?: number;
        number: string;
        title: string;
        sections: { type: 'strofa' | 'refren'; text: string }[];
        categoryId?: number;
    } | null>(null);

    // ── Refs ──
    const refSearchRef = useRef<HTMLInputElement>(null);
    const hymnListRef = useRef<HTMLDivElement>(null);
    const projSlideIndexRef = useRef(0);
    const searchConsumedRef = useRef(true); // tracks if current search was already loaded into preview
    const skipAutoPreviewRef = useRef(false); // prevent auto-preview overriding search-triggered load

    // ── Resizable layout state ──
    const [sidebarWidth, setSidebarWidth] = useState(200);
    const [previewWidth, setPreviewWidth] = useState(640);
    const draggingRef = useRef<'sidebar' | 'preview' | null>(null);
    const mainAreaRef = useRef<HTMLDivElement>(null);
    const layoutWidthsRef = useRef<Record<Tab, { sidebarWidth: number; previewWidth: number }>>({
        imnuri: { sidebarWidth: 200, previewWidth: 640 },
        biblia: { sidebarWidth: 200, previewWidth: 640 },
        video: { sidebarWidth: 200, previewWidth: 640 },
        timer: { sidebarWidth: 200, previewWidth: 640 },
        mesaj: { sidebarWidth: 200, previewWidth: 640 },
    });
    const tabRef = useRef<Tab>('imnuri');

    // Keep ref in sync
    useEffect(() => { projSlideIndexRef.current = projSlideIndex; }, [projSlideIndex]);

    // Mark search as "new" whenever refSearch changes
    useEffect(() => { searchConsumedRef.current = false; setBibleRefError(null); }, [refSearch, contentSearch]);

    // Focus automat pe câmpul de căutare la pornire (tab Imnuri), imediat ce nu mai e
    // nicio fereastră de start deschisă — ca operatorul să poată tasta numărul direct.
    const startupFocusDoneRef = useRef(false);
    useEffect(() => {
        if (startupFocusDoneRef.current) return;
        if (tab !== 'imnuri') return;
        if (modalOpen || hymnEditor || passwordModal || needsPasswordSetup || needsChurchInfo || whatsNew) return;
        // Pe Windows fereastra poate să nu aibă încă focusul sistemului: atunci cererea
        // se repetă când îl primește, altfel cursorul nu ajungea în căutare.
        const pune = () => refSearchRef.current?.focus();
        const tm = setTimeout(() => {
            if (startupFocusDoneRef.current) return;
            startupFocusDoneRef.current = true;
            pune();
            if (!document.hasFocus()) window.addEventListener('focus', pune, { once: true });
        }, 150);
        return () => { clearTimeout(tm); window.removeEventListener('focus', pune); };
    }, [tab, modalOpen, hymnEditor, passwordModal, needsPasswordSetup, needsChurchInfo, whatsNew]);

    // ── Load categories + books on mount ──
    const loadCategories = useCallback(async () => {
        const cats = await window.electron.db.getCategories();
        setCategories(cats);
        return cats;
    }, []);

    const loadBooks = useCallback(async () => {
        try {
            const b = await window.electron.bible.getBooks(bibleTranslation);
            setBooks(b);
        } catch (e) {
            console.error('Failed to load Bible books:', e);
        }
    }, [bibleTranslation]);

    // Traducerea aleasă se ține minte (settings.bibleTranslation); traducerile
    // efectiv prezente în bază vin din bible:get-translations (nu presupunem
    // că 'web' există — o instalare veche, neactualizată încă, are doar cornilescu).
    useEffect(() => {
        window.electron.bible.getTranslations().then(setAvailableTranslations).catch(() => { });
        window.electron.settings.get().then(s => {
            if (s.bibleTranslation) setBibleTranslation(s.bibleTranslation);
        }).catch(() => { });
    }, []);

    const changeBibleTranslation = useCallback((translation: string) => {
        setBibleTranslation(translation);
        window.electron.settings.set({ bibleTranslation: translation });
        // id-urile cărților diferă total între traduceri — orice selecție veche
        // (carte/capitol/rezultate căutate) devine invalidă
        setSelectedBookId(null);
        setSelectedBookName('');
        setSelectedChapter(null);
        setChapters([]);
        setVerses([]);
        setBibleSearchResults(null);
        setBibleSearchScope(null);
    }, []);

    // Load admin password on mount
    useEffect(() => {
        window.electron.settings.get().then(s => {
            document.documentElement.dataset.theme = s.appTheme === 'light' ? 'light' : 'dark';
            initLang(s.uiLanguage);
            setShowKeyBar(s.showKeyBar !== false);
            // „Ce e nou": o dată după fiecare actualizare. O instalare proaspătă n-are ce
            // vedea. Una venită de sub 1.6.1 nu știe de unde vine, deci vede doar versiunea
            // de acum. Versiunea se marchează văzută abia la închiderea ferestrei.
            const acum = import.meta.env.VITE_APP_VERSION;
            if (acum && s.lastRunVersion !== acum) {
                const deUnde = s.lastRunVersion ?? null;
                if ((deUnde || s.adminPasswordHash) && versionsBetween(deUnde, acum).length > 0) {
                    setWhatsNew({ from: deUnde, to: acum });
                } else {
                    window.electron.settings.set({ lastRunVersion: acum });
                }
            }
            if (s.adminPasswordHash) {
                setAdminPasswordHash(s.adminPasswordHash);
                // instalări de dinainte de registru: biserica + localitatea se
                // completează la prima pornire după upgrade (o singură dată)
                if (!s.churchName || !s.churchCity) setNeedsChurchInfo(true);
            } else {
                setNeedsPasswordSetup(true);
            }
            // Restore saved per-tab layout widths
            if (s.layoutWidths) {
                const lw = s.layoutWidths;
                if (lw.imnuri) layoutWidthsRef.current.imnuri = lw.imnuri;
                if (lw.biblia) layoutWidthsRef.current.biblia = lw.biblia;
                if (lw.video) layoutWidthsRef.current.video = lw.video;
            } else {
                // Migrate old flat widths
                if (s.sidebarWidth || s.previewWidth) {
                    const sw = s.sidebarWidth ?? 200;
                    const pw = s.previewWidth ?? 640;
                    layoutWidthsRef.current.imnuri = { sidebarWidth: sw, previewWidth: pw };
                    layoutWidthsRef.current.biblia = { sidebarWidth: sw, previewWidth: pw };
                    layoutWidthsRef.current.video = { sidebarWidth: sw, previewWidth: pw };
                }
            }
            // Apply widths for current tab (imnuri on mount)
            const cur = layoutWidthsRef.current.imnuri;
            setSidebarWidth(cur.sidebarWidth);
            setPreviewWidth(cur.previewWidth);
        });
    }, []);

    // Check for updates on mount + every 6 hours, listen for updater events
    useEffect(() => {
        const doCheck = () => {
            window.electron.update.check()
                .then(info => { if (info.available) setUpdateInfo(info) })
                .catch(() => { /* silently ignore */ });
        };
        doCheck();
        const interval = setInterval(doCheck, 6 * 60 * 60 * 1000); // 6 hours

        window.electron.update.onProgress((data) => {
            setUpdateProgress(data.percent);
            setUpdateTransferred(data.transferred);
            setUpdateTotal(data.total);
        });
        window.electron.update.onDownloaded(() => {
            setUpdateDownloading(false);
            setUpdateReady(true);
        });
        window.electron.update.onError((msg) => {
            setUpdateDownloading(false);
            setUpdateError(msg);
        });
        window.electron.update.onForced(({ version, reason }) => {
            setForcedUpdate({ version, reason, waitingForProjection: false });
        });
        window.electron.update.onForcedWaiting(({ version }) => {
            setForcedUpdate(f => ({
                version: version ?? f?.version ?? null,
                reason: f?.reason ?? '',
                waitingForProjection: true,
            }));
        });
        // Caseta și semnele din listă se reîncarcă după fiecare verificare la hangar
        // și după orice alegere făcută în casetă.
        const reincarcaCaseta = () => {
            setMesajeRev(r => r + 1);
            window.electron.contrib.hymnStates()
                .then(st => setDeAles(new Set(st.map(s => cheieImn(s.category, s.number)))))
                .catch(() => { });
        };
        reincarcaCasetaRef.current = reincarcaCaseta;
        reincarcaCaseta();
        // Imnul propriu acceptat fără mutare e singura veste care nu are card în casetă:
        // corectura respinsă și imnul mutat apar acolo, cu „Am înțeles”, deci nu le mai
        // spunem și printr-o notificare (un loc, nu două — decizia ownerului, 2026-11-21).
        const vestiDecizii = () => window.electron.contrib.notices().then(list => {
            for (const n of list) {
                if (n.kind !== 'acceptat' || n.moved) continue;
                showToast(t('Imnul tău «{title}» a fost acceptat în {category}, nr. {number}.',
                    { title: n.title, category: n.category, number: n.number }), 12000);
            }
        }).catch(() => { });
        vestiDecizii();
        window.electron.contrib.onDecisions(() => {
            vestiDecizii(); reincarcaListeleRef.current?.();
            reincarcaCaseta();
        });
        window.electron.update.forcedState()
            .then(s => { if (s.required) setForcedUpdate({ version: s.version, reason: s.reason, waitingForProjection: false }); })
            .catch(() => { /* fără rețea, se reia la următoarea pornire */ });

        return () => {
            clearInterval(interval);
            window.electron.update.offProgress();
            window.electron.update.offDownloaded();
            window.electron.update.offError();
            window.electron.update.offForced();
            window.electron.update.offForcedWaiting();
            window.electron.contrib.offDecisions();
        };
    }, [t]);

    // Badge LIVE global: registrele de modul (Ceas/Anunțuri) cer re-randare prin liveBus
    useEffect(() => {
        liveBus.notify = () => setLiveTick(n => n + 1);
        return () => { liveBus.notify = () => { /* App demontat */ }; };
    }, []);

    // Video status listener
    useEffect(() => {
        window.electron.video.onStatus((data) => setVideoStatus(data));
        window.electron.video.onConverting((converting) => setVideoConverting(converting));
        window.electron.video.onError((msg) => setVideoError(msg));
        return () => {
            window.electron.video.offStatus();
            window.electron.video.offConverting();
            window.electron.video.offError();
        };
    }, []);

    // YouTube playlist: load on mount + listen for progress/status events
    useEffect(() => {
        window.electron.youtube.getPlaylist().then(setYoutubePlaylist);
        window.electron.youtube.onInfo((id, durationSec, thumbUrl) => {
            setYoutubePlaylist(prev => prev.map(e => (e.id === id ? { ...e, durationSec, thumbUrl } : e)));
        });
        window.electron.youtube.onProgress((id, percent) => {
            setYoutubeProgress(prev => ({ ...prev, [id]: percent }));
        });
        window.electron.youtube.onStatus((id, status, error) => {
            setYoutubePlaylist(prev => prev.map(e =>
                e.id === id ? { ...e, status: status as YouTubeEntry['status'], error: error || undefined } : e
            ));
            // Remove progress tracking when done
            if (status !== 'downloading') {
                setYoutubeProgress(prev => {
                    const next = { ...prev };
                    delete next[id];
                    return next;
                });
            }
        });
        return () => {
            window.electron.youtube.offProgress();
            window.electron.youtube.offStatus();
            window.electron.youtube.offInfo();
        };
    }, []);

    useEffect(() => {
        loadCategories().then(cats => {
            const defaultCat = cats.find((c: Category) => c.name === 'Imnuri Creștine');
            if (defaultCat) setActiveCategoryId(defaultCat.id);
        });
        loadBooks();
    }, [loadCategories, loadBooks]);

    // ── Load hymns when category or search changes ──
    const loadHymns = useCallback(async () => {
        try {
            const q = refSearch.trim();
            const cq = contentSearch.trim();
            let result: Hymn[];
            if (cq && tab === 'imnuri') {
                result = await window.electron.db.searchHymnsContent(cq, activeCategoryId);
            } else if (q && tab === 'imnuri') {
                result = await window.electron.db.searchHymns(q, activeCategoryId);
            } else {
                try {
                    result = await window.electron.db.getAllHymnsWithSnippets(activeCategoryId);
                } catch {
                    result = await window.electron.db.getAllHymns(activeCategoryId);
                }
            }
            setHymns(result);
            return result;
        } catch (e) {
            console.error('loadHymns error:', e);
            setHymns([]);
            return [];
        }
    }, [refSearch, contentSearch, activeCategoryId, tab]);

    useEffect(() => {
        reincarcaListeleRef.current = () => { loadCategories(); if (tab === 'imnuri') loadHymns(); };
    }, [loadCategories, loadHymns, tab]);

    useEffect(() => {
        if (tab !== 'imnuri') return;
        const tm = setTimeout(loadHymns, 200);
        return () => clearTimeout(tm);
    }, [loadHymns, tab]);

    // ── Bible content search (pornește singură, la ≥3 litere) ──
    const bibleSearchReq = useRef(0);
    const doBibleContentSearch = useCallback(async () => {
        if (tab !== 'biblia') return;
        const cq = contentSearch.trim();
        const req = ++bibleSearchReq.current;
        if (cq.length >= 3) {
            const results = await window.electron.bible.search(
                cq,
                bibleSearchScope?.bookId,
                bibleSearchScope?.chapter ?? undefined,
                bibleTranslation,
            );
            // un răspuns întârziat al unei căutări mai vechi nu-l calcă pe cel nou
            if (req === bibleSearchReq.current) setBibleSearchResults(results);
        } else {
            setBibleSearchResults(null);
        }
    }, [contentSearch, tab, bibleSearchScope, bibleTranslation]);

    useEffect(() => {
        if (tab !== 'biblia') return;
        const tm = setTimeout(() => { void doBibleContentSearch(); }, 250);
        return () => clearTimeout(tm);
    }, [doBibleContentSearch, tab]);

    // ── Preview hymn ──
    const previewHymn = useCallback(async (id: number) => {
        const data = await window.electron.db.getHymnWithSections(id);
        if (!data || !data.sections.length) return;
        const expanded = expandHymnSections(data.sections);
        setPreviewType('hymn');
        setPreviewSections(expanded);
        setPreviewTitle(data.title);
        setPreviewNumber(String(data.number));
        setPreviewCategoryId(data.category_id ?? undefined);
        setProjSlideIndex(-1);
        setSelectedHymnId(id);
        // În timpul proiecției, selecția DOAR pregătește imnul în previzualizare
        // („pregătit"); trecerea live se face explicit (Enter / dublu-clic / „Proiectează").
        setPreviewLive(false);
    }, []);

    // ── Preview bible search result ──
    // Loads the full chapter into preview and navigates to the clicked verse
    const previewBibleResult = useCallback(async (verse: BibleVerse) => {
        if (!verse.book_id || !verse.chapter) return;
        const book = books.find(b => b.id === verse.book_id);
        // Load all verses of the chapter so user can navigate with arrows
        const allVrs = await window.electron.bible.getVerses(verse.book_id, verse.chapter);
        const secs = allVrs.map((v: BibleVerse) => ({
            text: v.text,
            type: 'verse',
            label: `v. ${v.verse}`,
        }));
        const idx = allVrs.findIndex((v: BibleVerse) => v.verse === verse.verse);
        const safeIdx = Math.max(0, idx);
        setPreviewType('bible');
        setPreviewSections(secs);
        setPreviewTitle(`${book?.name ?? verse.book_name ?? ''} ${verse.chapter}`);
        setPreviewNumber(book?.abbreviation ?? verse.abbreviation ?? '');
        setProjSlideIndex(safeIdx);
        setSelectedVerseIdx(safeIdx);
        // Ca la imnuri: în timpul proiecției rezultatul doar se pregătește. Fără asta,
        // previzualizarea rămânea „LIVE" pe textul nou, iar ecranul pe cel vechi.
        setPreviewLive(false);
        // Also sync sidebar to this chapter
        setSelectedBookId(verse.book_id);
        setSelectedBookName(book?.name ?? verse.book_name ?? '');
        setSelectedChapter(verse.chapter);
        skipAutoPreviewRef.current = true;
        setVerses(allVrs);
    }, [books]);

    // ── Clear preview ──
    const clearPreview = useCallback(() => {
        setPreviewType(null);
        setPreviewSections([]);
        setPreviewTitle('');
        setPreviewNumber('');
        setPreviewCategoryId(undefined);
        setProjSlideIndex(0);
        setSelectedHymnId(null);
        setPreviewLive(false);
    }, []);

    // ── Projection control ──
    const startProjection = useCallback(async (startIndex?: number) => {
        if (!previewSections.length) return;
        const secs = previewSections.map(s => ({ text: s.text, type: s.type as 'strofa' | 'refren', continuare: s.continuare } as HymnSection));
        const ct = previewType ?? 'hymn';
        // Hymns start at title slide (-1), Bible starts at first verse (0)
        const idx = startIndex ?? (ct === 'hymn' ? -1 : 0);
        const br = ct === 'bible' && previewSections[idx]
            ? `${previewTitle}:${previewSections[idx].label?.replace('v. ', '') ?? ''}`
            : undefined;
        await window.electron.projection.open(secs, previewTitle, previewNumber, idx, ct, br);
        setProjecting(true);
        setProjSlideIndex(idx);
        setPreviewLive(true);
        setLiveLabel(ct === 'bible' ? previewTitle : t('Imn {rest}', { rest: (previewNumber ? previewNumber + ' ' : '') + previewTitle }).trim());
    }, [previewSections, previewTitle, previewNumber, previewType, t]);

    // ── Trece live imnul PREGĂTIT din previzualizare (comutare fluidă, fără blackout) ──
    // Apelată doar în timpul proiecției, când previzualizarea nu e deja live.
    const goLivePreview = useCallback(async () => {
        if (!projecting || !previewSections.length) return;
        const secs = previewSections.map(s => ({ text: s.text, type: s.type as 'strofa' | 'refren', continuare: s.continuare } as HymnSection));
        const ct = previewType ?? 'hymn';
        const idx = ct === 'bible' ? Math.max(0, projSlideIndexRef.current) : -1;
        const br = ct === 'bible' && previewSections[idx]
            ? `${previewTitle}:${previewSections[idx].label?.replace('v. ', '') ?? ''}`
            : undefined;
        await window.electron.projection.updateHymn(secs, previewTitle, previewNumber, idx, ct, br);
        setProjSlideIndex(idx);
        setPreviewLive(true);
        setLiveLabel(ct === 'bible' ? previewTitle : t('Imn {rest}', { rest: (previewNumber ? previewNumber + ' ' : '') + previewTitle }).trim());
    }, [projecting, previewSections, previewType, previewTitle, previewNumber, t]);

    /**
     * Operatorul ia comanda: avansul automat se oprește pentru imnul ăsta, muzica
     * merge înainte. Vine din fereastra principală (`navigateSlide`) sau din tastele
     * apăsate în fereastra de proiecție (`onOperatorNav`) — oricare ar fi, efectul
     * trebuie să fie același, altfel avansul l-ar împinge înapoi pe strofa lui.
     *
     * Preluarea nu e o greșeală. Hangarul primește doar imnul și secunda, ca să
     * vadă imnurile preluate mult mai des decât altele.
     */
    const accSincronizatAcum = useRef(false);
    const accNumarRef = useRef<number | null>(null);
    useEffect(() => { accSincronizatAcum.current = accSync && accPlaying; }, [accSync, accPlaying]);
    useEffect(() => {
        const n = parseInt(String(previewNumber).replace(/\D/g, ''), 10);
        accNumarRef.current = Number.isFinite(n) ? n : null;
    }, [previewNumber]);
    const accPreia = useCallback(() => {
        if (accTitluRef.current !== null) {
            window.clearTimeout(accTitluRef.current);
            accTitluRef.current = null;
        }
        if (accFinalRef.current !== null) {
            window.clearTimeout(accFinalRef.current);
            accFinalRef.current = null;
        }
        if (accSincronizatAcum.current && !accAutoOprit.current && accNumarRef.current !== null) {
            void window.electron.syncMarker.takeover(accNumarRef.current,
                (accRef.current?.currentTime ?? 0) * 1000).catch(() => { /* tăcere */ });
        }
        accAutoOprit.current = true;
        setAccPreluat(true);
    }, []);

    const navigateSlide = useCallback(async (newIdx: number) => {
        if (!projecting) return;
        // Orice navigare anulează ceasul titlului. Dacă vine de la operator —
        // nu de la noi — oprim și avansul automat pentru imnul ăsta: dacă adunarea
        // a sărit o strofă, pierdem sincronizarea, nu acompaniamentul.
        if (accTitluRef.current !== null) {
            window.clearTimeout(accTitluRef.current);
            accTitluRef.current = null;
        }
        // Închiderea automată de după ultimul acord nu mai are ce închide dacă
        // operatorul a pus deja altceva pe ecran.
        if (accFinalRef.current !== null) {
            window.clearTimeout(accFinalRef.current);
            accFinalRef.current = null;
        }
        if (accAutoNav.current) accAutoNav.current = false;
        else accPreia();
        const n = previewSections.length;
        const minIdx = previewType === 'bible' ? 0 : -1;
        if (newIdx < minIdx || newIdx >= n) return;
        setProjSlideIndex(newIdx);
        const secs = previewSections.map(s => ({ text: s.text, type: s.type as 'strofa' | 'refren', continuare: s.continuare } as HymnSection));
        const ct = previewType ?? 'hymn';
        const br = ct === 'bible' && previewSections[newIdx]
            ? `${previewTitle}:${previewSections[newIdx].label?.replace('v. ', '') ?? ''}`
            : undefined;
        await window.electron.projection.navigate(secs, newIdx, previewTitle, previewNumber, ct, br);
    }, [projecting, previewSections, previewTitle, previewNumber, previewType, accPreia]);

    const stopProjection = useCallback(async () => {
        await window.electron.projection.close();
        setProjecting(false);
        setProjSlideIndex(0);
        setPreviewLive(false);
    }, []);

    // ── Acompaniament: redare ─────────────────────────────────────────────────
    // Oprirea se face cu stingere lină (~1,2 s). O tăiere bruscă în mijlocul unui
    // acord se aude prost în sală, iar operatorul apasă des Stop din reflex.
    const accStop = useCallback((imediat = false) => {
        const el = accRef.current;
        if (accTitluRef.current !== null) {
            window.clearTimeout(accTitluRef.current);
            accTitluRef.current = null;
        }
        // Închiderea automată de după ultimul acord nu mai are ce închide dacă
        // operatorul a pus deja altceva pe ecran.
        if (accFinalRef.current !== null) {
            window.clearTimeout(accFinalRef.current);
            accFinalRef.current = null;
        }
        if (accFadeRef.current !== null) {
            window.clearInterval(accFadeRef.current);
            accFadeRef.current = null;
        }
        setAccPlaying(false);
        setAccRemaining(0);
        if (!el) return;
        if (imediat) {
            el.pause();
            el.currentTime = 0;
            return;
        }
        const start = el.volume;
        const pasi = 24;
        let i = 0;
        accFadeRef.current = window.setInterval(() => {
            i++;
            const el2 = accRef.current;
            if (!el2) return;
            el2.volume = Math.max(0, start * (1 - i / pasi));
            if (i >= pasi) {
                if (accFadeRef.current !== null) window.clearInterval(accFadeRef.current);
                accFadeRef.current = null;
                el2.pause();
                el2.currentTime = 0;
                el2.volume = start;   // pregătit pentru următoarea pornire
            }
        }, 50);
    }, []);

    /** Navigare venită de la noi, nu de la operator. */
    const accNavigheaza = useCallback((idx: number) => {
        accAutoNav.current = true;
        void navigateSlide(idx);
    }, [navigateSlide]);
    // Ceasul titlului pornește uneori în aceeași apăsare care deschide proiecția:
    // varianta din closure ar vedea încă proiecția oprită și n-ar muta nimic.
    const accNavRef = useRef(accNavigheaza);
    useEffect(() => { accNavRef.current = accNavigheaza; }, [accNavigheaza]);

    /**
     * Avansul automat pe marcaje.
     *
     * Se urmărește `audio.currentTime`, nu un ceas de perete: dacă redarea se
     * bâlbâie, marcajele rămân lipite de muzică, nu de secundele scurse.
     *
     * Slide-ul următor apare cu 3 secunde ÎNAINTE să înceapă cântarea lui
     * (reintrarea, al treilea câmp al marcajului) — oamenii au citit deja și știu
     * finalul. Fără interludiu de pian, reintrarea e chiar sfârșitul bucății de
     * acum; cu interludiu, textul vechi rămâne până s-a terminat de cântat
     * (decizia ownerului, 2026-11-07). La secțiuni scurte avansul scade la un
     * sfert din durata lor, ca textul să nu dispară cu o treime nescântată.
     * Ultima secțiune nu se schimbă niciodată înainte: curge până la capăt.
     *
     * Preludiul (marcajul `-1`) intră în aceeași buclă: e „secțiunea" titlului,
     * iar sfârșitul lui aduce strofa 1, cu același avans ca orice altă trecere.
     */
    useEffect(() => {
        if (!accPlaying || !accSync) return;
        const tm = window.setInterval(() => {
            const el = accRef.current;
            const marks = accMarks.current;
            if (!el || !marks || accAutoOprit.current) return;
            if (!projecting || !previewLive) return;
            const acum = el.currentTime * 1000;
            let tinta = -1;
            for (let i = 0; i < marks.length - 1; i++) {
                const sfarsit = marks[i][1];
                const urmatoareaIncepe = Math.max(sfarsit, marks[i][2]);
                const inceput = i === 0 ? 0 : marks[i - 1][2];
                // Protecția de 25% NU e configurabilă: e plasă de siguranță, nu
                // preferință. La o secțiune de 10s, 3s ar șterge textul cu o treime
                // nescântată, oricât ar fi cerut cineva în setări.
                const avans = Math.min(accLead.current, (sfarsit - inceput) * 0.25);
                if (acum < urmatoareaIncepe - avans) break;
                tinta = marks[i + 1][0];
            }
            // Numai înainte. Dacă operatorul a pornit muzica stând pe o strofă mai
            // departe, nu-l tragem înapoi la ce zice înregistrarea.
            if (tinta > projSlideIndexRef.current) accNavigheaza(tinta);
        }, 120);
        return () => window.clearInterval(tm);
    }, [accPlaying, accSync, projecting, previewLive, accNavigheaza]);

    /** Descarcă acompaniamentul imnului dat, fără să-l pornească. */
    const accDownload = useCallback(async (numar: number) => {
        setAccError('');
        setAccLoading(true);
        try {
            const rez = await window.electron.accompaniment.ensure(numar);
            if (!rez) {
                setAccError(t('Nu s-a putut aduce. Verifică internetul.'));
                return null;
            }
            setAccStates(prev => ({ ...prev, present: new Set(prev.present).add(numar) }));
            setAccInfo(prev => (prev && prev.n === numar
                ? { ...prev, local: true, path: rez.path }
                : prev));
            return rez;
        } finally {
            setAccLoading(false);
        }
    }, [t]);

    /**
     * Pornește sunetul imnului pregătit, presupunând fișierul deja pe disc.
     *
     * `cuSync` false înseamnă „doar acompaniamentul": muzica merge, dar strofele
     * rămân în mâna operatorului. Marcajele există, doar că nu le urmăm.
     * `peTitlu` spune că imnul tocmai a fost pus pe ecran, pe titlu, de aceeași
     * apăsare — starea proiecției nu s-a reîmprospătat încă aici.
     */
    const accPlay = useCallback(async (cuSync: boolean, peTitlu = false) => {
        if (!previewAreAcompaniament) return;
        const numar = parseInt(String(previewNumber).replace(/\D/g, ''), 10);
        if (!Number.isFinite(numar)) return;
        const el = accRef.current;
        if (!el) return;
        // O oprire lină încă în curs ar stinge și muzica pornită acum.
        if (accFadeRef.current !== null) {
            window.clearInterval(accFadeRef.current);
            accFadeRef.current = null;
        }
        try {
            // Setările se citesc la fiecare pornire, nu se țin în stare: așa o
            // schimbare de dispozitiv sau de volum se aplică din prima apăsare.
            const s = await window.electron.settings.get().catch(() => ({} as AppSettings));
            if (accBlobFor.current !== numar) {
                const octeti = await window.electron.accompaniment.bytes(numar);
                if (!octeti) throw new Error('fișierul nu s-a putut citi de pe disc');
                if (accBlobUrl.current) URL.revokeObjectURL(accBlobUrl.current);
                accBlobUrl.current = URL.createObjectURL(
                    new Blob([new Uint8Array(octeti).slice().buffer], { type: 'audio/mpeg' }));
                accBlobFor.current = numar;
                el.src = accBlobUrl.current;
                // Așteptăm să fie gata de redat. Fără asta, play() pe un src
                // proaspăt setat se respinge cu AbortError și pare că „nu face nimic".
                await new Promise<void>((resolve, reject) => {
                    const curat = () => {
                        el.removeEventListener('canplay', gata);
                        el.removeEventListener('error', rau);
                    };
                    const gata = () => { curat(); resolve(); };
                    const rau = () => {
                        curat();
                        reject(new Error(`nu s-a putut încărca (cod ${el.error?.code ?? '?'})`));
                    };
                    el.addEventListener('canplay', gata, { once: true });
                    el.addEventListener('error', rau, { once: true });
                    el.load();
                });
            }
            el.volume = s.accompanimentVolume ?? 0.85;
            accTitleDelay.current = Math.max(0, Math.min(15000, s.syncTitleDelayMs ?? 3000));
            accLead.current = Math.max(0, Math.min(8000, s.syncLeadMs ?? 3000));
            if (s.audioOutputDeviceId && 'setSinkId' in el) {
                try {
                    await (el as HTMLAudioElement & {
                        setSinkId: (id: string) => Promise<void>;
                    }).setSinkId(s.audioOutputDeviceId);
                } catch { /* dispozitivul a dispărut — merge pe cel implicit */ }
            }
            el.currentTime = 0;
            await el.play();
            setAccPlaying(true);
            setAccError('');

            // Titlul nu are ce căuta pe ecran în timpul introducerii: adunarea
            // trebuie să apuce să citească prima strofă înainte s-o cânte. Trecem
            // singuri, la 3 secunde după ce pornește muzica. Orice apăsare a
            // operatorului între timp anulează — el rămâne stăpân pe proiecție.
            //
            // Cu marcaj de preludiu (`-1`) nu mai e nevoie de ceas: titlul e prima
            // „secțiune", iar avansul pe marcaje trece pe strofa 1 cu avansul obișnuit
            // înainte să înceapă cântarea, oricât ar dura preludiul.
            if (accTitluRef.current !== null) window.clearTimeout(accTitluRef.current);
            const arePreludiu = cuSync && accMarks.current?.[0]?.[0] === -1;
            const titluPeEcran = peTitlu || (projecting && previewLive && projSlideIndexRef.current === -1);
            if (titluPeEcran && !arePreludiu) {
                accTitluRef.current = window.setTimeout(() => {
                    accTitluRef.current = null;
                    if (projSlideIndexRef.current === -1) accNavRef.current(0);
                }, accTitleDelay.current);
            }

            // Marcajele sunt deja citite, la pregătirea imnului. Fără ele — sau când
            // s-a cerut doar acompaniamentul — redarea merge exact ca până acum:
            // operatorul schimbă strofele, sunetul curge.
            accAutoOprit.current = false;
            setAccPreluat(false);
            setAccSync(cuSync && !!accMarks.current);
        } catch (e) {
            // Nu deschidem dialog, dar NICI nu tăcem: o funcție care „nu face
            // nimic" e mai rea decât una care spune de ce.
            console.error('[Acompaniament]', e);
            setAccError(t('Nu pornește sunetul. Verifică ieșirea audio din Setări.'));
            setAccPlaying(false);
        }
    }, [previewAreAcompaniament, previewNumber, projecting, previewLive, t]);

    /** Imnul e chiar acum pe ecran — de asta atârnă ce face o apăsare. */
    const accLive = projecting && previewLive;

    /**
     * Apăsarea pe butonul principal.
     *
     * Cât timp fișierul e pe disc, se poartă exact ca înainte: pornește sau
     * oprește. Ce se adaugă e traseul descărcării, care nu mai e același peste tot:
     * cu imnul PE ECRAN, muzica pornește singură când fișierul e gata — s-a anunțat
     * imnul, nu mai are cine apăsa a doua oară. Cu imnul doar PREGĂTIT, descărcarea
     * se oprește acolo: sunetul pornit peste cel care încă vorbește e greșeala pe
     * care operatorul o repară în panică.
     *
     * Cu fișierul pe disc și imnul încă neproiectat, aceeași apăsare îl pune pe
     * ecran, pe titlu, și abia apoi pornește acompaniamentul. Fără ecran, avansul
     * pe marcaje n-ar avea ce muta, iar butonul n-ar face nimic în plus față de
     * „Doar acompaniamentul".
     */
    const accToggle = useCallback(async () => {
        if (accPlaying) { accStop(); return; }
        // Apăsare în timpul descărcării = frâna: fișierul vine în continuare,
        // dar nu mai pornește singur.
        if (accLoading) { accAutoplayAnulat.current = true; return; }
        if (!previewAreAcompaniament) return;
        const numar = parseInt(String(previewNumber).replace(/\D/g, ''), 10);
        if (!Number.isFinite(numar)) return;

        if (!accInfo?.local) {
            accAutoplayAnulat.current = false;
            const gen = accGeneratie.current;
            const rez = await accDownload(numar);
            if (!rez) return;
            if (!accLive) return;                      // pregătire, nu pornire
            if (accAutoplayAnulat.current) return;     // s-a apăsat frâna
            if (gen !== accGeneratie.current) return;  // între timp s-a ales alt imn
        }
        if (!accLive) {
            if (!previewSections.length) return;
            if (projecting) await goLivePreview();
            else await startProjection();
            await accPlay(true, true);
            return;
        }
        await accPlay(true);
    }, [accPlaying, accLoading, accStop, accDownload, accPlay, accInfo, accLive,
        previewAreAcompaniament, previewNumber, previewSections.length, projecting,
        goLivePreview, startProjection]);

    /**
     * „Doar acompaniamentul": același sunet, dar strofele rămân ale operatorului.
     * Înainte de proiecție nu deschide nimic — e pentru ascultat melodia sau pentru
     * un preludiu fără text pe ecran.
     */
    const accPlayOnly = useCallback(async () => {
        if (accPlaying) { accStop(); return; }
        if (accLoading) { accAutoplayAnulat.current = true; return; }
        if (!previewAreAcompaniament) return;
        const numar = parseInt(String(previewNumber).replace(/\D/g, ''), 10);
        if (!Number.isFinite(numar)) return;
        if (!accInfo?.local) {
            accAutoplayAnulat.current = false;
            const gen = accGeneratie.current;
            const rez = await accDownload(numar);
            if (!rez) return;
            if (!accLive) return;
            if (accAutoplayAnulat.current) return;
            if (gen !== accGeneratie.current) return;
        }
        await accPlay(false);
    }, [accPlaying, accLoading, accStop, accDownload, accPlay, accInfo, accLive,
        previewAreAcompaniament, previewNumber]);

    // Un singur obiect de control, folosit și în previzualizare, și în bara de
    // proiecție — ca butonul să arate identic în amândouă și să nu apuce nimeni
    // să le lase să se despartă.
    const accControl: AccompanimentControl | null = useMemo(() => (
        previewType === 'hymn' && accInfo
            ? {
                playing: accPlaying,
                loading: accLoading,
                remaining: accRemaining,
                needsDownload: !accInfo.local,
                sizeMb: accInfo.bytes / 1_000_000,
                error: accError,
                sync: accSync,
                hasMarks: accHasMarks,
                // Ce va face apăsarea, ca să scrie asta pe buton ÎNAINTE de apăsare.
                willPlay: !!accInfo.local || accLive,
                onScreen: accLive,
                // Trei stări cât cântă, fiecare spusă pe față: merge singur, a preluat
                // operatorul, sau e doar muzica și strofele au fost mereu ale lui.
                autoState: accPlaying
                    ? (accSync ? (accPreluat ? 'preluat' : 'auto') : 'doar')
                    : null,
                warn: accHasMarks ? accWarn : null,
                onToggle: accToggle,
                onPlayOnly: accPlayOnly,
            }
            : null
    ), [previewType, accInfo, accPlaying, accLoading, accRemaining, accError, accSync,
        accHasMarks, accLive, accPreluat, accWarn, accToggle, accPlayOnly]);

    // Starea acompaniamentului pentru iconițele din listă; se recitește când sosesc
    // marcajele de sincronizare sau se pun cu mâna.
    useEffect(() => {
        const citeste = () => window.electron.accompaniment.states()
            .then(s => setAccStates({
                available: new Set(s.available), present: new Set(s.present), synced: new Set(s.synced),
                warn: new Map(Object.entries(s.warn ?? {}).map(([n, w]) => [Number(n), w])),
            }))
            .catch(() => { /* fără manifest încă */ });
        citeste();
        // Marcajele imnului pregătit se recitesc și ele: altfel o salvare din meniul
        // de sincronizare ajunge la redare abia după ce se alege alt imn.
        window.electron.accompaniment.onChanged(() => { citeste(); setAccMarksRev(r => r + 1); });
        return () => window.electron.accompaniment.offChanged();
    }, []);

    // Informația despre imnul pregătit: durată, dacă e local, și marcajele.
    //
    // Marcajele se citesc AICI, nu după `play()`: `marksFor` le ia din memoria
    // procesului principal, fără rețea și fără disc, deci nu costă nimic să le
    // știm devreme — iar butonul poate spune dinainte că imnul merge singur.
    //
    // Marcajele se folosesc DOAR dacă textul de pe calculator are forma pentru care
    // au fost făcute. O strofă adăugată sau împărțită pe două ecrane (de o corectură
    // sau de biserică) le-ar decala pe toate: atunci imnul rămâne manual.
    const previewForma = useMemo(() => formaImnului(previewSections), [previewSections]);
    useEffect(() => {
        const gol = () => { accMarks.current = null; setAccHasMarks(false); setAccWarn(null); };
        if (!previewAreAcompaniament) { setAccInfo(null); gol(); return; }
        const numar = parseInt(String(previewNumber).replace(/\D/g, ''), 10);
        if (!Number.isFinite(numar)) { setAccInfo(null); gol(); return; }
        let anulat = false;
        window.electron.accompaniment.info(numar)
            .then(i => { if (!anulat) setAccInfo(i); })
            .catch(() => { if (!anulat) setAccInfo(null); });
        window.electron.accompaniment.sync(numar)
            .then(s => {
                if (anulat) return;
                if (!s || (s.form && s.form !== previewForma)) {
                    gol();
                    return;
                }
                accMarks.current = s.marks;
                setAccHasMarks(true);
                setAccWarn(s.warn);
            })
            .catch(() => { if (!anulat) gol(); });
        return () => { anulat = true; };
    }, [previewAreAcompaniament, previewNumber, previewForma, accMarksRev]);

    // Schimbarea imnului oprește acompaniamentul precedent — altfel ar cânta
    // peste imnul nou, iar operatorul n-ar ști de unde vine sunetul.
    useEffect(() => {
        accStop(true);
        setAccError('');
        // Ștergerea e sincronă, iar efectul de mai sus le reîncarcă din promisiune:
        // așa nu există clipa în care butonul imnului nou ar porni pe marcajele
        // celui vechi.
        accMarks.current = null;
        setAccHasMarks(false);
        setAccWarn(null);
        accAutoplayAnulat.current = false;
        // O descărcare pornită pentru imnul de dinainte nu mai are voie să-i pornească
        // muzica peste cel nou, când se termină.
        accGeneratie.current++;
        accAutoOprit.current = false;
        setAccPreluat(false);
        setAccSync(false);
        if (accBlobUrl.current) {
            URL.revokeObjectURL(accBlobUrl.current);
            accBlobUrl.current = null;
            accBlobFor.current = null;
        }
    }, [previewNumber, previewType, accStop]);

    // Ecranul de proiecție ales nu e conectat: proiecția așteaptă ascunsă și revine
    // singură; cât lipsește, caseta de sub colecții spune care ecran lipsește.
    useEffect(() => window.electron.projection.onScreen(({ conectat, nume }) => {
        if (conectat) {
            setEcranLipsa(null);
            showToast(t('Ecranul de proiecție a revenit.'), 5000);
        } else {
            setEcranLipsa(nume ?? '');
        }
    }), [t]);

    // Listen for projection closed
    useEffect(() => {
        window.electron.projection.onClosed(() => {
            setProjecting(false);
            setEcranLipsa(null);
            setProjSlideIndex(0);
            setPreviewLive(false);
            accStop(true);
            realtimeCtl.notifyClosed();
        });
        window.electron.projection.onControllerSync(({ currentIndex }) => {
            setProjSlideIndex(currentIndex);
        });
        window.electron.projection.onOperatorNav(() => accPreia());
        return () => {
            window.electron.projection.offClosed();
            window.electron.projection.offControllerSync();
            window.electron.projection.offOperatorNav();
        };
    }, [accStop, accPreia]);

    // ── Tab switch ──
    const switchTab = useCallback((newTab: Tab) => {
        // Save current tab widths
        layoutWidthsRef.current[tabRef.current] = { sidebarWidth, previewWidth };
        // Restore new tab widths
        const nw = layoutWidthsRef.current[newTab];
        setSidebarWidth(nw.sidebarWidth);
        setPreviewWidth(nw.previewWidth);
        tabRef.current = newTab;

        setTab(newTab);
        setRefSearch('');
        setContentSearch('');
        setBibleSearchResults(null);
        setBibleSearchScope(null);
        setBiblePassage(null);
        setBibleRefError(null);
        if (!projecting) clearPreview();
        // La Imnuri și Biblia se poate scrie imediat numărul sau trimiterea.
        if (newTab === 'imnuri' || newTab === 'biblia') {
            requestAnimationFrame(() => refSearchRef.current?.focus());
        }
    }, [projecting, clearPreview, sidebarWidth, previewWidth]);

    // ── Bible navigation ──
    const selectBook = useCallback(async (book: BibleBook) => {
        setSelectedBookId(book.id);
        setSelectedBookName(book.name);
        setSelectedChapter(null);
        setVerses([]);
        setSelectedVerseIdx(0);
        setBibleSearchResults(null);
        setBiblePassage(null);
        const chs = await window.electron.bible.getChapters(book.id);
        setChapters(chs);
    }, []);

    const selectChapter = useCallback(async (ch: number) => {
        if (!selectedBookId) return;
        setBiblePassage(null);
        setSelectedChapter(ch);
        const vrs = await window.electron.bible.getVerses(selectedBookId, ch);
        setVerses(vrs);
        setSelectedVerseIdx(0);
    }, [selectedBookId]);

    // When a chapter is selected and verses load, show ALL verses in preview
    useEffect(() => {
        if (skipAutoPreviewRef.current) {
            skipAutoPreviewRef.current = false;
            return;
        }
        if (verses.length > 0 && selectedChapter) {
            const book = books.find(b => b.id === selectedBookId);
            const secs = verses.map((v: BibleVerse) => ({
                text: v.text,
                type: 'verse',
                label: `v. ${v.verse}`,
            }));
            setPreviewType('bible');
            setPreviewSections(secs);
            setPreviewTitle(`${book?.name ?? ''} ${selectedChapter}`);
            setPreviewNumber(book?.abbreviation ?? '');
            setProjSlideIndex(0);
            setSelectedVerseIdx(0);
            setPreviewLive(false);
        }
    }, [verses, selectedChapter, books, selectedBookId]);

    // Esc golește previzualizarea, dar capitolul și lista de versete rămân pe ecran.
    // Efectul de mai sus nu se mai declanșează (`verses` n-a fost înlocuit), așa că
    // alegerea altui verset din ACELAȘI capitol nu mai avea ce proiecta: Enter părea
    // fără efect și trebuia ieșit pe alt capitol și revenit. Refacem previzualizarea
    // aici, pe loc, fără să mutăm versetul ales înapoi la primul.
    const alegeVersetul = useCallback((idx: number) => {
        setSelectedVerseIdx(idx);
        setProjSlideIndex(idx);
        // Alt verset ales în timpul proiecției = pregătit; Enter îl trimite pe ecran.
        setPreviewLive(false);
        if (previewType === 'bible' && previewSections.length > 0) return;
        if (!verses.length || !selectedChapter) return;
        const book = books.find(b => b.id === selectedBookId);
        setPreviewType('bible');
        setPreviewSections(verses.map((v: BibleVerse) => ({
            text: v.text,
            type: 'verse',
            label: `v. ${v.verse}`,
        })));
        setPreviewTitle(`${book?.name ?? ''} ${selectedChapter}`);
        setPreviewNumber(book?.abbreviation ?? '');
    }, [previewType, previewSections.length, verses, selectedChapter, books, selectedBookId]);

    // ── Video actions ──
    const loadVideoFile = useCallback(async () => {
        const filePath = await window.electron.video.pickFile();
        if (!filePath) return;
        setVideoLoading(true);
        setVideoError(null);
        try {
            const result = await window.electron.video.prepare(filePath);
            if (result.error) {
                setVideoError(t('Nu am putut pregăti videoclipul: {err}', { err: result.error }));
                setVideoLoading(false);
                return;
            }
            const url = result.url ?? '';
            const name = result.name ?? '';
            // Add to unified playlist
            const addResult = await window.electron.playlist.addLocal(url, name);
            if (addResult.entry) {
                setYoutubePlaylist(prev => [...prev, addResult.entry!]);
            }
        } catch (err) {
            setVideoError(t('Nu am putut pregăti videoclipul: {err}', { err: (err as Error)?.message ?? t('eroare necunoscută') }));
        }
        setVideoLoading(false);
    }, [t]);

    const videoStartPlayback = useCallback(async (url: string, name: string) => {
        setVideoName(name);
        setVideoUrl(url);
        setVideoStatus({ currentTime: 0, duration: 0, paused: true });
        setFloatingMonitorHidden(false);
        liveBus.notify();
        await window.electron.video.startPlayback(url, name);
        // Fereastra de proiecție poate fi una nouă: îi spunem volumul afișat aici,
        // altfel sala primea 100% cu cursorul pe 30% sau pe „fără sunet".
        window.electron.video.volume(videoMuted ? 0 : videoVolume);
    }, [videoMuted, videoVolume]);

    const videoPlay = useCallback(() => window.electron.video.play(), []);
    const videoPause = useCallback(() => window.electron.video.pause(), []);
    const videoStop = useCallback(() => {
        window.electron.video.stop();
        setVideoStatus(null);
        setVideoName('');
        setVideoUrl('');
        setVideoError(null);
    }, []);
    const videoSeek = useCallback((time: number) => window.electron.video.seek(time), []);
    const videoSetVolume = useCallback((vol: number) => {
        setVideoVolume(vol);
        setVideoMuted(false);
        window.electron.video.volume(vol);
    }, []);
    const videoToggleMute = useCallback(() => {
        setVideoMuted(m => {
            const next = !m;
            window.electron.video.volume(next ? 0 : videoVolume);
            return next;
        });
    }, [videoVolume]);

    // YouTube playlist actions
    const youtubeAdd = useCallback(async (url: string, audioOnly: boolean) => {
        const result = await window.electron.youtube.add(url, undefined, audioOnly);
        if (result.error) {
            return result.error;
        }
        if (result.entry) {
            setYoutubePlaylist(prev => [...prev, result.entry!]);
        }
        return null;
    }, []);

    const youtubeRemove = useCallback(async (id: string) => {
        await window.electron.youtube.remove(id);
        setYoutubePlaylist(prev => prev.filter(e => e.id !== id));
    }, []);

    const youtubeDelete = useCallback(async (id: string) => {
        await window.electron.youtube.delete(id);
        setYoutubePlaylist(prev => prev.filter(e => e.id !== id));
    }, []);

    const youtubePlay = useCallback(async (id: string) => {
        setVideoError(null);
        const result = await window.electron.playlist.getFileUrl(id);
        if (result.error || !result.url) {
            setVideoError(t('{err}. Alege-l din nou din listă.', { err: result.error || t('Fișierul nu a putut fi redat') }));
            return;
        }
        videoStartPlayback(result.url, result.name ?? t('Video'));
    }, [videoStartPlayback, t]);

    const youtubeRetry = useCallback(async (id: string) => {
        setYoutubePlaylist(prev => prev.map(e =>
            e.id === id ? { ...e, status: 'downloading' as const, error: undefined } : e
        ));
        await window.electron.youtube.retryDownload(id);
    }, []);

    const youtubeUpdateTitle = useCallback(async (id: string, title: string) => {
        await window.electron.youtube.updateTitle(id, title);
        setYoutubePlaylist(prev => prev.map(e =>
            e.id === id ? { ...e, title } : e
        ));
    }, []);

    // ── Load Bible reference (Enter-triggered, BibleShow-style) ──
    const loadBibleReference = useCallback(async (): Promise<boolean> => {
        const input = refSearch.trim();
        if (!input) return false;

        const ref = parseBibleReference(input);
        if (!ref) return false;

        const book = matchBibleBook(ref.bookQuery, books);
        if (!book) return false;

        // Întâi se citește tot, apoi se schimbă ce e pe ecran: o trimitere care nu
        // există lăsa textul capitolului vechi sub numele cărții noi.
        const chs = await window.electron.bible.getChapters(book.id);
        // Cărțile cu un singur capitol: „iuda 5" înseamnă versetul 5.
        if (ref.chapter && !ref.verse && chs.length === 1 && ref.chapter !== chs[0]) {
            ref.verse = ref.chapter;
            ref.chapter = chs[0];
        }
        const vrs = ref.chapter ? await window.electron.bible.getVerses(book.id, ref.chapter) : [];
        if (ref.chapter && !vrs.length) return false;
        if (ref.chapter && ref.verse && !vrs.some((v: BibleVerse) => v.verse === ref.verse)) return false;
        const passage = ref.chapter && ref.verse && ref.endVerse
            ? await window.electron.bible.getVerseRange(book.id, ref.chapter, ref.verse, ref.endVerse)
            : [];

        // Always expand sidebar tree: select book + load chapters
        setSelectedBookId(book.id);
        setSelectedBookName(book.name);
        setBibleSearchResults(null);
        setBiblePassage(null);
        setChapters(chs);

        if (!ref.chapter) {
            // Only book matched → show chapters, no chapter/verse selected
            setSelectedChapter(null);
            setVerses([]);
            setPreviewType(null);
            setPreviewSections([]);
            setProjSlideIndex(0);
            return true;
        }

        // Load chapter verses + expand sidebar to chapter
        setSelectedChapter(ref.chapter);
        skipAutoPreviewRef.current = true; // prevent auto-preview from overriding our precise index

        if (ref.verse && ref.endVerse && passage.length) {
            // Interval de versete (ex: gen 1:3-5) → afișează DOAR pasajul; contorul n/N și
            // săgețile rămân în pasaj, iar ↓ dincolo de ultimul verset extinde la tot capitolul.
            setVerses(passage);
            const secs = passage.map((v: BibleVerse) => ({ text: v.text, type: 'verse', label: `v. ${v.verse}` }));
            setPreviewType('bible');
            setPreviewSections(secs);
            setPreviewTitle(`${book.name} ${ref.chapter}`);
            setPreviewNumber(book.abbreviation);
            setProjSlideIndex(0);
            setSelectedVerseIdx(0);
            setBiblePassage({ bookId: book.id, chapter: ref.chapter, endVerse: ref.endVerse });
            return true;
        }

        setVerses(vrs);

        if (ref.verse) {
            // Full reference (book + chapter + verse) → load all verses, navigate to specific one
            const verseIdx = vrs.findIndex((v: BibleVerse) => v.verse === ref.verse);
            const idx = Math.max(0, verseIdx);
            const secs = vrs.map((v: BibleVerse) => ({ text: v.text, type: 'verse', label: `v. ${v.verse}` }));
            setPreviewType('bible');
            setPreviewSections(secs);
            setPreviewTitle(`${book.name} ${ref.chapter}`);
            setPreviewNumber(book.abbreviation);
            setProjSlideIndex(idx);
            setSelectedVerseIdx(idx);
        } else {
            // Chapter only → load all verses, start at first
            const secs = vrs.map((v: BibleVerse) => ({ text: v.text, type: 'verse', label: `v. ${v.verse}` }));
            setPreviewType('bible');
            setPreviewSections(secs);
            setPreviewTitle(`${book.name} ${ref.chapter}`);
            setPreviewNumber(book.abbreviation);
            setProjSlideIndex(0);
            setSelectedVerseIdx(0);
        }

        return true;
    }, [refSearch, books]);

    // ── Password helper ──
    const requirePassword = useCallback((action: () => void, title: string) => {
        if (!adminPasswordHash) {
            action();
            return;
        }
        setPasswordModal({ action, title });
    }, [adminPasswordHash]);

    useEffect(() => {
        adminGate.require = requirePassword;
    }, [requirePassword]);

    // Deschide editorul fără să mai ceară parola. Se folosește imediat după un
    // import — care a cerut-o deja — și din lista de imnuri de verificat.
    const deschideEditorul = useCallback(async (hymnId: number) => {
        const data = await window.electron.db.getHymnWithSections(hymnId);
        if (!data) return;
        setActiveCategoryId(data.category_id ?? undefined);
        setHymnEditor({
            mode: 'edit',
            hymnId: data.id,
            number: data.number,
            title: data.title,
            sections: data.sections.map(s => ({ type: s.type, text: s.text })),
            categoryId: data.category_id ?? undefined,
        });
    }, []);

    // ── Context menu actions ──
    const openEditHymn = useCallback(async (hymnId: number) => {
        const data = await window.electron.db.getHymnWithSections(hymnId);
        if (!data) return;
        const doEdit = () => {
            setHymnEditor({
                mode: 'edit',
                hymnId: data.id,
                number: data.number,
                title: data.title,
                sections: data.sections.map(s => ({ type: s.type, text: s.text })),
                categoryId: data.category_id ?? undefined,
            });
        };
        // Check if within grace period
        if (isWithinGracePeriod(data.created_at)) {
            doEdit();
        } else {
            requirePassword(doEdit, t('Editare imn'));
        }
    }, [requirePassword, t]);

    const deleteHymnAction = useCallback(async (hymnId: number) => {
        const doDelete = async () => {
            if (!await confirmGate.ask(t('Sigur vrei să ștergi acest imn?'))) return;
            await window.electron.hymn.delete(hymnId);
            if (selectedHymnId === hymnId) {
                clearPreview();
                setSelectedHymnId(null);
            }
            loadHymns();
            loadCategories();
        };
        // Get hymn data to check grace period
        const data = await window.electron.db.getHymnWithSections(hymnId);
        if (data && isWithinGracePeriod(data.created_at)) {
            doDelete();
        } else {
            requirePassword(doDelete, t('Ștergere imn'));
        }
    }, [selectedHymnId, clearPreview, loadHymns, loadCategories, requirePassword, t]);

    // ── Adaugă imn ──
    // Imnurile noi merg în „Imnurile mele", colecția utilizatorului. „Imnuri Speciale"
    // e colecția oficială, numerotată de autori: dacă ar scrie direct acolo, un imn
    // oficial cu același număr i l-ar înlocui la prima actualizare.
    const openAddHymn = useCallback(async () => {
        const mine = categories.find(c => c.name === 'Imnurile mele');
        const specialId = mine?.id;
        if (specialId !== undefined && activeCategoryId !== specialId) {
            if (!await confirmGate.ask(t('Imnurile pe care le adaugi tu se strâng în «Imnurile mele». Continui?'))) return;
            setActiveCategoryId(specialId);
        }
        setHymnEditor({
            mode: 'add',
            number: '',
            title: '',
            sections: [{ type: 'strofa', text: '' }],
            categoryId: specialId ?? activeCategoryId,
        });
    }, [categories, activeCategoryId, t]);

    // ── Adu imnuri din PowerPoint ──
    // Tot aici, lângă „+", nu în Setări: importul din Setări nu punea nicio
    // categorie, iar imnul intra în baza de date fără să apară în vreo listă.
    const importaDinPowerPoint = useCallback((deUnde: 'fisiere' | 'folder') => {
        const mine = categories.find(c => c.name === 'Imnurile mele');
        if (!mine) { showToast(t('Nu găsesc colecția «Imnurile mele»')); return; }
        requirePassword(async () => {
            let rezultat: ImportResult | null = null;
            if (deUnde === 'folder') {
                const folder = await window.electron.dialog.selectFolder();
                if (!folder) return;
                showToast(t('Se importă imnurile…'));
                rezultat = await window.electron.db.importPresentations(folder, mine.id);
            } else {
                const fisiere = await window.electron.dialog.selectPresentationFiles();
                if (!fisiere?.length) return;
                showToast(t('Se importă imnurile…'));
                rezultat = await window.electron.db.importPresentationFiles(fisiere, mine.id);
            }
            await loadCategories();
            await loadHymns();
            setActiveCategoryId(mine.id);
            const r = rezultat;
            if (r.failed) showToast(t('{success} imnuri adăugate, {failed} eșuate', { success: r.success, failed: r.failed }));
            // Dublurile imnurilor oficiale nu intră: le spunem unde le găsește.
            if (r.skipped.length === 1) {
                showToast(t('«{title}» există deja: {official}. Nu l-am mai adăugat.',
                    { title: r.skipped[0].title, official: r.skipped[0].official }), 8000);
            } else if (r.skipped.length > 1) {
                const exemple = r.skipped.slice(0, 3).map(s => s.official).join(', ');
                showToast(t('{n} imnuri existau deja în colecțiile oficiale ({exemple}…) și nu le-am mai adăugat.',
                    { n: r.skipped.length, exemple }), 8000);
            }

            // Un singur imn: îl deschidem pe loc, ca să poată fi îndreptat imediat —
            // conversia din slide-uri rareori nimerește totul din prima.
            if (r.success === 1 && r.ids.length === 1) {
                await deschideEditorul(r.ids[0]);
                return;
            }
            // Mai multe: rămân marcate «de verificat» și se citesc pe rând, din cardul
            // „De citit” al casetei. Nimeni nu se uită peste 200 de imnuri pe loc.
            if (r.success > 0) {
                showToast(t('{success} imnuri adăugate în «Imnurile mele» — te așteaptă la verificat', { success: r.success }));
                reincarcaCasetaRef.current?.();
            }
        }, deUnde === 'folder' ? t('Import imnuri din folder') : t('Import imnuri din PowerPoint'));
    }, [categories, requirePassword, loadCategories, loadHymns, deschideEditorul, t]);

    // ── Global keyboard ──
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            const inInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
                || (e.target instanceof HTMLElement && e.target.isContentEditable);
            // Meniul de sincronizare are tastele lui (Space, Enter, săgețile): aici ar
            // proiecta imnul pregătit la fiecare Enter de marcare.
            if (modalOpen || feedbackKind || whatsNew || hymnEditor || passwordModal || needsPasswordSetup
                || needsChurchInfo || forgotPwOpen || setPwOpen || adminOpen) return;

            // Esc în caseta de etichetă renunță la modificare; nu oprește proiecția.
            if (e.target instanceof HTMLElement && e.target.classList.contains('yt-playlist-title-input')) return;

            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopImmediatePropagation();
                // Realtime: primul Esc închide editorul mare, al doilea oprește proiecția
                if (realtimeCtl.overlayOpen) { realtimeCtl.closeOverlay(); return; }
                if (realtimeCtl.projected) { realtimeCtl.stop(); return; }
                // Stop video if active
                if (videoStatus) {
                    videoStop();
                    return;
                }
                if (projecting) {
                    stopProjection();
                } else if (previewSections.length > 0) {
                    clearPreview();
                }
                // Always clear search fields and focus
                setRefSearch('');
                setContentSearch('');
                refSearchRef.current?.focus();
                return;
            }

            // ── Scurtături video (tab Video, video încărcat, în afara câmpurilor text) ──
            if (tab === 'video' && videoUrl && !inInput) {
                const k = e.key;
                if (k === ' ') {
                    e.preventDefault(); e.stopImmediatePropagation();
                    if (videoStatus?.paused ?? true) videoPlay(); else videoPause();
                    return;
                }
                if (k === 'ArrowRight' || k === 'ArrowLeft') {
                    e.preventDefault(); e.stopImmediatePropagation();
                    const delta = (e.shiftKey ? 30 : 5) * (k === 'ArrowRight' ? 1 : -1);
                    const cur = videoStatus?.currentTime ?? 0;
                    const dur = videoStatus?.duration ?? 0;
                    const upper = dur > 0 ? dur : cur + Math.abs(delta);
                    videoSeek(Math.max(0, Math.min(cur + delta, upper)));
                    return;
                }
                if (k === 'ArrowUp' || k === 'ArrowDown') {
                    e.preventDefault(); e.stopImmediatePropagation();
                    const base = videoMuted ? 0 : videoVolume;
                    videoSetVolume(Math.max(0, Math.min(1, base + (k === 'ArrowUp' ? 0.05 : -0.05))));
                    return;
                }
                if (k === 'm' || k === 'M') {
                    e.preventDefault(); e.stopImmediatePropagation();
                    videoToggleMute();
                    return;
                }
            }

            // ── Ctrl+Alt+Shift+M: meniul de administrare ──
            // Trei modificatoare plus o literă: imposibil de nimerit din greșeală.
            // Urmează parola — reglajele de aici mută proiecția pentru toată biserica.
            //
            // `e.code`, NU `e.key`: pe macOS, Alt(Option) e tasta de caractere
            // speciale, deci Alt+M ajunge la pagină ca „µ" și comparația cu „m"
            // nu se potrivește niciodată. `code` spune ce tastă fizică s-a apăsat,
            // indiferent ce literă produce ea cu modificatoarele apăsate.
            if (e.code === 'KeyM' && e.ctrlKey && e.altKey && e.shiftKey) {
                e.preventDefault(); e.stopImmediatePropagation();
                if (adminOpen) return;
                requirePassword(() => setAdminOpen(true), t('Administrare — sincronizare'));
                return;
            }

            // ── A: acompaniament ──
            // Space e ocupat de două ori (avans strofă și play/pause video), iar
            // mâna dreaptă stă pe săgeți — A cade sub stânga și nu se bate cu nimic.
            if ((e.key === 'a' || e.key === 'A') && !inInput && !e.ctrlKey && !e.metaKey && !e.altKey) {
                if (previewType === 'hymn' && accInfo) {
                    e.preventDefault();
                    void accToggle();
                    return;
                }
            }

            if (e.key === 'Enter' && !inInput) {
                e.preventDefault();
                if (projecting) {
                    // imn PREGĂTIT → Enter îl trece live; altfel navigarea o face ProjectorController
                    if (!previewLive) goLivePreview();
                } else if (previewSections.length > 0) {
                    startProjection(projSlideIndexRef.current);
                }
                return;
            }

            // Realtime: navighează slide-urile prezentării proiectate din fereastra
            // principală — aceeași rută ca butoanele ‹ › (goSlide → projection.updateText).
            // Săgeți/PageUp/PageDown/Space; nu fură tastele când scrii în editor (!inInput).
            const tastaPrez = keyAction(e);
            if (realtimeCtl.presSlides > 1 && !inInput && (tastaPrez === 'next' || tastaPrez === 'prev')) {
                e.preventDefault();
                if (tastaPrez === 'next') realtimeCtl.nextSlide();
                else realtimeCtl.prevSlide();
                return;
            }

            // ↑↓ navigate hymn list / bible verses
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !inInput) {
                // Bara de proiecție le preia doar cât e pe ecran ce e în previzualizare;
                // cu un imn pregătit, săgețile merg mai departe prin listă.
                if (projecting && previewLive) return;
                e.preventDefault();
                if (tab === 'imnuri') {
                    const currentIdx = hymns.findIndex(h => h.id === selectedHymnId);
                    let nextIdx: number;
                    if (e.key === 'ArrowDown') {
                        nextIdx = currentIdx < hymns.length - 1 ? currentIdx + 1 : currentIdx;
                    } else {
                        nextIdx = currentIdx > 0 ? currentIdx - 1 : 0;
                    }
                    if (hymns[nextIdx]) {
                        previewHymn(hymns[nextIdx].id);
                    }
                } else if (tab === 'biblia' && verses.length > 0) {
                    const newIdx = e.key === 'ArrowDown'
                        ? Math.min(selectedVerseIdx + 1, verses.length - 1)
                        : Math.max(selectedVerseIdx - 1, 0);
                    alegeVersetul(newIdx);
                }
                return;
            }

            // Quick focus search with /
            if (e.key === '/' && !inInput) {
                e.preventDefault();
                refSearchRef.current?.focus();
                refSearchRef.current?.select();
            }
        };
        window.addEventListener('keydown', handler, true);
        return () => window.removeEventListener('keydown', handler, true);
    }, [projecting, previewSections, modalOpen, feedbackKind, whatsNew, hymnEditor, passwordModal, needsPasswordSetup,
        needsChurchInfo, forgotPwOpen, setPwOpen,
        stopProjection, clearPreview, startProjection, tab, hymns, selectedHymnId, previewHymn,
        previewLive, goLivePreview,
        videoStatus, videoStop, videoUrl, videoVolume, videoMuted,
        videoPlay, videoPause, videoSeek, videoSetVolume, videoToggleMute,
        verses, selectedVerseIdx, books, selectedBookId, selectedChapter, alegeVersetul,
        accToggle, accInfo, previewType, adminOpen, requirePassword, t]);

    // ── Resizable column drag handlers ──
    const onResizeMouseDown = useCallback((which: 'sidebar' | 'preview') => {
        draggingRef.current = which;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        const onMouseMove = (e: MouseEvent) => {
            if (!draggingRef.current || !mainAreaRef.current) return;
            const rect = mainAreaRef.current.getBoundingClientRect();
            if (draggingRef.current === 'sidebar') {
                const newW = Math.max(120, Math.min(400, e.clientX - rect.left));
                setSidebarWidth(newW);
            } else {
                const newW = Math.max(300, Math.min(900, rect.right - e.clientX));
                setPreviewWidth(newW);
            }
        };

        const onMouseUp = () => {
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            draggingRef.current = null;
            // Save per-tab layout widths
            setTimeout(() => {
                const sw = document.querySelector<HTMLElement>('.sidebar')?.offsetWidth ?? 200;
                const pw = document.querySelector<HTMLElement>('.preview')?.offsetWidth ?? 640;
                layoutWidthsRef.current[tabRef.current] = { sidebarWidth: sw, previewWidth: pw };
                window.electron.settings.set({ layoutWidths: { ...layoutWidthsRef.current } });
            }, 50);
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }, []);

    // ── Search Enter/Esc/Arrow handler ──
    const onSearchKeydown = useCallback(async (e: React.KeyboardEvent, source: 'ref' | 'content' = 'ref') => {
        if (e.key === 'Enter') {
            e.preventDefault();

            // Check if user has a new/unconsumed search query
            const isNewSearch = refSearch.trim().length > 0 && !searchConsumedRef.current;

            if (tab === 'imnuri') {
                if (isNewSearch || (contentSearch.trim().length > 0 && !searchConsumedRef.current)) {
                    // Search nou → DOAR pregătește primul rezultat în previzualizare.
                    // În timpul proiecției NU mai oprim: imnul curent rămâne live până confirmi.
                    // Lista se cere acum, nu se ia cea de pe ecran: ea vine cu întârziere
                    // după tastare, iar un Enter rapid pregătea imnul din lista veche.
                    const gasite = await loadHymns();
                    if (gasite.length > 0) {
                        searchConsumedRef.current = true;
                        await previewHymn(gasite[0].id);
                    }
                } else if (previewSections.length > 0) {
                    // Search consumat + Enter = trece live (fluid dacă proiectăm, altfel pornește)
                    if (!projecting) startProjection(projSlideIndex);
                    else if (!previewLive) await goLivePreview();
                } else if (hymns.length > 0) {
                    // Fără previzualizare (ex. după curățare) → încarcă primul rezultat
                    searchConsumedRef.current = true;
                    await previewHymn(hymns[0].id);
                }
                return;
            }

            if (tab === 'biblia') {
                if (source === 'content') {
                    // Căutare în text: pornește DOAR la ≥3 litere; sub atât nu proiecta nimic
                    if (contentSearch.trim().length >= 3) {
                        await doBibleContentSearch();
                    }
                    return;
                }
                // source === 'ref' → referință biblică / proiecție
                if (isNewSearch) {
                    // Ca la imnuri: în timpul proiecției NU oprim. Trimiterea doar se
                    // pregătește, iar versetul de pe ecran rămâne până confirmi cu Enter.
                    const loaded = await loadBibleReference();
                    if (loaded) {
                        setPreviewLive(false);
                        searchConsumedRef.current = true;
                        setBibleRefError(null);
                    } else {
                        setBibleRefError(t('Nu am găsit «{query}». Scrie de exemplu: ioan 3 16, ps 23, gen 1:3', { query: refSearch.trim() }));
                    }
                } else if (previewSections.length > 0 && !projecting) {
                    startProjection(projSlideIndex);
                } else if (previewSections.length > 0 && !previewLive) {
                    await goLivePreview();
                } else if (!projecting && verses.length > 0) {
                    // Previzualizarea a fost golită cu Esc, dar capitolul e tot deschis:
                    // o aducem înapoi pe versetul ales, ca Enter să nu pară mort.
                    alegeVersetul(selectedVerseIdx);
                }
                return;
            }
            return;
        }

        // Din căutare, cu imnul de pe ecran în previzualizare, săgețile și PageUp/PageDown
        // schimbă strofa (ca în bara de proiecție); Space rămâne literă. + și − măresc
        // textul doar cât căutarea e deja proiectată: într-una nouă „ps 23:1-4" are nevoie de −.
        if (projecting && previewLive) {
            const tasta = keyAction(e.nativeEvent);
            if ((tasta === 'next' || tasta === 'prev') && e.key !== ' ') {
                e.preventDefault();
                navigateSlide(projSlideIndex + (tasta === 'next' ? 1 : -1));
                return;
            }
            if ((tasta === 'zoom-in' || tasta === 'zoom-out') && searchConsumedRef.current) {
                e.preventDefault();
                window.electron.projection.sendKeyRequest(tasta);
                return;
            }
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (tab === 'imnuri') {
                const currentIdx = hymns.findIndex(h => h.id === selectedHymnId);
                const nextIdx = currentIdx < hymns.length - 1 ? currentIdx + 1 : 0;
                if (hymns[nextIdx]) previewHymn(hymns[nextIdx].id);
            } else if (tab === 'biblia' && verses.length > 0) {
                // Continuă dincolo de pasaj: ↓ pe ultimul verset al intervalului
                // încarcă restul capitolului și trece la versetul următor.
                if (biblePassage && selectedVerseIdx >= verses.length - 1) {
                    const full = await window.electron.bible.getVerses(biblePassage.bookId, biblePassage.chapter);
                    const curVerse = verses[selectedVerseIdx]?.verse;
                    const contIdx = full.findIndex((v: BibleVerse) => v.verse === curVerse);
                    if (contIdx >= 0 && contIdx < full.length - 1) {
                        skipAutoPreviewRef.current = true;
                        setVerses(full);
                        setPreviewSections(full.map((v: BibleVerse) => ({ text: v.text, type: 'verse', label: `v. ${v.verse}` })));
                        setBiblePassage(null);
                        setSelectedVerseIdx(contIdx + 1);
                        setProjSlideIndex(contIdx + 1);
                    }
                    return;
                }
                const newIdx = Math.min(selectedVerseIdx + 1, verses.length - 1);
                alegeVersetul(newIdx);
            }
            return;
        }

        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (tab === 'imnuri') {
                const currentIdx = hymns.findIndex(h => h.id === selectedHymnId);
                const nextIdx = currentIdx > 0 ? currentIdx - 1 : hymns.length - 1;
                if (hymns[nextIdx]) previewHymn(hymns[nextIdx].id);
            } else if (tab === 'biblia' && verses.length > 0) {
                const newIdx = Math.max(selectedVerseIdx - 1, 0);
                alegeVersetul(newIdx);
            }
            return;
        }
    }, [projecting, previewSections, projSlideIndex, startProjection, tab,
        selectedHymnId, hymns, previewHymn, loadHymns, loadBibleReference,
        navigateSlide, contentSearch, doBibleContentSearch, refSearch, biblePassage,
        previewLive, goLivePreview,
        verses, selectedVerseIdx, alegeVersetul, t]);

    // ── Close context menu on click elsewhere ──
    useEffect(() => {
        if (!contextMenu) return;
        const handler = () => setContextMenu(null);
        window.addEventListener('click', handler);
        return () => window.removeEventListener('click', handler);
    }, [contextMenu]);

    // ── Badge LIVE global: ce se proiectează ACUM (orice sursă) ──
    const liveNow: string | null = (() => {
        if (videoUrl) return t('Video: {name}', { name: videoName || t('videoclip') });
        if (projecting) return liveLabel || t('Proiecție');
        const tl = timerCtl.live;
        if (tl) return tl.mode === 'clock' ? t('Ceas') : tl.mode === 'stopwatch' ? t('Cronometru') : t('Numărătoare');
        if (realtimeCtl.projected) return t('Anunț');
        return null;
    })();
    const stopAllProjection = () => {
        if (videoUrl) { videoStop(); return; }
        if (projecting) { stopProjection(); return; }
        // Ceas / Anunț: închide proiecția și resetează registrele de modul
        window.electron.projection.close();
        timerCtl.live = null; timerCtl.anchor = {};
        realtimeCtl.notifyClosed();
        liveBus.notify();
    };

    // ══════════════════════════════════════════════════════════════════════════
    // RENDER
    // ══════════════════════════════════════════════════════════════════════════

    return (
        <div className="app-root">
            {/* ── Actualizare obligatorie ──
                O bandă, nu un dialog care blochează: dacă asta apare sâmbătă la 10:00,
                operatorul trebuie să poată proiecta mai departe. Aplicația se repornește
                singură abia după ce ecranul de proiecție e închis. */}
            {forcedUpdate && (
                <div className="forced-update-bar">
                    <strong>{t('Actualizare obligatorie{versiune}.', { versiune: forcedUpdate.version ? t(' — versiunea {v}', { v: forcedUpdate.version }) : '' })}</strong>
                    {' '}
                    {forcedUpdate.waitingForProjection
                        ? t('Este descărcată și se instalează singură imediat ce închideți proiecția.')
                        : updateProgress > 0 && updateProgress < 100
                            ? t('Se descarcă… {pct}%', { pct: updateProgress })
                            : t('Se descarcă în fundal. Nu întrerupe programul.')}
                    {forcedUpdate.reason && (
                        <span className="forced-update-reason"> {forcedUpdate.reason}</span>
                    )}
                </div>
            )}

            {/* ── Header ── */}
            <header className="header">
                <div className="header-logo">
                    <Monitor className="icon-sm text-indigo-400" />
                    <span>{t('Proiecție')}</span>
                    {liveNow && (
                        <span className="live-badge" title={t('Se proiectează acum')}>
                            <span className="live-badge-text">● LIVE — {liveNow}</span>
                            <button className="live-badge-stop" onClick={stopAllProjection} title={t('Oprește proiecția')}>✕</button>
                        </span>
                    )}
                </div>

                {/* Tabs */}
                <div className="tabs">
                    <button
                        className={`tab-btn ${tab === 'imnuri' ? 'active' : ''}`}
                        onClick={() => switchTab('imnuri')}
                    >
                        {t('Imnuri')}
                    </button>
                    <button
                        className={`tab-btn ${tab === 'biblia' ? 'active' : ''}`}
                        onClick={() => switchTab('biblia')}
                    >
                        {t('Biblia')}
                    </button>
                    <button
                        className={`tab-btn ${tab === 'video' ? 'active' : ''}`}
                        onClick={() => switchTab('video')}
                    >
                        {t('Video')}
                    </button>
                    <button
                        className={`tab-btn ${tab === 'timer' ? 'active' : ''}`}
                        onClick={() => switchTab('timer')}
                    >
                        {t('Ceas')}
                    </button>
                    <button
                        className={`tab-btn ${tab === 'mesaj' ? 'active' : ''}`}
                        onClick={() => switchTab('mesaj')}
                    >
                        {t('Anunțuri')}
                    </button>
                </div>

                {/* Search boxes */}
                <div className="search-area">
                    {(tab === 'imnuri' || tab === 'biblia') && (<>
                        <div className="search-box">
                            <Search className="search-icon" />
                            <input
                                ref={refSearchRef}
                                type="text"
                                value={refSearch}
                                onChange={e => setRefSearch(e.target.value)}
                                onKeyDown={e => onSearchKeydown(e, 'ref')}
                                placeholder={tab === 'imnuri' ? t('Nr. / Titlu imn...') : 'ex: deu 12 12, ps 23, gen 1:3'}
                            />
                            {tab === 'biblia' && bibleRefError && (
                                <div className="search-msg search-msg-error">{bibleRefError}</div>
                            )}
                        </div>
                        <div className="search-box search-box-wide">
                            <Search className="search-icon" />
                            <input
                                type="text"
                                value={contentSearch}
                                onChange={e => setContentSearch(e.target.value)}
                                onKeyDown={e => onSearchKeydown(e, 'content')}
                                placeholder={tab === 'imnuri' ? t('Caută în text...') : t('Caută în Biblie...')}
                            />
                            {tab === 'biblia' && contentSearch.trim().length > 0 && contentSearch.trim().length < 3 && (
                                <div className="search-msg">{t('Scrie cel puțin 3 litere.')}</div>
                            )}
                        </div>
                        {tab === 'biblia' && availableTranslations.length > 1 && (
                            // Scurt, lângă căutare: numele întregi stau în titlu, la hover.
                            <div className="translation-toggle" role="group" aria-label={t('Traducerea Bibliei')}>
                                {availableTranslations.map(tr => (
                                    <button
                                        key={tr.id}
                                        className={tr.id === bibleTranslation ? 'on' : ''}
                                        title={tr.id === 'cornilescu' ? t('Cornilescu (română)') : tr.id === 'web' ? t('World English Bible (engleză)') : tr.id}
                                        onClick={() => { if (tr.id !== bibleTranslation) changeBibleTranslation(tr.id); }}
                                    >
                                        {tr.id === 'cornilescu' ? 'RO' : tr.id === 'web' ? 'EN' : tr.id.toUpperCase()}
                                    </button>
                                ))}
                            </div>
                        )}
                    </>)}
                </div>

                {/* Adaugă imn — scris de mână sau adus din PowerPoint. Tot ce intră pe
                    aici ajunge în „Imnurile mele". */}
                {tab === 'imnuri' && (
                    <div className="add-wrap">
                        <button
                            className="header-btn add-btn"
                            onClick={() => setAddMenuOpen(o => !o)}
                            title={t('Adaugă imnuri')}
                        >
                            <Plus className="icon-sm" />
                        </button>
                        {addMenuOpen && (
                            <>
                                <div className="add-menu-backdrop" onClick={() => setAddMenuOpen(false)} />
                                <div className="add-menu">
                                    <button onClick={() => { setAddMenuOpen(false); openAddHymn(); }}>
                                        {t('Scriu eu un imn nou')}
                                    </button>
                                    <button onClick={() => { setAddMenuOpen(false); importaDinPowerPoint('fisiere'); }}>
                                        {t('Din fișiere PowerPoint…')}
                                    </button>
                                    <button onClick={() => { setAddMenuOpen(false); importaDinPowerPoint('folder'); }}>
                                        {t('Dintr-un folder întreg…')}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                )}


                {/* O problemă sau o sugestie, trimisă autorilor — la un clic, nu în Setări */}
                <button className="header-btn" onClick={() => setFeedbackKind('bug')} title={t('Raportează o problemă')}>
                    <Bug className="icon-sm" />
                </button>
                <button className="header-btn" onClick={() => setFeedbackKind('suggestion')} title={t('Sugerează o îmbunătățire')}>
                    <Lightbulb className="icon-sm" />
                </button>

                {/* Ajutor */}
                <button className="header-btn" onClick={() => setModalOpen('help')} title={t('Ajutor — scurtături')}>
                    <HelpCircle className="icon-sm" />
                </button>

                {/* Settings */}
                <button className="header-btn header-btn-settings" onClick={() => setModalOpen('settings')} title={t('Setări')}>
                    <Settings className="icon-sm" />
                    <span className="header-btn-label">{t('Setări')}</span>
                </button>

            </header>

            {/* ── Main content area (3-column layout) ── */}
            <div
                className={`main-area ${tab === 'timer' || tab === 'mesaj' ? 'main-area-full' : ''}`}
                ref={mainAreaRef}
                style={{ gridTemplateColumns: `${sidebarWidth}px auto 1fr auto ${previewWidth}px` }}
            >
                {/* Sidebar */}
                <aside className="sidebar">
                    {tab === 'imnuri' ? (
                        <SidebarCategories
                            categories={categories}
                            activeCategoryId={activeCategoryId}
                            onSelect={id => {
                                setActiveCategoryId(id);
                                // după alegerea colecției se poate scrie direct numărul imnului;
                                // numărul vechi rămâne marcat, așa că tastarea îl înlocuiește
                                requestAnimationFrame(() => {
                                    refSearchRef.current?.focus();
                                    refSearchRef.current?.select();
                                });
                            }}
                        />
                    ) : tab === 'biblia' ? (
                        <SidebarBibleBooks
                            books={books}
                            selectedBookId={selectedBookId}
                            onSelect={selectBook}
                            onDeselectBook={() => {
                                setSelectedBookId(null);
                                setSelectedBookName('');
                                setSelectedChapter(null);
                                setChapters([]);
                                setVerses([]);
                                setSelectedVerseIdx(0);
                                setBibleSearchResults(null);
                                setBiblePassage(null);
                            }}
                        />
                    ) : tab !== 'video' ? (
                        /* Ceas / Realtime: fără liste în sidebar */
                        <div className="sidebar-list" />
                    ) : (
                        <SidebarVideoFilter
                            filter={videoFilter}
                            onFilter={setVideoFilter}
                            youtubePlaylist={youtubePlaylist}
                        />
                    )}
                    <CasetaMesaje projecting={projecting} rev={mesajeRev} ecranLipsa={ecranLipsa}
                        onOpenSettings={() => setModalOpen('settings')}
                        onChanged={() => { loadHymns(); reincarcaCasetaRef.current?.(); }}
                        onReviewHymn={deschideEditorul} />
                    {/* Update banner */}
                    {(updateInfo?.available || updateReady) && (
                        <div className="update-banner update-banner-sidebar">
                            <div className="update-banner-title">
                                <Download className="icon-sm" />
                                {updateReady
                                    ? t('Actualizare {v} descărcată', { v: updateInfo?.version ?? '' })
                                    : t('Versiune nouă: {v}', { v: updateInfo?.version ?? '' })}
                            </div>
                            {updateInfo?.notes && (
                                <div className="update-banner-changelog">{updateInfo.notes}</div>
                            )}
                            {updateError && (
                                <div className="update-banner-changelog" style={{ color: '#f87171' }}>
                                    {t('Eroare: {err}', { err: updateError })}
                                </div>
                            )}
                            {updateDownloading ? (
                                <div style={{ width: '100%' }}>
                                    <div style={{
                                        height: 6, borderRadius: 3, background: 'rgb(var(--fg-rgb) / 0.15)',
                                        overflow: 'hidden', marginBottom: 4,
                                    }}>
                                        <div style={{
                                            height: '100%', width: `${updateProgress}%`,
                                            background: 'var(--accent)', borderRadius: 3,
                                            transition: 'width 0.3s ease',
                                        }} />
                                    </div>
                                    <div style={{ fontSize: 11, textAlign: 'center', opacity: 0.7 }}>
                                        {updateTotal > 0
                                            ? t('{done} MB / {total} MB ({pct}%)', {
                                                done: (updateTransferred / 1048576).toFixed(1),
                                                total: (updateTotal / 1048576).toFixed(1),
                                                pct: updateProgress,
                                            })
                                            : t('{pct}% — se descarcă...', { pct: updateProgress })
                                        }
                                    </div>
                                </div>
                            ) : updateReady ? (
                                <button
                                    className="update-banner-btn"
                                    onClick={async () => {
                                        const r = await window.electron.update.install();
                                        if (r?.amanat) showToast(t('Proiecția e pornită. Actualizarea se instalează după ce o oprești.'), 8000);
                                    }}
                                >
                                    {t('Instalează și repornește')}
                                </button>
                            ) : (
                                <button
                                    className="update-banner-btn"
                                    onClick={() => {
                                        setUpdateDownloading(true);
                                        setUpdateProgress(0);
                                        setUpdateTransferred(0);
                                        setUpdateTotal(0);
                                        setUpdateError(null);
                                        window.electron.update.download();
                                    }}
                                >
                                    {t('Actualizează')}
                                </button>
                            )}
                            <div style={{ marginTop: 4, textAlign: 'center' }}>
                                <button
                                    style={{ fontSize: 10, opacity: 0.5, background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', textDecoration: 'underline' }}
                                    onClick={async () =>
                                        window.electron.openExternal(await window.electron.update.downloadPage())}
                                >
                                    {t('Descarcă manual din browser')}
                                </button>
                            </div>
                        </div>
                    )}
                    <button className="sidebar-hub" onClick={() => window.electron.openExternal('https://adventhub.ro')}>
                        adventhub.ro
                    </button>
                </aside>

                {/* Resize handle: sidebar | content */}
                <div className="resize-handle" onMouseDown={() => onResizeMouseDown('sidebar')} />

                {/* Content */}
                <div className="content">
                    {tab === 'timer' ? (
                        <TimerPanel />
                    ) : tab === 'mesaj' ? (
                        <MessagePanel />
                    ) : tab === 'imnuri' ? (
                        <HymnList
                            hymns={hymns}
                            categories={categories}
                            activeCategoryId={activeCategoryId}
                            selectedHymnId={selectedHymnId}
                            onSelect={previewHymn}
                            onContextMenu={(e, hymn) => {
                                e.preventDefault();
                                setContextMenu({ x: e.clientX, y: e.clientY, hymn });
                            }}
                            listRef={hymnListRef}
                            accStates={accStates}
                            accCategoryId={imnuriCrestineCategoryId}
                            deAles={deAles}
                        />
                    ) : tab === 'video' ? (
                        <VideoController
                            videoName={videoName}
                            videoStatus={videoStatus}
                            videoVolume={videoVolume}
                            videoMuted={videoMuted}
                            videoError={videoError}
                            videoLoading={videoLoading}
                            videoConverting={videoConverting}
                            youtubePlaylist={youtubePlaylist}
                            youtubeProgress={youtubeProgress}
                            videoFilter={videoFilter}
                            onPickFile={loadVideoFile}
                            onDismissError={() => setVideoError(null)}
                            onPlay={videoPlay}
                            onPause={videoPause}
                            onStop={videoStop}
                            onSeek={videoSeek}
                            onVolume={videoSetVolume}
                            onToggleMute={videoToggleMute}
                            onYoutubeAdd={youtubeAdd}
                            onYoutubeRemove={youtubeRemove}
                            onYoutubeDelete={youtubeDelete}
                            onYoutubePlay={youtubePlay}
                            onYoutubeRetry={youtubeRetry}
                            onYoutubeUpdateTitle={youtubeUpdateTitle}
                        />
                    ) : bibleSearchResults ? (
                        <BibleSearchResultsList
                            results={bibleSearchResults}
                            selectedIdx={selectedVerseIdx}
                            searchScope={bibleSearchScope?.label}
                            openScope={
                                selectedBookName
                                    ? selectedChapter
                                        ? `${selectedBookName} ${selectedChapter}`
                                        : selectedBookName
                                    : undefined
                            }
                            onScopeOpen={() => {
                                if (!selectedBookId) return;
                                setBibleSearchScope({
                                    bookId: selectedBookId,
                                    chapter: selectedChapter,
                                    label: selectedChapter ? `${selectedBookName} ${selectedChapter}` : selectedBookName,
                                });
                            }}
                            onScopeAll={() => setBibleSearchScope(null)}
                            onSelect={(idx) => {
                                setSelectedVerseIdx(idx);
                                const verse = bibleSearchResults[idx];
                                if (verse) previewBibleResult(verse);
                            }}
                        />
                    ) : (
                        <BibleContentArea
                            selectedBookId={selectedBookId}
                            selectedBookName={selectedBookName}
                            selectedChapter={selectedChapter}
                            chapters={chapters}
                            verses={verses}
                            selectedVerseIdx={selectedVerseIdx}
                            onSelectChapter={selectChapter}
                            onSelectVerse={alegeVersetul}
                            onBackToChapters={() => { setSelectedChapter(null); setVerses([]); }}
                        />
                    )}
                </div>

                {/* Resize handle: content | preview */}
                <div className="resize-handle" onMouseDown={() => onResizeMouseDown('preview')} />

                {/* Preview */}
                <div className="preview">
                    <PreviewPanel
                        tab={tab}
                        previewType={previewType}
                        previewSections={previewSections}
                        previewTitle={previewTitle}
                        previewNumber={previewNumber}
                        projecting={projecting}
                        previewLive={previewLive}
                        projSlideIndex={projSlideIndex}
                        onStartProjection={startProjection}
                        onGoLive={goLivePreview}
                        onStopProjection={stopProjection}
                        onClearPreview={clearPreview}
                        onNavigateSlide={navigateSlide}
                        onSelectSlide={(i) => setProjSlideIndex(i)}
                        videoUrl={videoUrl}
                        videoStatus={videoStatus}
                        videoName={videoName}
                        floatingActive={(tab === 'timer' || tab === 'mesaj') && !!videoUrl && !floatingMonitorHidden}
                        accompaniment={accControl}
                    />
                </div>
            </div>

            {/* Monitor de retur plutitor: pe Ceas/Realtime coloana de previzualizare
                e ascunsă, dar operatorul are nevoie să vadă/controleze video-ul live
                cât pregătește numărătoarea sau anunțul */}
            {videoUrl && (tab === 'timer' || tab === 'mesaj') && !floatingMonitorHidden && (
                <VideoReturnMonitor
                    key={videoUrl}
                    floating
                    videoUrl={videoUrl}
                    videoStatus={videoStatus}
                    videoName={videoName}
                    onClose={() => setFloatingMonitorHidden(true)}
                />
            )}

            {/* ── Acompaniament: sunetul iese din fereastra principală, spre mixer ── */}
            <audio
                ref={accRef}
                preload="none"
                onTimeUpdate={e => {
                    const el = e.currentTarget;
                    if (el.duration && Number.isFinite(el.duration)) {
                        setAccRemaining(Math.max(0, el.duration - el.currentTime));
                    }
                }}
                onEnded={() => {
                    setAccPlaying(false);
                    setAccRemaining(0);
                    // S-a terminat de cântat: nu are rost să rămână ultima strofă
                    // pe ecran. Oprim proiecția, dar numai dacă tot noi o conduceam —
                    // dacă operatorul a luat comanda pe parcurs, ecranul e al lui.
                    // Scurta întârziere lasă ultimul acord să se stingă.
                    if (accSync && !accAutoOprit.current && projecting && previewLive) {
                        // La 14 imnuri înregistrarea are mai puține strofe decât cartea
                        // (vezi „audio_mai_scurt" din detecție). Acolo sfârșitul muzicii
                        // NU înseamnă sfârșitul imnului: adunarea mai are de cântat, și
                        // ar rămâne fără text pe ecran. Predăm comanda, nu stingem.
                        // Preludiul nu e un slide al textului: nu se numără.
                        const acoperaTot =
                            (accMarks.current ?? []).filter(m => m[0] >= 0).length >= previewSections.length;
                        if (!acoperaTot) {
                            accAutoOprit.current = true;
                            setAccPreluat(true);
                            return;
                        }
                        if (accFinalRef.current !== null) window.clearTimeout(accFinalRef.current);
                        accFinalRef.current = window.setTimeout(() => {
                            accFinalRef.current = null;
                            void stopProjection();
                        }, 1500);
                    }
                }}
                style={{ display: 'none' }}
            />

            {/* ── Controller (bottom bar when projecting) ── */}
            {projecting && previewLive && previewSections.length > 0 && (
                <ProjectorController
                    sections={previewSections.map(s => ({ text: s.text, type: s.type, label: s.label }))}
                    hymnTitle={previewTitle}
                    hymnNumber={previewNumber}
                    contentType={previewType === 'bible' ? 'bible' : 'hymn'}
                    onClose={stopProjection}
                    onNavigate={navigateSlide}
                    videoActive={!!videoStatus}
                    accompaniment={accControl}
                    marime={marimeProiectie}
                    currentIndex={projSlideIndex}
                />
            )}

            {showKeyBar && (
                <KeyBar tab={tab} projecting={projecting} liveKind={liveKind}
                    preparedWaiting={projecting && !previewLive && previewSections.length > 0}
                    videoLoaded={!!videoUrl} onHelp={() => setModalOpen('help')} />
            )}

            {/* ── Context Menu ── */}
            {contextMenu && (
                <ContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    hymn={contextMenu.hymn}
                    categories={categories}
                    onClose={() => setContextMenu(null)}
                    onEdit={() => { setContextMenu(null); openEditHymn(contextMenu.hymn.id); }}
                    onDelete={() => { setContextMenu(null); deleteHymnAction(contextMenu.hymn.id); }}
                    onChangeCategory={async (catId) => {
                        setContextMenu(null);
                        requirePassword(async () => {
                            await window.electron.hymn.setCategory(contextMenu.hymn.id, catId);
                            loadHymns();
                            loadCategories();
                        }, t('Schimbare categorie'));
                    }}
                />
            )}

            {/* ── Settings Modal ── */}
            {(modalOpen === 'settings' || modalOpen === 'help') && (
                <SettingsModal
                    initialTab={modalOpen === 'help' ? 'ajutor' : 'ecran'}
                    onClose={() => {
                        setModalOpen(null);
                        reincarcaCasetaRef.current?.();
                        window.electron.settings.get().then(s => setShowKeyBar(s.showKeyBar !== false));
                    }}
                    onCategoriesChanged={loadCategories}
                    onHymnsChanged={loadHymns}
                    onChangePassword={() => { setModalOpen(null); setSetPwOpen('change'); }}
                    onForgotPassword={() => { setModalOpen(null); setForgotPwOpen(true); }}
                    onShowHistory={() => {
                        setModalOpen(null);
                        setWhatsNew({ from: null, to: import.meta.env.VITE_APP_VERSION ?? '', all: true });
                    }}
                />
            )}

            {feedbackKind && (
                <FeedbackModal
                    initialKind={feedbackKind}
                    onClose={() => setFeedbackKind(null)}
                    onSent={msg => showToast(msg)}
                />
            )}

            {/* După ecranele de la prima pornire (parolă, biserică), nu peste ele */}
            {whatsNew && !needsPasswordSetup && !needsChurchInfo && (
                <WhatsNewModal
                    from={whatsNew.from}
                    to={whatsNew.to}
                    all={whatsNew.all}
                    onClose={() => {
                        if (!whatsNew.all) window.electron.settings.set({ lastRunVersion: whatsNew.to });
                        setWhatsNew(null);
                        // după „Ce e nou" de la pornire se poate scrie direct numărul imnului
                        if (tab === 'imnuri' || tab === 'biblia') requestAnimationFrame(() => refSearchRef.current?.focus());
                    }}
                />
            )}

            {/* ── Hymn Editor Modal ── */}
            {hymnEditor && (
                <HymnEditorModal
                    editor={hymnEditor}
                    onClose={() => setHymnEditor(null)}
                    onSave={async () => {
                        const editat = hymnEditor.hymnId;
                        setHymnEditor(null);
                        await loadHymns();
                        await loadCategories();
                        // Previzualizarea ține textul de dinainte de corectură; fără asta,
                        // Enter proiecta varianta veche. Ce e deja pe ecran nu se atinge.
                        if (editat && editat === selectedHymnId && !(projecting && previewLive)) {
                            await previewHymn(editat);
                        }
                    }}
                />
            )}

            {/* ── Administrare sincronizare (Ctrl+Alt+Shift+M) ── */}
            {adminOpen && <AdminSyncPanel onClose={() => setAdminOpen(false)} />}

            {/* ── Password Verification Modal ── */}
            {passwordModal && (
                <PasswordModal
                    title={passwordModal.title}
                    onSuccess={() => {
                        passwordModal.action();
                        setPasswordModal(null);
                    }}
                    onCancel={() => setPasswordModal(null)}
                    onForgot={() => { setPasswordModal(null); setForgotPwOpen(true); }}
                />
            )}

            {confirmReq && (
                <ConfirmModal
                    message={confirmReq.message}
                    onAnswer={ok => { confirmReq.resolve(ok); setConfirmReq(null); }}
                />
            )}

            {/* ── First Launch Password Setup ── */}
            {needsPasswordSetup && (
                <PasswordSetupModal
                    onSave={async (pw, church, city, folder) => {
                        setAdminPasswordHash(await window.electron.adminPassword.set(pw));
                        const patch: Partial<AppSettings> = { churchName: church, churchCity: city };
                        if (folder) patch.downloadFolder = folder;
                        await window.electron.settings.set(patch);
                        setNeedsPasswordSetup(false);
                        // înregistrarea instalării — fire-and-forget; offline
                        // reîncearcă singură la următoarea pornire
                        window.electron.registry.submit().catch(() => { });
                    }}
                />
            )}

            {/* ── Instalări existente: completarea bisericii la prima pornire după upgrade ── */}
            {needsChurchInfo && !needsPasswordSetup && (
                <ChurchInfoModal
                    onSave={async (church, city) => {
                        await window.electron.settings.set({ churchName: church, churchCity: city });
                        setNeedsChurchInfo(false);
                        window.electron.registry.submit().catch(() => { });
                    }}
                />
            )}

            {/* ── Parolă uitată: cerere de deblocare + cod dictat telefonic ── */}
            {forgotPwOpen && (
                <ForgotPasswordModal
                    onCancel={() => setForgotPwOpen(false)}
                    onUnlocked={() => {
                        // codul a fost acceptat — parola veche e ștearsă deja în main;
                        // se cere imediat una nouă (dialog fără anulare)
                        setForgotPwOpen(false);
                        setAdminPasswordHash(null);
                        setSetPwOpen('reset');
                    }}
                />
            )}

            {/* ── Parolă nouă (după deblocare) / schimbare parolă (din Setări) ── */}
            {setPwOpen && (
                <SetPasswordModal
                    oldHash={setPwOpen === 'change' ? (adminPasswordHash ?? null) : null}
                    onCancel={setPwOpen === 'change' ? () => setSetPwOpen(null) : undefined}
                    onForgot={() => { setSetPwOpen(null); setForgotPwOpen(true); }}
                    onSave={async (newPw) => {
                        setAdminPasswordHash(await window.electron.adminPassword.set(newPw));
                        setSetPwOpen(null);
                    }}
                />
            )}

            {/* ── Toast global (dreapta-jos) ── */}
            <ToastHost />
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Sidebar – Categories
// ═════════════════════════════════════════════════════════════════════════════

function SidebarCategories({
    categories, activeCategoryId, onSelect,
}: {
    categories: Category[];
    activeCategoryId?: number;
    onSelect: (id: number | undefined) => void;
}) {
    const t = useT();
    return (
        <>
            <div className="sidebar-title">{t('Categorii')}</div>
            <div className="sidebar-list">
                <button
                    className={`sidebar-item ${activeCategoryId === undefined ? 'active' : ''}`}
                    onClick={() => onSelect(undefined)}
                >
                    <span className="dot" />
                    <span>{t('Toate')}</span>
                </button>
                {categories.map(cat => (
                    <button
                        key={cat.id}
                        className={`sidebar-item ${activeCategoryId === cat.id ? 'active' : ''}`}
                        onClick={() => onSelect(cat.id)}
                    >
                        <span className="dot" />
                        <span className="sidebar-item-name">{cat.name}</span>
                        {cat.hymn_count != null && cat.hymn_count > 0 && (
                            <span className="count">{cat.hymn_count}</span>
                        )}
                    </button>
                ))}
            </div>
        </>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Sidebar – Bible Books
// ═════════════════════════════════════════════════════════════════════════════

function SidebarBibleBooks({
    books, selectedBookId, onSelect, onDeselectBook,
}: {
    books: BibleBook[];
    selectedBookId: number | null;
    onSelect: (book: BibleBook) => void;
    onDeselectBook: () => void;
}) {
    const t = useT();
    const vt = books.filter(b => b.testament === 'VT');
    const nt = books.filter(b => b.testament === 'NT');

    return (
        <>
            <div className="sidebar-title">{t('Cărți')}</div>
            <div className="sidebar-list">
                <button
                    className={`sidebar-item ${selectedBookId === null ? 'active' : ''}`}
                    onClick={onDeselectBook}
                >
                    <Search className="icon-xs opacity-50" />
                    <span className="sidebar-item-name">{t('Toată Biblia')}</span>
                </button>
                {vt.length > 0 && (
                    <>
                        <div className="sidebar-group-label">{t('Vechiul Testament')}</div>
                        {vt.map(book => (
                            <button
                                key={book.id}
                                className={`sidebar-item ${selectedBookId === book.id ? 'active' : ''}`}
                                onClick={() => onSelect(book)}
                            >
                                <span className="sidebar-item-name">{book.name}</span>
                                <span className="count">{book.chapter_count}</span>
                            </button>
                        ))}
                    </>
                )}
                {nt.length > 0 && (
                    <>
                        <div className="sidebar-group-label">{t('Noul Testament')}</div>
                        {nt.map(book => (
                            <button
                                key={book.id}
                                className={`sidebar-item ${selectedBookId === book.id ? 'active' : ''}`}
                                onClick={() => onSelect(book)}
                            >
                                <span className="sidebar-item-name">{book.name}</span>
                                <span className="count">{book.chapter_count}</span>
                            </button>
                        ))}
                    </>
                )}
            </div>
        </>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Sidebar – Video Filter
// ═════════════════════════════════════════════════════════════════════════════

type VideoFilter = 'all' | 'youtube' | 'local';

function SidebarVideoFilter({
    filter, onFilter, youtubePlaylist,
}: {
    filter: VideoFilter;
    onFilter: (f: VideoFilter) => void;
    youtubePlaylist: YouTubeEntry[];
}) {
    const t = useT();
    const localCount = youtubePlaylist.filter(e => !!e.localUrl).length;
    const ytCount = youtubePlaylist.filter(e => !e.localUrl).length;

    return (
        <>
            <div className="sidebar-title">{t('Categorii Video')}</div>
            <div className="sidebar-list">
                <button
                    className={`sidebar-item ${filter === 'all' ? 'active' : ''}`}
                    onClick={() => onFilter('all')}
                >
                    <span className="dot" />
                    <span className="sidebar-item-name">{t('Toate')}</span>
                    {youtubePlaylist.length > 0 && <span className="count">{youtubePlaylist.length}</span>}
                </button>
                <button
                    className={`sidebar-item ${filter === 'youtube' ? 'active' : ''}`}
                    onClick={() => onFilter('youtube')}
                >
                    <span className="dot" />
                    <span className="sidebar-item-name">YouTube</span>
                    {ytCount > 0 && <span className="count">{ytCount}</span>}
                </button>
                <button
                    className={`sidebar-item ${filter === 'local' ? 'active' : ''}`}
                    onClick={() => onFilter('local')}
                >
                    <span className="dot" />
                    <span className="sidebar-item-name">{t('Locale')}</span>
                    {localCount > 0 && <span className="count">{localCount}</span>}
                </button>
            </div>
        </>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Acompaniamentul în lista de imnuri: o iconiță pentru fiecare stare
// ═════════════════════════════════════════════════════════════════════════════

type AccStates = {
    available: Set<number>; present: Set<number>; synced: Set<number>;
    /** Imnurile la care înregistrarea nu se potrivește cu textul. */
    warn: Map<number, SyncWarning>;
};
const ACC_STATES_GOALE: AccStates = {
    available: new Set(), present: new Set(), synced: new Set(), warn: new Map(),
};
type StareAcc = 'lipsa' | 'disponibil' | 'descarcat' | 'sincronizat';

/** Problema înregistrării unui imn din listă, dacă are una și e sincronizat. */
function problemaAcompaniament(hymn: Hymn, s: AccStates, accCategoryId?: number): SyncWarning | null {
    if (accCategoryId === undefined || hymn.category_id !== accCategoryId) return null;
    const n = parseInt(String(hymn.number).replace(/\D/g, ''), 10);
    return s.synced.has(n) ? s.warn.get(n) ?? null : null;
}

/** Acompaniamentul există doar pentru „Imnuri Creștine"; restul colecțiilor nu au. */
function stareAcompaniament(hymn: Hymn, s: AccStates, accCategoryId?: number): StareAcc {
    if (accCategoryId === undefined || hymn.category_id !== accCategoryId) return 'lipsa';
    const n = parseInt(String(hymn.number).replace(/\D/g, ''), 10);
    if (!s.available.has(n)) return 'lipsa';
    if (!s.present.has(n)) return 'disponibil';
    return s.synced.has(n) ? 'sincronizat' : 'descarcat';
}

// Fără acompaniament nu se desenează nimic: un semn de „lipsă" la mărimea asta nu se vede,
// iar golul spune același lucru fără să încarce fiecare rând din colecțiile fără muzică.
//
// Un imn sincronizat la care pianul nu se potrivește cu textul primește semnul de
// atenție în locul iconiței obișnuite: operatorul trebuie să afle din listă, înainte
// să-l aleagă, că de la o strofă încolo e treaba lui.
function AccIcon({ stare, problema }: { stare: StareAcc; problema?: SyncWarning | null }) {
    const t = useT();
    if (stare === 'lipsa') return <span className="hymn-acc" />;
    const fel = {
        disponibil: { Icon: CloudDownload, titlu: t('Are acompaniament, nedescărcat încă') },
        descarcat: { Icon: Music, titlu: t('Acompaniament descărcat') },
        sincronizat: { Icon: ListMusic, titlu: t('Acompaniament descărcat, sincronizat cu versurile') },
    }[stare];
    if (problema) {
        return (
            <span className="hymn-acc atentie" title={`${accWarnText(problema)}\n${fel.titlu}`}>
                <TriangleAlert />
            </span>
        );
    }
    return <span className="hymn-acc" title={fel.titlu}><fel.Icon /></span>;
}

// ═════════════════════════════════════════════════════════════════════════════
// HymnList
// ═════════════════════════════════════════════════════════════════════════════

function HymnList({
    hymns, categories, activeCategoryId, selectedHymnId, onSelect, onContextMenu, listRef,
    accStates, accCategoryId, deAles,
}: {
    hymns: Hymn[];
    categories: Category[];
    activeCategoryId?: number;
    selectedHymnId: number | null;
    onSelect: (id: number) => void;
    onContextMenu: (e: React.MouseEvent, hymn: Hymn) => void;
    listRef: React.RefObject<HTMLDivElement | null>;
    /** Starea acompaniamentului, pe numere de imn din „Imnuri Creștine". */
    accStates: AccStates;
    /** Colecția care are acompaniament; celelalte nu au. */
    accCategoryId?: number;
    /** Imnurile cu o alegere de făcut în casetă (`cheieImn`). */
    deAles: Set<string>;
}) {
    const t = useT();
    const catName = activeCategoryId
        ? categories.find(c => c.id === activeCategoryId)?.name ?? t('Toate')
        : t('Toate');

    // ── Doar rândurile vizibile (decizia ownerului, 2026-11-07) ──
    // Lista întreagă însemna ~14.000 de elemente pe pagină, ținute degeaba în
    // memorie. Rândurile au aceeași înălțime (un rând de text), deci se desenează
    // doar cele din fereastră, plus o rezervă, iar restul e spațiu gol de aceeași
    // înălțime: bara de derulare arată și se poartă ca înainte.
    const scrollRef = useRef<HTMLDivElement>(null);
    const [vedere, setVedere] = useState({ sus: 0, inaltime: 800 });
    const [rand, setRand] = useState(38);          // înălțimea unui rând + spațiul dintre rânduri
    const [deasupra, setDeasupra] = useState(0);   // cât ocupă, în container, ce stă deasupra listei
    const REZERVA = 12;

    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;
        const masoara = () => {
            setVedere({ sus: el.scrollTop, inaltime: el.clientHeight });
            const lista = listRef.current;
            if (lista) setDeasupra(lista.offsetTop - el.offsetTop);
            const r = lista?.querySelectorAll<HTMLElement>('.hymn-item');
            if (r && r.length >= 2) {
                const d = r[1].offsetTop - r[0].offsetTop;
                if (d > 0) setRand(d);
            }
        };
        masoara();
        const ro = new ResizeObserver(masoara);
        ro.observe(el);
        return () => ro.disconnect();
    }, [listRef, hymns.length, catName]);

    const primul = Math.max(0, Math.floor((vedere.sus - deasupra) / rand) - REZERVA);
    const ultimul = Math.min(hymns.length, Math.ceil((vedere.sus - deasupra + vedere.inaltime) / rand) + REZERVA);

    // Imnul ales (din tastatură sau din căutare) trebuie să se vadă, chiar dacă
    // rândul lui nu e desenat încă: derulăm după poziția calculată, nu după element.
    useEffect(() => {
        const el = scrollRef.current;
        if (!el || selectedHymnId == null) return;
        const idx = hymns.findIndex(h => h.id === selectedHymnId);
        if (idx < 0) return;
        const sus = deasupra + idx * rand;
        if (sus < el.scrollTop) el.scrollTop = sus;
        else if (sus + rand > el.scrollTop + el.clientHeight) el.scrollTop = sus + rand - el.clientHeight;
    }, [selectedHymnId, hymns, rand, deasupra]);

    return (
        <div className="content-inner" ref={scrollRef}
            onScroll={e => setVedere({ sus: e.currentTarget.scrollTop, inaltime: e.currentTarget.clientHeight })}>
            <div className="content-status">
                {t(hymns.length === 1 ? '{n} imn în' : '{n} imnuri în', { n: hymns.length })} <strong>{catName}</strong>
            </div>
            {catName === 'Imnurile mele' && (
                <div className="mine-notice">
                    {t('Aici stau imnurile adăugate de tine. Nimic din colecțiile oficiale nu le atinge vreodată. Ce scrii aici ajunge și la autorii AdventShow, care pot alege să adauge imnul în colecția oficială „Imnuri Speciale" — vei fi anunțat dacă se întâmplă.')}
                </div>
            )}
            {hymns.length === 0 ? (
                <div className="empty-state">
                    <Search className="icon-lg opacity-40" />
                    <p>{t('Niciun imn găsit')}</p>
                </div>
            ) : (
                <div className="hymn-list" ref={listRef}
                    style={{ paddingTop: primul * rand, paddingBottom: Math.max(0, hymns.length - ultimul) * rand }}>
                    {hymns.slice(primul, ultimul).map(hymn => {
                        const snippetLine = getSnippetFirstLine(hymn.snippet);
                        // În „Toate" arătăm din ce colecție face parte fiecare imn —
                        // același titlu poate exista în mai multe colecții.
                        const collectionName = activeCategoryId === undefined && hymn.category_id != null
                            ? categories.find(c => c.id === hymn.category_id)?.name
                            : undefined;
                        return (
                            <div
                                key={hymn.id}
                                data-hymn-id={hymn.id}
                                className={`hymn-item ${selectedHymnId === hymn.id ? 'selected' : ''}`}
                                onClick={() => onSelect(hymn.id)}
                                onContextMenu={e => onContextMenu(e, hymn)}
                            >
                                <span className="hymn-num">{hymn.number}</span>
                                <AccIcon stare={stareAcompaniament(hymn, accStates, accCategoryId)}
                                    problema={problemaAcompaniament(hymn, accStates, accCategoryId)} />
                                <div className="hymn-info">
                                    <span className="hymn-title">
                                        {hymn.title}
                                        {hymn.needs_review === 1 && (
                                            <span className="needs-review-dot"
                                                title={t('Adus dintr-un PowerPoint — încă necitit')} />
                                        )}
                                        {deAles.size > 0 && deAles.has(cheieImn(
                                            categories.find(c => c.id === hymn.category_id)?.name ?? '', hymn.number)) && (
                                            <span className="needs-review-dot de-ales"
                                                title={t('Ai de ales între varianta ta și cea oficială: vezi caseta din stânga.')} />
                                        )}
                                    </span>
                                    {collectionName && <span className="hymn-collection">{collectionName}</span>}
                                    {snippetLine && <span className="hymn-snippet">— {snippetLine}</span>}
                                </div>
                                <button
                                    className="hymn-menu-btn"
                                    title={t('Opțiuni imn')}
                                    aria-label={t('Opțiuni imn')}
                                    onClick={e => { e.stopPropagation(); onContextMenu(e, hymn); }}
                                >
                                    <MoreHorizontal className="icon-xs" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Bible Content Area
// ═════════════════════════════════════════════════════════════════════════════

function BibleContentArea({
    selectedBookId, selectedBookName, selectedChapter, chapters, verses,
    selectedVerseIdx, onSelectChapter, onSelectVerse, onBackToChapters,
}: {
    selectedBookId: number | null;
    selectedBookName: string;
    selectedChapter: number | null;
    chapters: number[];
    verses: BibleVerse[];
    selectedVerseIdx: number;
    onSelectChapter: (ch: number) => void;
    onSelectVerse: (idx: number) => void;
    onBackToChapters: () => void;
}) {
    const t = useT();
    if (!selectedBookId) {
        return (
            <div className="content-inner">
                <div className="empty-state">
                    <Book className="icon-lg opacity-40" />
                    <p>{t('Selectați o carte din bara laterală')}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="content-inner bible-split-view">
            <div className="bible-breadcrumb">
                <button className="crumb-btn" onClick={onBackToChapters}>{selectedBookName}</button>
                {selectedChapter && (
                    <>
                        <span className="sep">›</span>
                        <span>{t('Capitolul {ch}', { ch: selectedChapter })}</span>
                    </>
                )}
            </div>

            {/* Chapters section — always visible */}
            <div className={`bible-chapters-section ${selectedChapter ? 'compact' : ''}`}>
                <div className="content-status">{t('{n} capitole', { n: chapters.length })}</div>
                <div className="chapter-grid">
                    {chapters.map(ch => (
                        <button
                            key={ch}
                            className={`chapter-btn ${selectedChapter === ch ? 'active' : ''}`}
                            onClick={() => onSelectChapter(ch)}
                        >
                            {ch}
                        </button>
                    ))}
                </div>
            </div>

            {/* Verses section — visible when a chapter is selected */}
            {selectedChapter && (
                <div className="bible-verses-section">
                    <div className="content-status">{t('{n} versete', { n: verses.length })}</div>
                    <div className="verse-list">
                        {verses.map((v, i) => (
                            <div
                                key={i}
                                className={`verse-item ${selectedVerseIdx === i ? 'selected' : ''}`}
                                onClick={() => onSelectVerse(i)}
                            >
                                <span className="verse-num">{v.verse}</span>
                                <span className="verse-text">{v.text}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Bible Search Results
// ═════════════════════════════════════════════════════════════════════════════

/** Câte rezultate arată lista; baza trimite unul în plus ca să știm că mai sunt. */
const BIBLE_RESULTS_SHOWN = 100;

function BibleSearchResultsList({
    results, selectedIdx, onSelect, searchScope, openScope, onScopeOpen, onScopeAll,
}: {
    results: BibleVerse[];
    selectedIdx: number;
    onSelect: (idx: number) => void;
    /** Unde s-a căutat, dacă nu în toată Biblia. */
    searchScope?: string;
    /** Capitolul sau cartea deschisă în stânga, dacă există — ca să poți căuta doar acolo. */
    openScope?: string;
    onScopeOpen: () => void;
    onScopeAll: () => void;
}) {
    const t = useT();
    const more = results.length > BIBLE_RESULTS_SHOWN;
    const shown = more ? results.slice(0, BIBLE_RESULTS_SHOWN) : results;
    return (
        <div className="content-inner">
            <div className="content-status">
                {more ? t('primele {n} rezultate', { n: BIBLE_RESULTS_SHOWN }) : t('{n} rezultate', { n: results.length })}
                <span className="search-scope-badge">
                    {searchScope ? t('în {scope}', { scope: searchScope }) : t('în toată Biblia')}
                </span>
                {searchScope ? (
                    <button className="search-scope-toggle" onClick={onScopeAll}>{t('caută în toată Biblia')}</button>
                ) : openScope ? (
                    <button className="search-scope-toggle" onClick={onScopeOpen}>{t('doar în {scope}', { scope: openScope })}</button>
                ) : null}
            </div>
            {more && (
                <p className="search-more-hint">{t('Mai sunt și altele — adaugă un cuvânt ca să restrângi căutarea.')}</p>
            )}
            {results.length === 0 ? (
                <div className="empty-state"><p>{t('Niciun rezultat')}</p></div>
            ) : (
                <div className="verse-list">
                    {shown.map((v, i) => (
                        <div
                            key={i}
                            className={`verse-item ${selectedIdx === i ? 'selected' : ''}`}
                            onClick={() => onSelect(i)}
                        >
                            <span className="verse-ref">
                                {v.book_name ? `${v.book_name} ${v.chapter}:${v.verse}` : String(v.verse)}
                            </span>
                            <span className="verse-text">{v.text}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Video Controller
// ═════════════════════════════════════════════════════════════════════════════

function formatTime(seconds: number): string {
    if (!seconds || !isFinite(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
}

function VideoController({
    videoName, videoStatus, videoVolume, videoMuted, videoError, videoLoading, videoConverting,
    youtubePlaylist, youtubeProgress, videoFilter,
    onPickFile, onDismissError, onPlay, onPause, onStop,
    onSeek, onVolume, onToggleMute,
    onYoutubeAdd, onYoutubeRemove, onYoutubeDelete, onYoutubePlay, onYoutubeRetry, onYoutubeUpdateTitle,
}: {
    videoName: string;
    videoStatus: { currentTime: number; duration: number; paused: boolean } | null;
    videoVolume: number;
    videoMuted: boolean;
    videoError: string | null;
    videoLoading: boolean;
    videoConverting: boolean;
    youtubePlaylist: YouTubeEntry[];
    youtubeProgress: Record<string, number>;
    videoFilter: VideoFilter;
    onPickFile: () => void;
    onDismissError: () => void;
    onPlay: () => void;
    onPause: () => void;
    onStop: () => void;
    onSeek: (time: number) => void;
    onVolume: (vol: number) => void;
    onToggleMute: () => void;
    onYoutubeAdd: (url: string, audioOnly: boolean) => Promise<string | null>;
    onYoutubeRemove: (id: string) => void;
    onYoutubeDelete: (id: string) => void;
    onYoutubePlay: (id: string) => void;
    onYoutubeRetry: (id: string) => void;
    onYoutubeUpdateTitle: (id: string, title: string) => void;
}) {
    const t = useT();
    const isPlaying = !!videoStatus;
    const isPaused = videoStatus?.paused ?? true;
    const currentTime = videoStatus?.currentTime ?? 0;
    const duration = videoStatus?.duration ?? 0;

    // Scrubbing local: cât tragi, afișăm timpul-țintă (nu currentTime de la 500ms);
    // seek-ul se trimite abia la eliberare (onPointerUp), ca statusul să nu zbată cursorul.
    const [scrub, setScrub] = useState<number | null>(null);
    const scrubCommittedRef = useRef(false);
    const isScrubbing = scrub !== null;
    const displayTime = isScrubbing ? (scrub as number) : currentTime;
    // După eliberare ține ținta până când statusul real o ajunge (evită saltul înapoi de ~500ms).
    useEffect(() => {
        if (scrubCommittedRef.current && scrub !== null && Math.abs(currentTime - scrub) < 0.75) {
            scrubCommittedRef.current = false;
            setScrub(null);
        }
    }, [currentTime, scrub]);

    // YouTube URL input
    const [ytUrl, setYtUrl] = useState('');
    const [ytAudioOnly, setYtAudioOnly] = useState(false);
    const [ytError, setYtError] = useState('');
    const [ytAdding, setYtAdding] = useState(false);

    // yt-dlp install/update state
    const [ytdlpInstalled, setYtdlpInstalled] = useState<boolean | null>(null);
    const [ytdlpBusy, setYtdlpBusy] = useState(false);

    // Playlist editing state
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState<string | null>(null);
    const [editTitleValue, setEditTitleValue] = useState('');

    const startEditingTitle = (entry: YouTubeEntry) => {
        setEditingTitle(entry.id);
        setEditTitleValue(entry.title);
    };
    // O etichetă goală ar lăsa clipul fără nume în listă: rămâne cea veche.
    const saveEditedTitle = (id: string) => {
        const title = editTitleValue.trim();
        if (title) onYoutubeUpdateTitle(id, title);
        setEditingTitle(null);
    };

    // File paths for reveal in folder
    const [filePaths, setFilePaths] = useState<Record<string, string>>({});

    // Load file paths for entries
    useEffect(() => {
        const loadPaths = async () => {
            const paths: Record<string, string> = {};
            for (const entry of youtubePlaylist) {
                if (entry.status === 'ready') {
                    const fp = await window.electron.playlist.getFilePath(entry.id);
                    if (fp) paths[entry.id] = fp;
                }
            }
            setFilePaths(paths);
        };
        loadPaths();
    }, [youtubePlaylist]);

    // Filter playlist
    const filteredPlaylist = useMemo(() => {
        if (videoFilter === 'all') return youtubePlaylist;
        return youtubePlaylist.filter(e => {
            const isLocal = !!e.localUrl;
            return videoFilter === 'local' ? isLocal : !isLocal;
        });
    }, [youtubePlaylist, videoFilter]);

    useEffect(() => {
        (async () => {
            const inst = await window.electron.ytdlp.isInstalled();
            setYtdlpInstalled(inst);
        })();
    }, []);

    const installYtDlp = async () => {
        setYtdlpBusy(true);
        setYtError('');
        try {
            const r = await window.electron.ytdlp.install();
            if (r.success) {
                setYtdlpInstalled(true);
            } else {
                setYtError(t('Instalare eșuată: {err}', { err: r.error ?? '' }));
            }
        } catch (err) {
            setYtError((err as Error)?.message ?? t('Eroare necunoscută'));
        }
        setYtdlpBusy(false);
    };

    const updateYtDlp = async () => {
        setYtdlpBusy(true);
        setYtError('');
        try {
            const r = await window.electron.ytdlp.update();
            if (r.success) {
                // updated successfully
            } else {
                setYtError(t('Actualizare eșuată: {err}', { err: r.error ?? '' }));
            }
        } catch (err) {
            setYtError((err as Error)?.message ?? t('Eroare necunoscută'));
        }
        setYtdlpBusy(false);
    };

    const addYouTube = async () => {
        if (!ytUrl.trim()) return;
        setYtAdding(true);
        setYtError('');
        const error = await onYoutubeAdd(ytUrl.trim(), ytAudioOnly);
        if (error) {
            setYtError(error);
        } else {
            setYtUrl('');
        }
        setYtAdding(false);
    };

    // ── Playing state: show player controls ──
    if (isPlaying && !videoConverting) {
        return (
            <div className="content-inner video-controller">
                <div className="video-player-controls">
                    <div className="video-player-name">
                        <Film className="icon-sm opacity-50" />
                        <span>{videoName}</span>
                        <span className={`video-state-pill ${isPaused ? 'paused' : 'playing'}`}>
                            {isPaused ? `❚❚ ${t('PAUZĂ')}` : `▶ ${t('REDARE')}`}
                        </span>
                    </div>
                    <div className="video-seekbar-container">
                        <span className="video-time">{formatTime(displayTime)}</span>
                        <div className="video-seekbar-wrap">
                            <input
                                type="range"
                                className="video-seekbar"
                                min={0}
                                max={duration || 1}
                                step={0.1}
                                value={displayTime}
                                onPointerDown={(e) => setScrub(Number((e.currentTarget as HTMLInputElement).value))}
                                onChange={(e) => setScrub(Number(e.target.value))}
                                onPointerUp={() => { if (scrub !== null) { onSeek(scrub); scrubCommittedRef.current = true; } }}
                                onKeyUp={() => { if (scrub !== null) { onSeek(scrub); scrubCommittedRef.current = true; } }}
                                onBlur={() => { if (scrub !== null) { onSeek(scrub); scrubCommittedRef.current = true; } }}
                            />
                            {isScrubbing && duration > 0 && (
                                <div
                                    className="video-seek-tooltip"
                                    style={{ left: `${Math.min(100, Math.max(0, ((scrub as number) / (duration || 1)) * 100))}%` }}
                                >
                                    {formatTime(scrub as number)}
                                </div>
                            )}
                        </div>
                        <span className="video-time">{formatTime(duration)}</span>
                    </div>
                    <div className="video-buttons">
                        <button
                            className="video-btn video-btn-main video-btn-labeled"
                            onClick={isPaused ? onPlay : onPause}
                        >
                            {isPaused ? <Play className="icon-sm" /> : <Pause className="icon-sm" />}
                            <span>{isPaused ? t('Redă') : t('Pauză')}</span>
                        </button>
                        <button className="video-btn video-btn-labeled" onClick={onStop}>
                            <Square className="icon-sm" />
                            <span>{t('Oprește')}</span>
                        </button>
                        <div className="video-volume-group">
                            <button
                                className={`video-btn video-mute-btn ${videoMuted ? 'muted' : ''}`}
                                onClick={onToggleMute}
                                title={videoMuted ? t('Repornește sunetul') : t('Fără sunet')}
                            >
                                {videoMuted ? <VolumeX className="icon-sm" /> : <Volume2 className="icon-sm" />}
                            </button>
                            <input
                                type="range"
                                className="video-volume-slider"
                                min={0}
                                max={1}
                                step={0.05}
                                value={videoMuted ? 0 : videoVolume}
                                onChange={(e) => onVolume(Number(e.target.value))}
                            />
                            <span className="video-volume-pct">{Math.round((videoMuted ? 0 : videoVolume) * 100)}%</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ── Converting state ──
    if (videoConverting) {
        return (
            <div className="content-inner video-controller">
                <div className="video-dropzone">
                    <div className="video-converting-spinner" />
                    <p className="video-dropzone-title">{t('Se pregătește videoclipul...')}</p>
                    <p className="video-dropzone-sub">{t('Se optimizează pentru redare fără probleme. Poate dura puțin.')}</p>
                </div>
            </div>
        );
    }

    // ── Idle / Prepared state ──
    return (
        <div className="content-inner video-controller">
            {videoError && (
                <div className="video-error-banner">
                    <AlertCircle className="icon-sm" />
                    <span className="video-error-text">{videoError}</span>
                    <button className="video-error-action" onClick={onPickFile}>
                        <FolderOpen className="icon-xs" /> {t('Alege din nou fișierul…')}
                    </button>
                    <button className="video-error-dismiss" onClick={onDismissError} title={t('Închide')}>
                        <X className="icon-xs" />
                    </button>
                </div>
            )}

            {/* ── Add sources: two clear, separate zones ── */}
            <div className="video-section">
                <div className="video-section-header">
                    <Film className="icon-sm opacity-60" />
                    <span>{t('Adaugă video în playlist')}</span>
                </div>

                <div className="video-add-grid">
                    {/* Zone 1 — local file */}
                    <div className="video-add-card">
                        <div className="video-add-card-head">
                            <Upload className="icon-sm" /> {t('Fișier de pe calculator')}
                        </div>
                        <button className="video-add-btn video-add-btn-local" onClick={onPickFile} disabled={videoLoading}>
                            {videoLoading
                                ? <Loader className="icon-sm animate-spin" />
                                : <FolderOpen className="icon-sm" />}
                            <span>{videoLoading ? t('Se încarcă...') : t('Alege fișier video')}</span>
                        </button>
                        <p className="video-add-hint">{t('Orice format uzual — MP4, MKV, AVI, MOV, WMV… Cele neacceptate se convertesc automat.')}</p>
                    </div>

                    {/* Zone 2 — YouTube link */}
                    <div className="video-add-card">
                        <div className="video-add-card-head">
                            <Youtube className="icon-sm" /> {t('Link YouTube')}
                        </div>
                        {ytdlpInstalled === false ? (
                            <>
                                <button className="video-add-btn" onClick={installYtDlp} disabled={ytdlpBusy}>
                                    <Download className="icon-sm" />
                                    <span>{ytdlpBusy ? t('Se instalează...') : t('Instalează yt-dlp')}</span>
                                </button>
                                <p className="video-add-hint">{t('Necesar o singură dată pentru descărcările de pe YouTube.')}</p>
                            </>
                        ) : (
                            <>
                                <YtDlpAvertisment />
                                <input
                                    type="text"
                                    className="video-youtube-input"
                                    placeholder={t('Lipește un link YouTube...')}
                                    value={ytUrl}
                                    onChange={(e) => setYtUrl(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') addYouTube(); }}
                                />
                                <button className="video-add-btn" onClick={addYouTube} disabled={ytAdding || !ytUrl.trim()}>
                                    {ytAdding ? <Loader className="icon-sm animate-spin" /> : <Plus className="icon-sm" />}
                                    <span>{ytAdding ? t('Se adaugă...') : t('Adaugă în listă')}</span>
                                </button>
                                <label className="video-audio-only">
                                    <input type="checkbox" checked={ytAudioOnly} onChange={e => setYtAudioOnly(e.target.checked)} />
                                    <span>{t('Doar audio (fără imagine, se descarcă mult mai repede)')}</span>
                                </label>
                                <p className="video-add-hint">{t('Se descarcă local și rămâne disponibil și fără internet.')}</p>
                            </>
                        )}
                    </div>
                </div>

                {ytError && <p className="video-youtube-error">{ytError}</p>}
            </div>

            {/* ── Filtered Playlist ── */}
            {filteredPlaylist.length > 0 && (
                <div className="yt-playlist">
                    {filteredPlaylist.map(entry => {
                        const isLocal = !!entry.localUrl;
                        const fp = filePaths[entry.id];
                        const shortPath = fp ? (fp.length > 60 ? '…' + fp.slice(-58) : fp) : '';
                        return (
                            <div key={entry.id} className={`yt-playlist-item yt-status-${entry.status}`}>
                                <div className="yt-playlist-item-top">
                                    <div className="yt-thumb">
                                        {entry.audioOnly ? <Headphones className="icon-sm" /> : <Film className="icon-sm" />}
                                        {entry.thumbUrl && <img src={entry.thumbUrl} alt="" />}
                                        {!!entry.durationSec && <span className="yt-thumb-time">{formatTime(entry.durationSec)}</span>}
                                    </div>
                                    <span className={`yt-source-badge ${isLocal ? 'yt-badge-local' : 'yt-badge-yt'}`}>
                                        {isLocal ? t('Local') : 'YT'}
                                    </span>
                                    {editingTitle === entry.id ? (
                                        <input
                                            className="yt-playlist-title-input"
                                            value={editTitleValue}
                                            onChange={(e) => setEditTitleValue(e.target.value)}
                                            onBlur={() => saveEditedTitle(entry.id)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') saveEditedTitle(entry.id);
                                                if (e.key === 'Escape') setEditingTitle(null);
                                            }}
                                            autoFocus
                                        />
                                    ) : (
                                        <>
                                            <span
                                                className="yt-playlist-title"
                                                onDoubleClick={() => startEditingTitle(entry)}
                                                title={t('Dublu-click pentru a edita titlul')}
                                            >
                                                {entry.audioOnly && <Headphones className="icon-xs yt-audio-icon" aria-label={t('Doar audio')} />}
                                                {entry.title}
                                            </span>
                                            <button
                                                className="yt-title-edit"
                                                onClick={() => startEditingTitle(entry)}
                                                title={t('Schimbă eticheta')}
                                                aria-label={t('Schimbă eticheta')}
                                            >
                                                <Pencil className="icon-xs" />
                                            </button>
                                        </>
                                    )}
                                    <span className={`yt-status-badge yt-badge-${entry.status}`}>
                                        {entry.status === 'downloading' && <Loader className="icon-xs animate-spin" />}
                                        {entry.status === 'ready' && '✓'}
                                        {entry.status === 'error' && <AlertCircle className="icon-xs" />}
                                        <span>
                                            {entry.status === 'downloading'
                                                ? ((youtubeProgress[entry.id] ?? 0) >= 90
                                                    ? t('Se pregătește fișierul — {pct}%. Nu închide aplicația.', { pct: Math.round(youtubeProgress[entry.id] ?? 0) })
                                                    : `${Math.round(youtubeProgress[entry.id] ?? 0)}%`) :
                                                entry.status === 'ready' ? t('Gata') : t('Eroare')}
                                        </span>
                                    </span>
                                </div>

                                {/* File location — clickable to open folder */}
                                {fp && (
                                    <div
                                        className="yt-file-path"
                                        onClick={() => window.electron.playlist.revealInFolder(fp)}
                                        title={t('Deschide în {app}: {path}', { app: navigator.platform.includes('Mac') ? 'Finder' : 'Explorer', path: fp })}
                                    >
                                        <FolderOpen className="icon-xs" />
                                        <span>{shortPath}</span>
                                    </div>
                                )}

                                {/* Progress bar for downloading */}
                                {entry.status === 'downloading' && (
                                    <div className="yt-progress-bar">
                                        <div
                                            className="yt-progress-fill"
                                            style={{ width: `${youtubeProgress[entry.id] ?? 0}%` }}
                                        />
                                    </div>
                                )}

                                {/* Error message */}
                                {entry.status === 'error' && entry.error && (
                                    <p className="yt-error-msg">{entry.error}</p>
                                )}

                                {/* Action buttons */}
                                <div className="yt-playlist-actions">
                                    {entry.status === 'ready' && (
                                        <button
                                            className="video-btn video-btn-play yt-play-btn"
                                            onClick={() => onYoutubePlay(entry.id)}
                                            title={t('Redă')}
                                        >
                                            <Play className="icon-sm" /> {t('Redă')}
                                        </button>
                                    )}
                                    {entry.status === 'error' && !isLocal && (
                                        <button
                                            className="video-btn yt-retry-btn"
                                            onClick={() => onYoutubeRetry(entry.id)}
                                            title={t('Reîncearcă descărcarea')}
                                        >
                                            <RefreshCw className="icon-sm" /> {t('Reîncearcă')}
                                        </button>
                                    )}

                                    {/* Remove from playlist (always visible) */}
                                    <button
                                        className="video-btn yt-remove-btn"
                                        onClick={() => onYoutubeRemove(entry.id)}
                                        title={t('Elimină din playlist')}
                                    >
                                        <X className="icon-sm" />
                                    </button>

                                    {/* Delete from disk (only for ready non-local entries) */}
                                    {entry.status === 'ready' && !isLocal && (
                                        deleteConfirm === entry.id ? (
                                            <div className="yt-delete-confirm">
                                                <span className="text-fg/60 text-xs">{t('Ștergi fișierul de pe disc?')}</span>
                                                <button
                                                    className="video-btn yt-btn-small yt-btn-danger"
                                                    onClick={() => { onYoutubeDelete(entry.id); setDeleteConfirm(null); }}
                                                >
                                                    {t('Da, șterge')}
                                                </button>
                                                <button
                                                    className="video-btn yt-btn-small"
                                                    onClick={() => setDeleteConfirm(null)}
                                                >
                                                    {t('Anulează')}
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                className="video-btn yt-btn-small yt-btn-danger"
                                                onClick={() => setDeleteConfirm(entry.id)}
                                                title={t('Șterge fișierul de pe disc')}
                                            >
                                                <Trash2 className="icon-sm" />
                                            </button>
                                        )
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {filteredPlaylist.length === 0 && !videoLoading && (
                <div className="empty-state" style={{ padding: '2rem 0' }}>
                    <Film className="icon-lg opacity-20" />
                    <p className="text-fg/30 text-sm">
                        {youtubePlaylist.length === 0
                            ? t('Playlist-ul este gol. Adaugă un fișier local sau un link YouTube.')
                            : t('Niciun videoclip în această categorie.')}
                    </p>
                </div>
            )}

            {/* yt-dlp update */}
            {ytdlpInstalled && (
                <div className="video-youtube-footer">
                    <button
                        className="video-youtube-update-btn"
                        onClick={updateYtDlp}
                        disabled={ytdlpBusy}
                    >
                        <RefreshCw className={`icon-xs ${ytdlpBusy ? 'animate-spin' : ''}`} />
                        {ytdlpBusy ? t('Se actualizează...') : t('Actualizează yt-dlp')}
                    </button>
                    <p className="video-youtube-disclaimer">
                        {t('Dacă descărcarea eșuează, actualizează yt-dlp.')}
                    </p>
                </div>
            )}
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Monitor de retur video — imaginea LIVE din sală, în interfață, cu confirmarea
// sunetului. Folosit în panoul din dreapta ȘI ca fereastră plutitoare pe Ceas/
// Realtime. Cheie `key={videoUrl}` la montare → element + graf audio proaspete.
// ═════════════════════════════════════════════════════════════════════════════
function VideoReturnMonitor({ videoUrl, videoStatus, videoName, floating = false, enableAudio = true, onClose }: {
    videoUrl: string;
    videoStatus: { currentTime: number; duration: number; paused: boolean } | null;
    videoName: string;
    floating?: boolean;
    enableAudio?: boolean;
    onClose?: () => void;
}) {
    const t = useT();
    const vRef = useRef<HTMLVideoElement>(null);
    const [vu, setVu] = useState(0);
    const [listenLocal, setListenLocal] = useState(false);
    const audioRef = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null);

    // sursa
    useEffect(() => {
        const v = vRef.current; if (!v) return;
        v.src = videoUrl; v.load();
        return () => { v.pause(); v.src = ''; };
    }, [videoUrl]);

    // sincron cu statusul proiecției (același fișier, redat în paralel, mut)
    useEffect(() => {
        const v = vRef.current; if (!v || !videoStatus) return;
        if (videoStatus.paused && !v.paused) v.pause();
        else if (!videoStatus.paused && v.paused) v.play().catch(() => { });
        if (Math.abs(v.currentTime - videoStatus.currentTime) > 1) v.currentTime = videoStatus.currentTime;
    }, [videoStatus]);

    // VU-meter SIGUR: tapează elementul de previzualizare, NU proiecția (a cărei
    // rutare audio e sensibilă pe Windows). Graf: source → analyser (nivel) și
    // source → gain(0) → destinație → tăcere garantată (nu iese sunet în sală).
    // „Ascultă local" ridică gain-ul, doar pentru căști.
    useEffect(() => {
        if (!enableAudio) return;
        const v = vRef.current; if (!v) return;
        let raf = 0, cancelled = false;
        try {
            const Ctx = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
            const ctx: AudioContext = new Ctx();
            const src = ctx.createMediaElementSource(v);
            const analyser = ctx.createAnalyser(); analyser.fftSize = 256;
            const gain = ctx.createGain(); gain.gain.value = 0;
            src.connect(analyser); src.connect(gain); gain.connect(ctx.destination);
            v.muted = false; // de acum graful controlează ieșirea (gain 0 = mut)
            audioRef.current = { ctx, gain };
            ctx.resume().catch(() => { });
            const buf = new Uint8Array(analyser.frequencyBinCount);
            const tick = () => {
                if (cancelled) return;
                analyser.getByteTimeDomainData(buf);
                let sum = 0; for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; sum += x * x; }
                setVu(Math.min(1, Math.sqrt(sum / buf.length) * 3.2));
                raf = requestAnimationFrame(tick);
            };
            tick();
        } catch { /* deja legat / nesuportat */ }
        return () => {
            cancelled = true; if (raf) cancelAnimationFrame(raf);
            const a = audioRef.current;
            if (a) { try { a.ctx.close(); } catch { /* deja închis */ } audioRef.current = null; }
        };
    }, [enableAudio]);

    const toggleListen = () => {
        const a = audioRef.current; if (!a) return;
        const next = !listenLocal;
        a.gain.gain.value = next ? 0.25 : 0;
        a.ctx.resume().catch(() => { });
        setListenLocal(next);
    };

    const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    const paused = videoStatus?.paused ?? true;

    return (
        <div className={`video-monitor ${floating ? 'video-monitor-floating' : ''}`}>
            <div className="video-monitor-head">
                <span className={`video-state-pill ${paused ? 'paused' : 'playing'}`}>{paused ? `❚❚ ${t('PAUZĂ')}` : `▶ ${t('REDARE')}`}</span>
                <span className="video-monitor-name">{videoName}</span>
                {floating && onClose && <button className="video-monitor-close" onClick={onClose} title={t('Ascunde monitorul')}><X className="icon-xs" /></button>}
            </div>
            <video ref={vRef} muted playsInline className="video-monitor-video" />
            <div className="video-monitor-foot">
                <span className="video-monitor-time">
                    {videoStatus ? `${fmt(videoStatus.currentTime)} / ${fmt(videoStatus.duration)}` : t('Se încarcă…')}
                </span>
                {enableAudio && (
                    <div className="video-vu" title={t('Nivel sunet (din fișier)')}>
                        <div className="video-vu-fill" style={{ clipPath: `inset(0 ${100 - Math.round(vu * 100)}% 0 0 round 4px)` }} />
                    </div>
                )}
            </div>
            <div className="video-monitor-note">
                <span>{t('Aici imaginea e')} <strong>{t('fără sunet')}</strong> — {t('sunetul se aude în sală.')}</span>
                {enableAudio && (
                    <button className={`video-listen-btn ${listenLocal ? 'on' : ''}`} onClick={toggleListen} title={t('Verificare rapidă cu căști')}>
                        <Headphones className="icon-xs" /> {listenLocal ? t('Oprește') : t('Ascultă local')}
                    </button>
                )}
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Preview Panel
// ═════════════════════════════════════════════════════════════════════════════

function PreviewPanel({
    previewType, previewSections, previewTitle, previewNumber,
    projecting, projSlideIndex, previewLive,
    onStartProjection, onGoLive, onStopProjection, onClearPreview, onNavigateSlide, onSelectSlide,
    videoUrl, videoStatus, videoName, floatingActive = false, accompaniment, tab,
}: {
    tab: Tab;
    previewType: 'hymn' | 'bible' | null;
    previewSections: { text: string; type: string; label: string }[];
    previewTitle: string;
    previewNumber: string;
    projecting: boolean;
    projSlideIndex: number;
    previewLive: boolean;
    onStartProjection: (startIndex?: number) => void;
    onGoLive: () => void;
    onStopProjection: () => void;
    onClearPreview: () => void;
    onNavigateSlide: (idx: number) => void;
    onSelectSlide: (idx: number) => void;
    videoUrl: string;
    videoStatus: { currentTime: number; duration: number; paused: boolean } | null;
    videoName: string;
    floatingActive?: boolean;
    /** null cand imnul curent n-are acompaniament in manifest. */
    accompaniment?: AccompanimentControl | null;
}) {
    const t = useT();
    const bodyRef = useRef<HTMLDivElement>(null);

    // ── Auto-resize font for preview sections ──
    const [containerWidth, setContainerWidth] = useState(0);

    useEffect(() => {
        const body = bodyRef.current;
        if (!body) return;
        const ro = new ResizeObserver(entries => {
            for (const entry of entries) {
                setContainerWidth(entry.contentRect.width);
            }
        });
        ro.observe(body);
        return () => ro.disconnect();
    }, []);

    const fontSize = useMemo(() => {
        if (!containerWidth || !previewSections.length) return null;
        if (previewType !== 'hymn' && previewType !== 'bible') return null;
        const availWidth = containerWidth - 36; // padding + borders
        if (availWidth <= 0) return null;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        const fontFamily = getComputedStyle(document.documentElement).fontFamily || 'sans-serif';
        const baseMeasure = 14;
        ctx.font = `${baseMeasure}px ${fontFamily}`;

        // Find the longest line across ALL sections
        let maxLineWidth = 0;
        for (const sec of previewSections) {
            const lines = sec.text.split('\n').filter(l => l.trim());
            for (const line of lines) {
                const w = ctx.measureText(line).width;
                if (w > maxLineWidth) maxLineWidth = w;
            }
        }
        if (maxLineWidth <= 0) return null;

        const scale = availWidth / maxLineWidth;
        const ideal = baseMeasure * scale;
        // Hymns: clamp 9-22px | Bible: clamp 12-28px (single verse, allow larger)
        if (previewType === 'bible') {
            return Math.min(Math.max(ideal, 12), 28);
        }
        return Math.min(Math.max(ideal, 9), 22);
    }, [containerWidth, previewSections, previewType]);

    // Scroll current/selected slide into view
    useEffect(() => {
        if (bodyRef.current) {
            const cur = bodyRef.current.querySelector('.preview-section.current, .preview-section.selected');
            if (cur) cur.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
    }, [projSlideIndex, projecting]);

    // If video is active, show the return monitor (imagine live + confirmare sunet).
    // enableAudio=false când fereastra plutitoare e activă pe alt tab (ea preia VU-ul),
    // ca să nu ruleze două grafuri audio pe același fișier.
    if (videoUrl) {
        return (
            <div className="preview-panel projecting">
                <VideoReturnMonitor
                    videoUrl={videoUrl}
                    videoStatus={videoStatus}
                    videoName={videoName}
                    enableAudio={!floatingActive}
                />
            </div>
        );
    }

    if (!previewType || !previewSections.length) {
        // Fiecare parte a aplicației are alt fel de lucru pe ecran, deci și altă
        // explicație. Un text comun („selectați un imn sau un pasaj biblic") nu
        // spunea nimic celui care tocmai deschisese Video.
        //
        // Doar Imnuri, Biblia și Video folosesc panoul ăsta; Ceasul și Anunțurile
        // își au propria previzualizare, cu ce se vede pe ecran.
        const ghiduri: Partial<Record<Tab, { titlu: string; randuri: React.ReactNode[] }>> = {
            imnuri: {
                titlu: t('Alege un imn din listă'),
                randuri: [
                    <><kbd>Enter</kbd> {t('pregătește imnul →')} <kbd>Enter</kbd> {t('îl pune pe ecran')}</>,
                    <><kbd>↑↓</kbd> {t('treci prin listă,')} <kbd>←→</kbd> {t('între strofe')}</>,
                    <><kbd>A</kbd> {t('pornește acompaniamentul, dacă imnul are')}</>,
                    <>{t('caută după număr sau după un cuvânt din text')}</>,
                    <><kbd>Esc</kbd> {t('oprește proiecția')}</>,
                ],
            },
            biblia: {
                titlu: t('Alege un capitol, apoi versetul'),
                randuri: [
                    <><kbd>Enter</kbd> {t('pregătește versetul →')} <kbd>Enter</kbd> {t('îl pune pe ecran')}</>,
                    <><kbd>↑↓</kbd> {t('verset cu verset, fără să ieși din capitol')}</>,
                    <>{t('scrie scurt:')} <em>ioa 3 16</em>, <em>ps 23</em>, <em>1cor 13 4-7</em></>,
                    <>{t('sau caută câteva cuvinte din verset, fără virgule sau diacritice')}</>,
                    <><kbd>Esc</kbd> {t('oprește proiecția')}</>,
                ],
            },
            video: {
                titlu: t('Alege un videoclip sau adu unul de pe YouTube'),
                randuri: [
                    <><kbd>{t('Spațiu')}</kbd> {t('pornește și oprește')}</>,
                    <><kbd>←→</kbd> {t('sar 5 secunde (30 cu')} <kbd>Shift</kbd>)</>,
                    <><kbd>↑↓</kbd> {t('volumul,')} <kbd>M</kbd> {t('taie sunetul')}</>,
                    <>{t('sunetul iese pe dispozitivul ales în Setări')}</>,
                ],
            },
        };
        const ghid = ghiduri[tab] ?? ghiduri.imnuri!;
        return (
            <div className="preview-panel empty">
                <div className="preview-header">
                    <span className="label">{t('Previzualizare')}</span>
                </div>
                <div className="preview-body">
                    <div className="preview-empty">
                        <Monitor className="icon-lg opacity-20" />
                        <p>{ghid.titlu}</p>
                        <div className="preview-shortcuts">
                            {ghid.randuri.map((r, i) => <div key={i}>{r}</div>)}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={`preview-panel ${projecting ? (previewLive ? 'projecting' : 'staged') : ''}`}>
            <div className="preview-header">
                <span className="label">{projecting ? (previewLive ? `● ${t('LIVE')}` : `◐ ${t('PREGĂTIT')}`) : t('Previzualizare')}</span>
                <span className="title">
                    {previewType !== 'bible' && previewNumber ? `${previewNumber}. ` : ''}{previewTitle}
                </span>
                <span className="slide-counter">{projSlideIndex + 1}/{previewSections.length}</span>
            </div>
            <div className="preview-body" ref={bodyRef}>
                {previewSections.map((sec, i) => {
                    let cls = 'preview-section clickable';
                    if (projecting && i === projSlideIndex) cls += ' current';
                    else if (!projecting && i === projSlideIndex) cls += ' selected';
                    if (projecting && i === projSlideIndex + 1) cls += ' next';

                    return (
                        <div
                            key={i}
                            className={cls}
                            onClick={() => {
                                if (projecting && previewLive) {
                                    onNavigateSlide(i);
                                } else {
                                    // Neproiectat SAU pregătit: click doar selectează secțiunea
                                    onSelectSlide(i);
                                }
                            }}
                            onDoubleClick={() => {
                                if (!projecting) {
                                    onStartProjection(i);
                                } else if (!previewLive) {
                                    onGoLive();
                                }
                            }}
                        >
                            <div className={`sec-label ${sec.type}`}>{etichetaSectiunii(sec.label)}</div>
                            <div className="sec-text" style={fontSize ? { fontSize: `${fontSize}px` } : undefined}>{sec.text}</div>
                        </div>
                    );
                })}
            </div>
            <div className="preview-actions">
                {projecting && previewLive ? (
                    <>
                        {/* Cât e proiecția live, bara de jos e suprafața de comandă:
                            «Oprește» și «Cântă» stau acolo, o singură dată. Aici ar fi
                            doar duplicate cu exact același efect. */}
                        <div className="nav-btns">
                            <button className="btn-nav" onClick={() => onNavigateSlide(projSlideIndex - 1)} disabled={projSlideIndex <= -1}>
                                <ChevronLeft className="icon-xs" />
                            </button>
                            <button className="btn-nav" onClick={() => onNavigateSlide(projSlideIndex + 1)} disabled={projSlideIndex >= previewSections.length - 1}>
                                <ChevronRight className="icon-xs" />
                            </button>
                        </div>
                    </>
                ) : projecting ? (
                    <>
                        <button className="btn-project" onClick={onGoLive}>
                            <Play className="icon-xs" /> {t('Proiectează')}
                        </button>
                        <span className="staged-hint">{t('pregătit — Enter')}</span>
                        {accompaniment && <AccompanimentButton acc={accompaniment} />}
                        <button className="btn-clear" onClick={onStopProjection}>
                            <Square className="icon-xs" /> {t('Oprește')}
                        </button>
                    </>
                ) : (
                    <>
                        <button className="btn-project" onClick={() => onStartProjection(projSlideIndex)}>
                            <Play className="icon-xs" /> {t('Proiectează')}
                        </button>
                        {/* Acompaniamentul se aduce ÎNAINTE de proiecție, nu în timpul ei:
                            când s-a anunțat imnul, e prea târziu să aștepți o descărcare. */}
                        {accompaniment && <AccompanimentButton acc={accompaniment} />}
                        <button className="btn-clear" onClick={onClearPreview}>
                            <X className="icon-xs" /> {t('Curăță')}
                        </button>
                    </>
                )}
            </div>
            {accompaniment?.warn && !(projecting && previewLive) && (
                <div className="preview-acc-warn">
                    <TriangleAlert className="icon-xs" /> {accWarnText(accompaniment.warn)}
                </div>
            )}
            {accompaniment?.error && (
                <div className="preview-acc-error">{accompaniment.error}</div>
            )}
        </div>
    );
}

/** Butonul de acompaniament, același în previzualizare și în bara de proiecție. */
function AccompanimentButton({ acc }: { acc: AccompanimentControl }) {
    const t = useT();
    return (
        <>
            <button
                className={`btn-acc ${acc.playing ? 'playing' : ''} ${
                    acc.hasMarks && !acc.playing && !acc.loading && !acc.needsDownload ? 'sync' : ''}`}
                onClick={acc.onToggle}
                title={accTitle(acc)}
            >
                {acc.loading ? (
                    <>
                        <Loader className="icon-acc spin" />
                        {acc.willPlay ? t('Se descarcă acompaniamentul… · nu porni') : t('Se descarcă acompaniamentul…')}
                    </>
                ) : acc.playing ? (
                    <>
                        <Square className="icon-acc" /> {mmss(acc.remaining)}
                        {acc.autoState && (
                            <span className={`acc-stare ${acc.autoState}`} title={accStateText(acc.autoState)}>
                                {accStateLabel(acc.autoState)}
                            </span>
                        )}
                    </>
                ) : acc.needsDownload ? (
                    <>
                        <CloudDownload className="icon-acc" />
                        {accDownloadLabel(acc)} {acc.sizeMb.toFixed(1)} MB
                    </>
                ) : (
                    <>
                        {!acc.onScreen && <Play className="icon-acc" />}
                        {acc.hasMarks ? <ListMusic className="icon-acc" /> : <Music className="icon-acc" />}
                        {accReadyLabel(acc)}
                    </>
                )}
            </button>
            {accPlayOnlyVisible(acc) && (
                <button
                    className="btn-acc btn-acc-only"
                    onClick={acc.onPlayOnly}
                    title={accPlayOnlyTitle(acc)}
                >
                    <Music className="icon-acc" /> {t('Doar acompaniamentul')}
                </button>
            )}
        </>
    );
}

function mmss(sec: number): string {
    const s = Math.max(0, Math.round(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ═════════════════════════════════════════════════════════════════════════════
// Administrare — sincronizare (ascuns: Ctrl+Alt+Shift+M, apoi parola)
//
// Reglajele de avans, și masa de lucru la marcaje: se aud, se mută, se pun și
// se scot. Forma de undă e aici pentru că o greșeală de marcaj se vede într-o
// secundă desenată, dar e invizibilă într-un tabel de cifre — exact ce s-a
// întâmplat cu imnul 255, unde tăietura căzuse la jumătatea strofei.
//
// Precizia nu se cere de la mâna omului, ci de la unealtă: se apasă aproximativ,
// iar marcajul se lipește singur de cea mai adâncă tăcere din apropiere. Ce iese
// se aude imediat, cu trei secunde înainte și una după — cum se va vedea în sală.
// ═════════════════════════════════════════════════════════════════════════════

/** Cât de departe caută lipirea o tăcere, de-o parte și de alta. */
const SNAP_MS = 250;
/** Pașii de mutare fină, din tastatură. */
const PAS_FIN = 10;
const PAS_MARE = 100;

type Marcaj = [number, number, number];

function AdminSyncPanel({ onClose }: { onClose: () => void }) {
    const t = useT();
    const [settings, setSettings] = useState<AppSettings>({});
    const [numar, setNumar] = useState('');
    const [marks, setMarks] = useState<Marcaj[] | null>(null);
    const [peaks, setPeaks] = useState<Float32Array | null>(null);
    const [durata, setDurata] = useState(0);
    const [stare, setStare] = useState('');
    const [ocupat, setOcupat] = useState(false);
    /** Imnul încărcat acum — marcajele se salvează pe numărul ăsta, nu pe ce scrie în casetă. */
    const [imnCurent, setImnCurent] = useState<number | null>(null);
    /**
     * Slide-urile imnului, în ordinea în care le arată proiecția (`expandHymnSections`):
     * refrenul scris o dată apare după fiecare strofă, o strofă cu `---` dă două.
     * Marcajele numără slide-uri, nu secțiuni din carte — altfel la un imn cu refren
     * comun s-ar marca mai puține bucăți decât schimbă proiecția.
     */
    const [sectiuni, setSectiuni] = useState<{ type: string; text: string; continuare?: boolean }[]>([]);
    /**
     * Primul marcaj e sfârșitul preludiului (`-1`). Imnurile noi îl au mereu (pus sau
     * „fără preludiu"); doar marcajele vechi, făcute înainte de regulă, pot fi fără.
     */
    const [cuPreludiu, setCuPreludiu] = useState(true);
    /** Apăsările omului, înainte de lipirea de liniște — pleacă în hangar pentru comparație. */
    const apasariRef = useRef<number[]>([]);
    /** Marcajele de dinaintea fiecărei mutări cu butoanele, pentru „Anulează". */
    const istoricRef = useRef<Marcaj[][]>([]);
    const [areIstoric, setAreIstoric] = useState(false);
    /** Marcajele încărcate vin din calcul (lista de lucru), nu de la un om. */
    const [dinCalcul, setDinCalcul] = useState(false);
    const josPeFundalRef = useRef(false);
    /** Refuzul unei mutări, spus lângă butoane, unde se uită omul. */
    const [mesajTrecere, setMesajTrecere] = useState('');
    const [marker, setMarker] = useState<SyncMarkerStatus | null>(null);
    const [parolaMarcator, setParolaMarcator] = useState('');
    const [mesajMarcator, setMesajMarcator] = useState('');
    const [lucru, setLucru] = useState<SyncWorkItem[] | null>(null);
    /**
     * Ce arată lista urgentelor. Implicit ce n-a marcat nimeni încă (decizia
     * ownerului, 2026-11-07): întâi se acoperă tot lotul. „Nefăcute de mine" le
     * arată și pe cele făcute doar de alții, cu semn — același imn marcat de doi
     * oameni e exact ce cere comparația.
     */
    const [filtruLucru, setFiltruLucru] = useState<'nefacuteDeMine' | 'nefacute' | 'toate'>('nefacute');
    const [titluri, setTitluri] = useState<Record<number, string>>({});
    const [selectat, setSelectat] = useState<number | null>(null);
    const [modificat, setModificat] = useState(false);
    const [reda, setReda] = useState(false);
    const [pozitie, setPozitie] = useState(0);
    /** Fereastra vizibilă pe undă, în secunde: [start, sfârșit]. */
    const [vedere, setVedere] = useState<[number, number]>([0, 0]);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const hartaRef = useRef<HTMLCanvasElement>(null);
    const trageRef = useRef<number | null>(null);
    /** Unde a început apăsarea pe o linie și dacă s-a tras de fapt de ea. */
    const tragereRef = useRef({ x: 0, mutat: false });
    /**
     * Bara de jos, ca în Audition: tras peste o bucată = mărești bucata aia; tras
     * de dreptunghi (când e mărit) = te muți; dublu clic = tot imnul.
     */
    const trageHartaRef = useRef<{ fel: 'muta' | 'alege'; deLa: number; xDeLa: number } | null>(null);
    const [alegereHarta, setAlegereHarta] = useState<[number, number] | null>(null);

    useEffect(() => {
        window.electron.settings.get().then(setSettings).catch(() => { /* implicit */ });
    }, []);

    const salveaza = (patch: Partial<AppSettings>) => {
        setSettings(prev => ({ ...prev, ...patch }));
        window.electron.settings.set(patch);
    };

    // ── încărcarea imnului ───────────────────────────────────────────────────

    const incarca = useCallback(async (dinLista?: number) => {
        const n = dinLista ?? parseInt(numar.replace(/\D/g, ''), 10);
        if (!Number.isFinite(n)) { setStare(t('Scrie un număr de imn.')); return; }
        if (dinLista !== undefined) setNumar(String(dinLista));
        setOcupat(true); setStare(''); setMarks(null); setPeaks(null);
        setSelectat(null); setModificat(false); setImnCurent(null); setSectiuni([]); setDinCalcul(false);
        apasariRef.current = [];
        istoricRef.current = []; setAreIstoric(false); setMesajTrecere('');
        // Din căsuța cu numărul: Space ar scrie acolo un spațiu în loc să pornească ascultarea.
        if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
        try {
            const m = await window.electron.accompaniment.marks(n);
            // Fără marcaje pe calculator, dar imnul e pe lista de lucru cu calculul
            // atașat: omul pornește de la el și corectează doar ce nu se potrivește.
            const calcul = !m || m.length === 0
                ? lucru?.find(i => i.n === n && !i.variant)?.hint
                : undefined;
            const deLucru = calcul ?? m;
            setMarks(deLucru ? deLucru.map(x => [...x] as Marcaj) : []);
            setCuPreludiu(!deLucru || deLucru.length === 0 || deLucru[0][0] === -1);
            setDinCalcul(!!calcul);
            // Calculul confirmat prin ascultare se trimite ca munca omului: Salvează e activ.
            if (calcul) setModificat(true);

            // Câte slide-uri are imnul la proiecție. De aici știe programul că a
            // treia linie e sfârșitul unui refren — omul nu trebuie să ne spună asta.
            try {
                const h = await window.electron.db.getHymn(String(n).padStart(3, '0'));
                if (h?.id) {
                    const plin = await window.electron.db.getHymnWithSections(h.id);
                    setSectiuni(expandHymnSections(plin?.sections ?? []).map(s =>
                        ({ type: s.type, text: s.text, continuare: s.continuare })));
                }
            } catch { /* imnul poate lipsi din carte — 921 e chiar cazul */ }

            const octeti = await window.electron.accompaniment.bytes(n);
            if (!octeti) {
                setStare(t('Acompaniamentul nu e pe calculator. Deschide imnul și apasă o dată „Descarcă acompaniamentul".'));
                return;
            }
            const buf = new Uint8Array(octeti).slice().buffer;
            const ctx = new AudioContext();
            const audio = await ctx.decodeAudioData(buf.slice(0));
            setDurata(audio.duration);
            setVedere([0, audio.duration]);
            // Anvelopă deasă: 12.000 de coloane înseamnă ~20 ms pe coloană la un
            // imn de 4 minute. La zoom mare se citește din ea, nu se redecodează.
            const N = 12000;
            const dat = audio.getChannelData(0);
            const pas = Math.max(1, Math.floor(dat.length / N));
            const v = new Float32Array(N);
            for (let i = 0; i < N; i++) {
                let max = 0;
                for (let j = i * pas; j < Math.min((i + 1) * pas, dat.length); j += 8) {
                    const a = Math.abs(dat[j]);
                    if (a > max) max = a;
                }
                v[i] = max;
            }
            setPeaks(v);
            await ctx.close();
            setImnCurent(n);
            const url = URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' }));
            if (audioRef.current) audioRef.current.src = url;
        } catch (e) {
            setStare(t('Nu s-a putut citi: {err}', { err: (e as Error).message }));
        } finally {
            setOcupat(false);
        }
    }, [numar, lucru, t]);

    // ── unelte pe timp ───────────────────────────────────────────────────────

    const timpLaX = useCallback((clientX: number, el: HTMLCanvasElement | null,
        interval: [number, number]): number => {
        if (!el) return 0;
        const r = el.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
        return interval[0] + p * (interval[1] - interval[0]);
    }, []);

    /**
     * Cea mai liniștită clipă din apropiere.
     *
     * Omul apasă când AUDE că s-a terminat, adică târziu cu o fracțiune de
     * secundă. Tăcerea dintre bucăți e însă un fapt măsurabil: o căutăm și ne
     * așezăm în ea. Așa iese precis fără ca nimeni să țintească pixeli — ceea ce
     * la o unealtă folosită de un om care nu e tehnic contează mai mult decât
     * orice buton în plus.
     */
    const lipesteDeTacere = useCallback((ms: number): number => {
        if (!peaks || durata <= 0) return ms;
        const perCol = (durata * 1000) / peaks.length;
        const centru = Math.round(ms / perCol);
        const raza = Math.round(SNAP_MS / perCol);
        let best = centru, bestV = Infinity;
        for (let i = Math.max(0, centru - raza); i <= Math.min(peaks.length - 1, centru + raza); i++) {
            const v = peaks[i] + Math.abs(i - centru) * 1e-6;
            if (v < bestV) { bestV = v; best = i; }
        }
        return Math.round(best * perCol);
    }, [peaks, durata]);

    /**
     * Ascultă o trecere: de la 3 secunde înainte, și merge mai departe. Nu se mai
     * oprește singură după 4 secunde — oprirea venea și după un clic oarecare pe
     * undă, iar omul nu înțelegea de ce tace (ownerul, 2026-11-07). Pauza e Space.
     */
    const asculta = useCallback((ms: number) => {
        const a = audioRef.current;
        if (!a) return;
        a.currentTime = Math.max(0, ms / 1000 - 3);
        void a.play().then(() => setReda(true)).catch(() => { /* încă se încarcă */ });
    }, []);

    // ── operații pe marcaje ──────────────────────────────────────────────────

    /**
     * Marcajele, în ordinea timpului. Numărul slide-ului îl dă locul, nu omul: cu
     * preludiu, primul e `-1`, iar strofele se numără de la 0 după el.
     */
    const scrieMarcaje = useCallback((noi: Marcaj[], preludiu: boolean = cuPreludiu) => {
        const sortate = [...noi].sort((a, b) => a[1] - b[1])
            .map(([, s, r], i) => [preludiu ? i - 1 : i, s, Math.max(s, r)] as Marcaj);
        setMarks(sortate);
        setModificat(true);
        return sortate;
    }, [cuPreludiu]);

    const adauga = useCallback((ms: number, asculta_dupa: boolean) => {
        const tms = lipesteDeTacere(Math.max(0, Math.min(durata * 1000, ms)));
        const lista: Marcaj[] = [...(marks ?? []), [0, tms, tms]];
        // Tocmai s-a marcat începutul ultimei bucăți: ultima linie (sfârșitul cântării)
        // se pune singură la capătul înregistrării — acolo o trăgea omul de fiecare dată
        // (decizia ownerului, 2026-11-07). Dacă pianul se oprește mai devreme, o mută el.
        const capat = Math.round(durata * 1000);
        const urmeaza = lista.length - (cuPreludiu ? 1 : 0);
        if (sectiuni.length > 0 && urmeaza === sectiuni.length - 1 && capat > tms + 1000) {
            lista.push([0, capat, capat]);
        }
        const noi = scrieMarcaje(lista);
        setSelectat(noi.findIndex(m => m[1] === tms));
        if (asculta_dupa) asculta(tms);
    }, [marks, durata, cuPreludiu, sectiuni.length, lipesteDeTacere, scrieMarcaje, asculta]);

    /** Imnul începe direct cu cântarea: preludiul are lungime zero, strofa 1 apare de la început. */
    const faraPreludiu = useCallback(() => {
        if ((marks ?? []).some(m => m[0] === -1)) return;
        setCuPreludiu(true);
        const noi = scrieMarcaje([[0, 0, 0], ...(marks ?? [])], true);
        setSelectat(noi.length ? 0 : null);
    }, [marks, scrieMarcaje]);

    /** La marcajele vechi, fără preludiu: îl pune acolo unde se ascultă acum. */
    const punePreludiulAici = useCallback(() => {
        const a = audioRef.current;
        if (!a) return;
        const vechi = marks ?? [];
        const ms = a.currentTime * 1000;
        if (vechi.length && ms >= vechi[0][1]) {
            setStare(t('Preludiul se termină înaintea primei linii. Du ascultarea mai devreme și apasă din nou.'));
            return;
        }
        apasariRef.current = [...apasariRef.current, Math.round(ms)];
        setCuPreludiu(true);
        const tms = lipesteDeTacere(ms);
        scrieMarcaje([[0, tms, tms], ...vechi], true);
        setSelectat(0);
        setStare('');
    }, [marks, lipesteDeTacere, scrieMarcaje, t]);

    const sterge = useCallback((idx: number) => {
        if (!marks || idx < 0 || idx >= marks.length) return;
        // Fără preludiu, prima linie rămasă ar fi luată drept preludiu: imnul trece
        // pe marcajele vechi, fără el, până se pune la loc.
        const preludiu = cuPreludiu && marks[idx][0] !== -1;
        if (!preludiu) setCuPreludiu(false);
        scrieMarcaje(marks.filter((_, i) => i !== idx), preludiu);
        setSelectat(null);
    }, [marks, cuPreludiu, scrieMarcaje]);

    const mutaCu = useCallback((idx: number, delta: number) => {
        if (!marks || idx < 0 || idx >= marks.length) return;
        const noi = marks.map((m, i) =>
            i === idx ? [m[0], Math.max(0, Math.min(durata * 1000, m[1] + delta)),
                Math.max(0, Math.min(durata * 1000, m[2] + delta))] as Marcaj : m);
        const tms = noi[idx][1];
        const dupa = scrieMarcaje(noi);
        setSelectat(dupa.findIndex(m => m[1] === tms));
        asculta(tms);
    }, [marks, durata, scrieMarcaje, asculta]);

    const citesteMarcator = useCallback(async () => {
        try {
            const s = await window.electron.syncMarker.status();
            setMarker(s);
            if (s.loggedIn) {
                const l = await window.electron.syncMarker.work();
                if (l) setLucru(l);
            } else {
                setLucru(null);
            }
        } catch { /* fără stare — meniul merge și așa */ }
    }, []);

    useEffect(() => { void citesteMarcator(); }, [citesteMarcator]);

    // Titlurile imnurilor din lista de lucru, ca omul să le recunoască fără să le caute.
    useEffect(() => {
        if (!lucru) return;
        let anulat = false;
        void Promise.all(lucru.map(async i => {
            try {
                const h = await window.electron.db.getHymn(String(i.n).padStart(3, '0'));
                return [i.n, h?.title ?? ''] as const;
            } catch {
                return [i.n, ''] as const;
            }
        })).then(perechi => { if (!anulat) setTitluri(Object.fromEntries(perechi)); });
        return () => { anulat = true; };
    }, [lucru]);

    const intraMarcator = useCallback(async () => {
        const parola = parolaMarcator;
        if (!parola) return;
        setMesajMarcator(t('Se verifică…'));
        const r = await window.electron.syncMarker.login(parola);
        setParolaMarcator('');
        if (r.ok) {
            setMesajMarcator('');
        } else {
            setMesajMarcator({
                parola: t('Parola nu e bună.'),
                limita: t('Prea multe încercări. Mai încearcă peste o oră.'),
                offline: t('Nu e internet. Intrarea cere legătura cu hangarul.'),
                refuz: t('Hangarul n-a primit intrarea. Mai încearcă mai târziu.'),
            }[r.reason]);
        }
        await citesteMarcator();
    }, [parolaMarcator, citesteMarcator, t]);

    const iesiMarcator = useCallback(async () => {
        await window.electron.syncMarker.logout();
        await citesteMarcator();
    }, [citesteMarcator]);

    const salveazaMarcaje = useCallback(async () => {
        if (imnCurent == null || !marks) return;
        const slideuri = marks.filter(m => m[0] >= 0).length;
        if (sectiuni.length > 0 && slideuri > sectiuni.length) {
            setStare(t('Sunt {a} linii pentru strofe și refrene, dar imnul are doar {b} bucăți. Șterge ce e în plus.',
                { a: slideuri, b: sectiuni.length }));
            return;
        }
        try {
            await window.electron.accompaniment.setMarks(imnCurent, marks.length ? marks : null, {
                form: sectiuni.length ? formaImnului(sectiuni) : null,
                raw: [...apasariRef.current].sort((a, b) => a - b),
            });
            setModificat(false);
            if (!marks.length) {
                setStare(t('Marcajele imnului {n} au fost șterse.', { n: imnCurent }));
                return;
            }
            const r = await window.electron.syncMarker.flush();
            const s = await window.electron.syncMarker.status();
            setMarker(s);
            const refuz = s.refused.find(x => x.n === imnCurent);
            setStare(refuz
                ? t('Salvat pe acest calculator, dar hangarul a refuzat marcajele: {err}', { err: refuz.error })
                : !s.loggedIn || r.needLogin
                    ? t('Salvat pe acest calculator; imnul {n} merge de acum singur aici. Ca să ajungă în hangar, intră ca marcator.', { n: imnCurent })
                    : s.pending.includes(imnCurent)
                        ? t('Salvat; imnul {n} merge de acum singur aici. Pleacă în hangar când e internet.', { n: imnCurent })
                        : t('Salvat și trimis în hangar. Imnul {n} merge de acum singur pe acest calculator.', { n: imnCurent }));
            if (s.loggedIn) {
                const l = await window.electron.syncMarker.work();
                if (l) setLucru(l);
            }
        } catch (e) {
            setStare(t('Nu s-a putut salva: {err}', { err: (e as Error).message }));
        }
    }, [imnCurent, marks, sectiuni, t]);

    const exporta = useCallback(async () => {
        const catre = await window.electron.dialog.saveJsonFile('marcaje.json');
        if (!catre) return;
        const n = await window.electron.accompaniment.exportMarks(catre);
        setStare(t('Scris în fișier: {n} imnuri marcate aici.', { n }));
    }, [t]);

    // ── redare ───────────────────────────────────────────────────────────────

    const redaPauza = useCallback(() => {
        const a = audioRef.current;
        if (!a) return;
        if (a.paused) { void a.play().then(() => setReda(true)).catch(() => undefined); }
        else { a.pause(); setReda(false); }
    }, []);

    const laInceput = useCallback(() => {
        const a = audioRef.current;
        if (!a) return;
        a.currentTime = 0;
        setPozitie(0);
    }, []);

    useEffect(() => {
        const a = audioRef.current;
        if (!a) return;
        const interval = window.setInterval(() => setPozitie(a.currentTime), 60);
        return () => window.clearInterval(interval);
    }, [peaks]);

    /** Fereastra urmărește redarea, dacă nu e vizibilă. Altfel omul o pierde. */
    useEffect(() => {
        if (!reda || durata <= 0) return;
        const [v0, v1] = vedere;
        if (v1 - v0 >= durata) return;
        if (pozitie < v0 || pozitie > v1 - (v1 - v0) * 0.1) {
            const span = v1 - v0;
            const s = Math.max(0, Math.min(durata - span, pozitie - span * 0.3));
            setVedere([s, s + span]);
        }
    }, [pozitie, reda, vedere, durata]);

    // ── ce urmează de marcat ─────────────────────────────────────────────────

    const numeSectiune = useCallback((i: number): string => {
        if (i === -1) return t('preludiul');
        const s = sectiuni[i];
        if (!s) return t('bucata {n}', { n: i + 1 });
        const cateDinTip = sectiuni.slice(0, i + 1)
            .filter(x => x.type === s.type && !x.continuare).length;
        if (s.type === 'refren') {
            return s.continuare ? t('refrenul {n}, partea a doua', { n: cateDinTip }) : t('refrenul {n}', { n: cateDinTip });
        }
        return s.continuare ? t('strofa {n}, partea a doua', { n: cateDinTip }) : t('strofa {n}', { n: cateDinTip });
    }, [sectiuni, t]);

    /**
     * Ce arată o linie: momentul în care ÎNCEPE bucata de după ea (decizia
     * ownerului, 2026-11-07), iar după ultima, sfârșitul cântării. Fără imnul în
     * carte nu știm ce urmează, deci rămâne numărul bucății.
     */
    const numeLinie = useCallback((slide: number): string => {
        if (!sectiuni.length) return t('bucata {n}', { n: slide + 1 });
        if (slide + 1 < sectiuni.length) return t('începe {nume}', { nume: numeSectiune(slide + 1) });
        return t('sfârșitul cântării');
    }, [sectiuni, numeSectiune, t]);

    /**
     * Butoanele de trecere: linia sare exact unde e ascultarea acum, fără lipirea
     * de liniște — la trecerile fără pauză (strofă lipită de refren) lipirea ar
     * muta-o de lângă clic. O trecere nu sare peste vecinele ei.
     */
    const mutaTrecereAici = useCallback((idx: number) => {
        const a = audioRef.current;
        if (!a || !marks || idx < 0 || idx >= marks.length) return;
        const ms = Math.round(a.currentTime * 1000);
        const inainte = idx > 0 ? marks[idx - 1][1] : -1;
        const dupa = idx + 1 < marks.length ? marks[idx + 1][1] : Infinity;
        if (ms <= inainte || ms >= dupa) {
            setMesajTrecere(t('„{nume}" nu poate trece peste trecerile vecine. Apasă când o auzi, între ele.',
                { nume: numeLinie(marks[idx][0]) }));
            return;
        }
        istoricRef.current = [...istoricRef.current, marks.map(m => [...m] as Marcaj)];
        setAreIstoric(true);
        apasariRef.current = [...apasariRef.current, ms];
        setMarks(marks.map((m, i) => (i === idx ? [m[0], ms, ms] as Marcaj : m)));
        setModificat(true);
        setSelectat(idx);
        setMesajTrecere('');
    }, [marks, numeLinie, t]);

    const anuleazaMutarea = useCallback(() => {
        const ist = istoricRef.current;
        if (!ist.length) return;
        istoricRef.current = ist.slice(0, -1);
        setAreIstoric(istoricRef.current.length > 0);
        setMarks(ist[ist.length - 1]);
        setModificat(true);
        setSelectat(null);
    }, []);

    /** Slide-ul al cărui sfârșit se marchează acum; -1 = preludiul. */
    const urmatorulIndex = (marks ? marks.length : 0) - (cuPreludiu ? 1 : 0);
    // Marcajele de dinainte de preludiu (lotul calculat în august): strofele pot fi
    // toate gata, dar preludiul tot lipsește — și se cere primul, ca la un imn nou,
    // nu într-o casetă pe lângă un „gata" care trimite omul la salvare.
    const lipsestePreludiul = !cuPreludiu;
    const cerePreludiu = lipsestePreludiul || urmatorulIndex === -1;
    const maiSunt = cerePreludiu || (sectiuni.length > 0 && urmatorulIndex < sectiuni.length);
    const slideuriMarcate = (marks ?? []).filter(m => m[0] >= 0).length;
    /**
     * Ce se cântă în clipa ascultată: câte linii au rămas în urmă spune bucata.
     * Cu preludiu (sau cât încă se așteaptă marcajul lui), prima bucată e preludiul
     * (-1); la marcajele vechi, fără el, numărătoarea pornește de la strofa 1.
     * Peste ultima linie rămâne bucata de după ea — e cea care se marchează acum.
     */
    /**
     * Toate bucățile au linie: Enter nu mai adaugă, ci mută trecerea cea mai
     * apropiată de ascultare — galbenă pe butoane. Cea mai apropiată, nu
     * următoarea: o linie pusă prea devreme e deja în urmă când auzi trecerea.
     */
    const marcareGata = !cerePreludiu && !maiSunt && sectiuni.length > 0 && (marks?.length ?? 0) > 0;
    const trecereTinta = (() => {
        if (!marks?.length) return -1;
        const ms = pozitie * 1000;
        let best = 0;
        marks.forEach((m, i) => { if (Math.abs(m[1] - ms) < Math.abs(marks[best][1] - ms)) best = i; });
        return best;
    })();
    const seCantaAcum = (() => {
        if (!sectiuni.length) return null;
        const ms = pozitie * 1000;
        const inUrma = (marks ?? []).filter(m => m[1] < ms).length;
        return Math.min(inUrma - (cuPreludiu ? 1 : 0), sectiuni.length - 1);
    })();
    const primulRand = (i: number) => (sectiuni[i]?.text.split('\n')[0] ?? '').slice(0, 60);

    /** Butonul mare: pune linia acolo unde se ascultă acum. */
    const marcheazaAici = useCallback(() => {
        const a = audioRef.current;
        if (!a) return;
        apasariRef.current = [...apasariRef.current, Math.round(a.currentTime * 1000)];
        adauga(a.currentTime * 1000, false);
    }, [adauga]);

    // ── tastatura ────────────────────────────────────────────────────────────

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement;
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
            if (e.code === 'Space') {
                e.preventDefault();
                // Un buton rămas apăsat de clic s-ar apăsa din nou la ridicarea tastei.
                if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
                redaPauza();
                return;
            }
            if (e.code === 'Enter' || e.code === 'NumpadEnter') {
                e.preventDefault();
                if (lipsestePreludiul) punePreludiulAici();
                else if (marcareGata) mutaTrecereAici(trecereTinta);
                else marcheazaAici();
                return;
            }
            if (e.code === 'KeyZ' && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
                e.preventDefault(); anuleazaMutarea(); return;
            }
            if (selectat !== null && (e.key === 'Delete' || e.key === 'Backspace')) {
                e.preventDefault(); sterge(selectat); return;
            }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                const semn = e.key === 'ArrowLeft' ? -1 : 1;
                if (selectat !== null) {
                    mutaCu(selectat, semn * (e.shiftKey ? PAS_MARE : PAS_FIN));
                } else {
                    // Fără marcaj ales, săgețile plimbă fereastra — altfel n-ar
                    // face nimic, iar omul rămâne blocat la zoom mare.
                    const [v0, v1] = vedere;
                    const span = v1 - v0;
                    const s = Math.max(0, Math.min(durata - span, v0 + semn * span * 0.25));
                    setVedere([s, s + span]);
                }
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [selectat, redaPauza, marcheazaAici, punePreludiulAici, lipsestePreludiul, marcareGata, trecereTinta,
        mutaTrecereAici, anuleazaMutarea, sterge, mutaCu, vedere, durata]);

    // ── desenul: unda mare ───────────────────────────────────────────────────

    useEffect(() => {
        const c = canvasRef.current;
        if (!c || !peaks || durata <= 0) return;
        const w = c.width, h = c.height;
        const g = c.getContext('2d');
        if (!g) return;
        const [v0, v1] = vedere[1] > vedere[0] ? vedere : [0, durata];
        const span = v1 - v0;
        g.clearRect(0, 0, w, h);
        const xLa = (sec: number) => ((sec - v0) / span) * w;

        g.fillStyle = 'rgba(255,255,255,0.28)';
        const col0 = Math.floor((v0 / durata) * peaks.length);
        const col1 = Math.ceil((v1 / durata) * peaks.length);
        const nCol = Math.max(1, col1 - col0);
        for (let x = 0; x < w; x++) {
            const i0 = col0 + Math.floor((x / w) * nCol);
            const i1 = col0 + Math.floor(((x + 1) / w) * nCol);
            let max = 0;
            for (let i = i0; i <= Math.min(i1, peaks.length - 1); i++) if (peaks[i] > max) max = peaks[i];
            const a = max * (h / 2) * 0.95;
            g.fillRect(x, h / 2 - a, 1, Math.max(1, a * 2));
        }

        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.font = '10px sans-serif';
        const pasSec = span > 240 ? 30 : span > 120 ? 20 : span > 60 ? 10 : span > 20 ? 5 : 1;
        for (let s = Math.ceil(v0 / pasSec) * pasSec; s <= v1; s += pasSec) {
            const x = xLa(s);
            g.fillRect(x, h - 10, 1, 10);
            g.fillText(`${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`, x + 3, h - 2);
        }

        (marks ?? []).forEach(([slide, sfarsit], i) => {
            const x = xLa(sfarsit / 1000);
            if (x < -30 || x > w + 30) return;
            const ales = i === selectat;
            g.strokeStyle = ales ? 'rgba(250,204,21,0.95)' : 'rgba(16,185,129,0.95)';
            g.lineWidth = ales ? 3 : 2;
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - 12); g.stroke();
            g.fillStyle = ales ? 'rgba(250,204,21,0.95)' : 'rgba(16,185,129,0.95)';
            g.font = 'bold 10px sans-serif';
            g.fillText(numeLinie(slide), x + 4, 12);
        });

        if (pozitie >= v0 && pozitie <= v1) {
            g.strokeStyle = 'rgba(255,255,255,0.9)';
            g.lineWidth = 2;
            g.beginPath(); g.moveTo(xLa(pozitie), 0); g.lineTo(xLa(pozitie), h); g.stroke();
        }
    }, [peaks, marks, durata, vedere, selectat, pozitie, numeLinie]);

    // ── desenul: harta întregului imn ────────────────────────────────────────

    useEffect(() => {
        const c = hartaRef.current;
        if (!c || !peaks || durata <= 0) return;
        const w = c.width, h = c.height;
        const g = c.getContext('2d');
        if (!g) return;
        g.clearRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,0.22)';
        for (let x = 0; x < w; x++) {
            const i0 = Math.floor((x / w) * peaks.length);
            const i1 = Math.floor(((x + 1) / w) * peaks.length);
            let max = 0;
            for (let i = i0; i <= Math.min(i1, peaks.length - 1); i++) if (peaks[i] > max) max = peaks[i];
            const a = max * (h / 2) * 0.9;
            g.fillRect(x, h / 2 - a, 1, Math.max(1, a * 2));
        }
        g.fillStyle = 'rgba(16,185,129,0.8)';
        (marks ?? []).forEach(([, sfarsit]) => {
            g.fillRect((sfarsit / 1000 / durata) * w, 0, 1, h);
        });
        // fereastra vizibilă, ca să se vadă unde ești în imn
        const [v0, v1] = vedere;
        const x0 = (v0 / durata) * w, x1 = (v1 / durata) * w;
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(0, 0, x0, h);
        g.fillRect(x1, 0, w - x1, h);
        g.strokeStyle = 'rgba(129,140,248,0.9)';
        g.lineWidth = 2;
        g.strokeRect(x0 + 1, 1, Math.max(3, x1 - x0 - 2), h - 2);
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.fillRect((pozitie / durata) * w, 0, 1, h);
        if (alegereHarta) {
            const a = (Math.min(...alegereHarta) / durata) * w;
            const b = (Math.max(...alegereHarta) / durata) * w;
            g.fillStyle = 'rgba(251,191,36,0.25)';
            g.fillRect(a, 0, b - a, h);
            g.strokeStyle = 'rgba(251,191,36,0.95)';
            g.lineWidth = 2;
            g.strokeRect(a + 1, 1, Math.max(2, b - a - 2), h - 2);
        }
    }, [peaks, marks, durata, vedere, pozitie, alegereHarta]);

    // ── mouse ────────────────────────────────────────────────────────────────

    const marcajLaX = useCallback((clientX: number): number | null => {
        const c = canvasRef.current;
        if (!c || !marks) return null;
        const r = c.getBoundingClientRect();
        const span = vedere[1] - vedere[0];
        let best: number | null = null, bestD = 8;
        marks.forEach(([, sfarsit], i) => {
            const x = r.left + ((sfarsit / 1000 - vedere[0]) / span) * r.width;
            const d = Math.abs(clientX - x);
            if (d < bestD) { bestD = d; best = i; }
        });
        return best;
    }, [marks, vedere]);

    const tragLinia = (clientX: number) => {
        const idx = trageRef.current;
        if (idx === null || !marks) return;
        // Câțiva pixeli de tremur nu înseamnă tragere: clicul rămâne clic.
        if (!tragereRef.current.mutat && Math.abs(clientX - tragereRef.current.x) < 4) return;
        tragereRef.current.mutat = true;
        const ms = Math.max(0, Math.min(durata * 1000, timpLaX(clientX, canvasRef.current, vedere) * 1000));
        setMarks(marks.map((m, i) => (i === idx ? [m[0], ms, ms] : m)));
        setModificat(true);
    };

    const lasaLinia = (clientX: number) => {
        const idx = trageRef.current;
        trageRef.current = null;
        if (idx === null || !marks) return;
        // Clic lângă o linie, fără tragere: mută doar ascultarea acolo. Înainte
        // „apuca" linia și o lipea de cea mai apropiată liniște, deci o putea muta.
        if (!tragereRef.current.mutat) {
            const a = audioRef.current;
            if (a) { a.currentTime = Math.max(0, timpLaX(clientX, canvasRef.current, vedere)); setPozitie(a.currentTime); }
            return;
        }
        // Lipirea se face la eliberare, nu în timpul tragerii: altfel marcajul ar
        // sări din mână, iar omul n-ar mai ști dacă îl mișcă el sau programul.
        const ms = lipesteDeTacere(Math.max(0, Math.min(durata * 1000,
            timpLaX(clientX, canvasRef.current, vedere) * 1000)));
        const dupa = scrieMarcaje(marks.map((m, i) => (i === idx ? [m[0], ms, ms] : m)));
        setSelectat(dupa.findIndex(m => m[1] === ms));
        asculta(ms);
    };

    // Ascultătorii de pe fereastră trăiesc cât ține tragerea; ei cheamă mereu
    // varianta proaspătă, cu marcajele de acum.
    const tragLiniaRef = useRef(tragLinia);
    const lasaLiniaRef = useRef(lasaLinia);
    useEffect(() => { tragLiniaRef.current = tragLinia; lasaLiniaRef.current = lasaLinia; });

    /**
     * Tragerea unei linii continuă și în afara undei — ultima linie se duce la
     * capăt trăgând peste margine. Pe fereastră, nu pe undă: altfel eliberarea în
     * afara ei pierdea linia pe drum.
     */
    const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!peaks) return;
        const idx = marcajLaX(e.clientX);
        if (idx !== null) {
            setSelectat(idx);
            trageRef.current = idx;
            tragereRef.current = { x: e.clientX, mutat: false };
            const muta = (ev: MouseEvent) => tragLiniaRef.current(ev.clientX);
            const lasa = (ev: MouseEvent) => {
                window.removeEventListener('mousemove', muta);
                window.removeEventListener('mouseup', lasa);
                lasaLiniaRef.current(ev.clientX);
            };
            window.addEventListener('mousemove', muta);
            window.addEventListener('mouseup', lasa);
            return;
        }
        const a = audioRef.current;
        if (a) { a.currentTime = Math.max(0, timpLaX(e.clientX, canvasRef.current, vedere)); setPozitie(a.currentTime); }
        setSelectat(null);
    };

    /**
     * Rotița PLIMBĂ, nu apropie.
     *
     * Zoom-ul pe rotiță pare firesc într-un editor audio, dar pe trackpad un
     * gest trimite zeci de evenimente, iar imaginea sare cu totul. Aici apropierea
     * se face cu butoane, în pași ficși, ca omul să știe mereu unde e.
     */
    const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        if (!peaks || durata <= 0) return;
        // Ciupitul pe trackpad (și Ctrl + rotița) vine tot ca rotiță, cu Ctrl apăsat:
        // apropie sau depărtează, ca oriunde altundeva pe Mac.
        if (e.ctrlKey) {
            zoom(e.deltaY < 0 ? 0.8 : 1.25);
            return;
        }
        const [v0, v1] = vedere;
        const span = v1 - v0;
        if (span >= durata) return;
        const d = ((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 400) * span;
        const s = Math.max(0, Math.min(durata - span, v0 + d));
        setVedere([s, s + span]);
    };

    /** Apropie sau depărtează în pași ficși, păstrând centrul. */
    const zoom = (factor: number) => {
        if (durata <= 0) return;
        const [v0, v1] = vedere;
        const span = v1 - v0;
        const centru = pozitie >= v0 && pozitie <= v1 ? pozitie : (v0 + v1) / 2;
        const nou = Math.max(2, Math.min(durata, span * factor));
        let s = centru - (centru - v0) * (nou / span);
        s = Math.max(0, Math.min(Math.max(0, durata - nou), s));
        setVedere([s, s + nou]);
    };

    const plimba = (fractie: number) => {
        const [v0, v1] = vedere;
        const span = v1 - v0;
        const s = Math.max(0, Math.min(durata - span, v0 + span * fractie));
        setVedere([s, s + span]);
    };

    const pePozitiaHartii = (clientX: number) => {
        const sec = timpLaX(clientX, hartaRef.current, [0, durata]);
        const span = vedere[1] - vedere[0];
        const s = Math.max(0, Math.min(Math.max(0, durata - span), sec - span / 2));
        setVedere([s, s + span]);
    };

    const hartaJos = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (durata <= 0) return;
        const sec = timpLaX(e.clientX, hartaRef.current, [0, durata]);
        // În dreptunghi, cât timp e mărit: îl muți. Altfel începi o alegere.
        const inDreptunghi = !totVizibil && sec >= vedere[0] && sec <= vedere[1];
        trageHartaRef.current = { fel: inDreptunghi ? 'muta' : 'alege', deLa: sec, xDeLa: e.clientX };
    };

    const hartaMiscare = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const tr = trageHartaRef.current;
        if (!tr) return;
        if (tr.fel === 'muta') { pePozitiaHartii(e.clientX); return; }
        if (Math.abs(e.clientX - tr.xDeLa) < 4) return;
        setAlegereHarta([tr.deLa, timpLaX(e.clientX, hartaRef.current, [0, durata])]);
    };

    const hartaSus = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const tr = trageHartaRef.current;
        trageHartaRef.current = null;
        if (!tr) return;
        if (tr.fel === 'alege') {
            const pana = timpLaX(e.clientX, hartaRef.current, [0, durata]);
            setAlegereHarta(null);
            if (Math.abs(e.clientX - tr.xDeLa) >= 4) {
                // Cel puțin 2 secunde: mai aproape de-atât unda nu mai spune nimic.
                let a = Math.min(tr.deLa, pana), b = Math.max(tr.deLa, pana);
                if (b - a < 2) { const m = (a + b) / 2; a = Math.max(0, m - 1); b = Math.min(durata, a + 2); }
                setVedere([a, b]);
            } else if (!totVizibil) {
                pePozitiaHartii(e.clientX);   // un clic simplu duce dreptunghiul acolo
            }
        }
    };

    const mmssms = (ms: number) =>
        `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}` +
        `.${String(Math.round(ms % 1000)).padStart(3, '0')}`;
    const mmssSec = (s: number) =>
        `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

    const totVizibil = durata > 0 && vedere[1] - vedere[0] >= durata - 0.01;

    return (
        // Se închide doar la un clic care a ÎNCEPUT pe fundal. O linie trasă peste
        // marginea undei, eliberată pe fundal, dă și ea un „clic" pe fundal — și
        // închidea meniul cu tot ce nu era salvat.
        <div className="modal-overlay"
            onMouseDown={e => { josPeFundalRef.current = e.target === e.currentTarget; }}
            onClick={e => { if (josPeFundalRef.current && e.target === e.currentTarget) onClose(); }}>
            <div className="modal-dialog admin-sync" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>{t('Administrare — sincronizare')}</h3>
                    <button className="modal-close" onClick={onClose}><X className="icon-sm" /></button>
                </div>
                <div className="modal-body">
                    <section className="sgroup">
                        <div className="sgroup-head">
                            <h4>{t('Când se schimbă slide-ul')}</h4>
                            <p>
                                {t('Valorile de mai jos se păstrează pe acest calculator și nu se resetează la actualizări. 3 secunde e doar punctul de plecare.')}
                            </p>
                        </div>
                        <div className="sstack">
                            <div className="field" style={{ maxWidth: 460 }}>
                                <label>{t('Cât mai stă titlul după ce pornește introducerea')}</label>
                                <div className="field-row">
                                    <input type="range" min="0" max="15" step="0.5"
                                        value={(settings.syncTitleDelayMs ?? 3000) / 1000}
                                        onChange={e => salveaza({
                                            syncTitleDelayMs: Math.round(parseFloat(e.target.value) * 1000),
                                        })} />
                                    <span className="badge-num">
                                        {((settings.syncTitleDelayMs ?? 3000) / 1000).toFixed(1)} s
                                    </span>
                                </div>
                            </div>
                            <div className="field" style={{ maxWidth: 460 }}>
                                <label>{t('Cu cât înainte de sfârșitul strofei apare următoarea')}</label>
                                <div className="field-row">
                                    <input type="range" min="0" max="8" step="0.5"
                                        value={(settings.syncLeadMs ?? 3000) / 1000}
                                        onChange={e => salveaza({
                                            syncLeadMs: Math.round(parseFloat(e.target.value) * 1000),
                                        })} />
                                    <span className="badge-num">
                                        {((settings.syncLeadMs ?? 3000) / 1000).toFixed(1)} s
                                    </span>
                                </div>
                            </div>
                            <p className="field-hint">
                                {t('La secțiunile scurte avansul scade singur la un sfert din durata lor, oricât ai pune aici — altfel textul ar dispărea cu o treime nescântată.')}
                            </p>
                        </div>
                    </section>

                    <section className="sgroup">
                        <div className="sgroup-head">
                            <h4>{t('Marcator')}</h4>
                            <p>
                                {t('Cu parola de marcator, marcajele pe care le salvezi pleacă în hangar. Acolo le aprobă cineva, iar apoi merg la toate bisericile. Fără ea, rămân doar pe acest calculator.')}
                            </p>
                        </div>
                        {marker?.loggedIn ? (
                            <div className="sstack">
                                <div className="field-row">
                                    <span className="field-hint" style={{ margin: 0 }}>
                                        {marker.expires
                                            ? t('Ești marcator pe acest calculator până la {d}.', {
                                                d: new Date(marker.expires * 1000).toLocaleDateString('ro-RO'),
                                            })
                                            : t('Ești marcator pe acest calculator.')}
                                    </span>
                                    <button className="btn-sm" onClick={() => void iesiMarcator()}>{t('Ieși')}</button>
                                </div>
                                <p className="field-hint">
                                    {t('Trimise în hangar: {a} · așteaptă internet: {b}', {
                                        a: marker.sent.length, b: marker.pending.length,
                                    })}
                                    {marker.refused.length > 0 && (
                                        <> · {t('refuzate: {lista}', {
                                            lista: marker.refused.map(r => `${r.n} (${r.error})`).join(', '),
                                        })}</>
                                    )}
                                </p>
                            </div>
                        ) : (
                            <div className="field">
                                <div className="field-row">
                                    <input type="password" placeholder={t('parola de marcator')}
                                        className="timer-text-input" style={{ maxWidth: 220 }}
                                        value={parolaMarcator}
                                        onChange={e => setParolaMarcator(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter') void intraMarcator(); }} />
                                    <button className="btn-sm" disabled={!parolaMarcator}
                                        onClick={() => void intraMarcator()}>{t('Intră')}</button>
                                </div>
                            </div>
                        )}
                        {mesajMarcator && <p className="field-hint">{mesajMarcator}</p>}
                    </section>

                    {lucru && lucru.length > 0 && (
                        <section className="sgroup">
                            <div className="sgroup-head">
                                <h4>{t('Cerute de noi — urgente')}</h4>
                                <p>{t('Începe cu imnurile de aici, în ordinea din listă. De ele depinde sincronizarea tuturor celorlalte.')}</p>
                            </div>
                            <div className="admin-filtru">
                                {([
                                    ['nefacute', t('Nefăcute de nimeni'), lucru.filter(i => i.installs === 0).length],
                                    ['nefacuteDeMine', t('Nefăcute de mine'), lucru.filter(i => i.mine === 0).length],
                                    ['toate', t('Toate'), lucru.length],
                                ] as const).map(([cheie, eticheta, cate]) => (
                                    <button key={cheie}
                                        className={`btn-sm ${filtruLucru === cheie ? 'on' : ''}`}
                                        onClick={() => setFiltruLucru(cheie)}>
                                        {eticheta} <span className="admin-filtru-numar">{cate}</span>
                                    </button>
                                ))}
                            </div>
                            <div className="admin-lucru">
                                {lucru.filter(i => filtruLucru === 'toate'
                                    || (filtruLucru === 'nefacute' ? i.installs === 0 : i.mine === 0)).map(i => {
                                    // `installs` numără și calculatorul ăsta, dacă a trimis.
                                    const altii = i.installs - (i.mine > 0 ? 1 : 0);
                                    return (
                                        <button key={`${i.n}${i.variant}`}
                                            className={`admin-lucru-imn ${i.mine > 0 ? 'facut' : ''} ${
                                                i.mine === 0 && altii > 0 ? 'altii' : ''} ${imnCurent === i.n ? 'acum' : ''}`}
                                            onClick={() => void incarca(i.n)}>
                                            <span className={`admin-lucru-prio ${i.priority}`}>
                                                {i.priority === 'calibrare' ? t('URGENT') : t('DE VERIFICAT')}
                                            </span>
                                            <strong>{i.n}{i.variant}</strong>
                                            <span className="admin-lucru-titlu">{titluri[i.n] ?? ''}</span>
                                            <span className="admin-lucru-stare">
                                                {i.mine > 0
                                                    ? (altii > 0
                                                        ? t('trimis de tine și de încă {n}', { n: altii })
                                                        : t('trimis de tine'))
                                                    : altii > 0
                                                        ? (altii === 1 ? t('făcut de altcineva') : t('făcut de alți {n}', { n: altii }))
                                                        : t('de făcut')}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    <section className="sgroup">
                        <div className="sgroup-head">
                            <h4>{t('Marcajele unui imn')}</h4>
                            <p>
                                {t('Tot ce ai de făcut:')} <strong>{t('asculți imnul și spui unde începe fiecare bucată')}</strong> — {t('nu unde vrei să se schimbe slide-ul. Care e strofă și care refren scrie programul singur, din carte. Textul apare pe ecran mai devreme cu atât cât ai reglat mai sus.')}
                            </p>
                            <ol className="admin-pasi">
                                <li><strong>{t('Întâi preludiul:')}</strong> {t('apeși Enter în clipa în care începe cântarea. Dacă imnul începe direct cu cântarea, apeși „Fără preludiu".')}</li>
                                <li><strong>{t('Apoi fiecare strofă și refren:')}</strong> {t('apeși Enter în clipa în care începe. Sus scrie mereu ce urmează.')}</li>
                                <li><strong>{t('La sfârșit:')}</strong> {t('linia de final se pune singură la capătul înregistrării, după ce marchezi începutul ultimei strofe.')}</li>
                                <li><strong>{t('Dacă pianul se oprește înainte de sfârșitul textului,')}</strong> {t('marchezi doar cât cântă pianul.')}</li>
                                <li><strong>{t('Salvezi.')}</strong> {t('Imnul merge apoi singur pe acest calculator: îl încerci apăsând „Proiectează cu acompaniament sincronizat".')}</li>
                            </ol>
                        </div>
                        <div className="field">
                            <div className="field-row">
                                <input type="text" placeholder={t('număr imn, ex. 255')}
                                    className="timer-text-input"
                                    value={numar} style={{ maxWidth: 140 }}
                                    onChange={e => setNumar(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') void incarca(); }} />
                                <button className="btn-sm" disabled={ocupat} onClick={() => void incarca()}>
                                    {ocupat ? t('Se citește…') : t('Arată')}
                                </button>
                            </div>
                            {stare && <p className="field-hint">{stare}</p>}
                        </div>

                        {peaks && (
                            <>
                                {/* Rândul de lucru: ce se cere acum, și butonul cu care se face. */}
                                <div className="admin-pas">
                                    <div className="admin-pas-stanga">
                                        <button className="btn-mare" onClick={redaPauza}>
                                            {reda ? `⏸  ${t('Pauză')}` : `▶  ${t('Ascultă')}`}
                                            <span className="kbd">Space</span>
                                        </button>
                                        <button className="btn-sm" onClick={laInceput} title={t('De la început')}>⏮</button>
                                        <span className="admin-timp tabular">
                                            {mmssSec(pozitie)} / {mmssSec(durata)}
                                        </span>
                                        {/* Lângă butoanele de lucru, unde se uită omul — nu jos, lângă
                                            zoom, unde nu-l găsea nimeni (decizia ownerului, 2026-11-07). */}
                                        <button className={`btn-mare ${modificat ? 'salveaza' : ''}`}
                                            onMouseDown={e => e.preventDefault()}
                                            onClick={() => void salveazaMarcaje()}
                                            disabled={!modificat || imnCurent == null}>
                                            {modificat ? t('Salvează') : t('Salvat')}
                                        </button>
                                        <button className="btn-sm" onMouseDown={e => e.preventDefault()}
                                            onClick={() => void exporta()}>{t('Exportă tot')}</button>
                                    </div>
                                    <div className="admin-pas-dreapta">
                                        {cerePreludiu ? (
                                            <>
                                                <div className="admin-cere">
                                                    {t('Acum marchezi:')} <strong>{t('sfârșitul preludiului')}</strong>
                                                    <span className="admin-text"> — {t('clipa în care începe cântarea')}</span>
                                                    {lipsestePreludiul && (marks?.length ?? 0) > 0 && (
                                                        <div className="admin-text">
                                                            {t('Strofele au marcaje de dinainte, fără preludiu; rămân cum sunt, le verifici după.')}
                                                        </div>
                                                    )}
                                                </div>
                                                <button className="btn-mare accent"
                                                    onClick={lipsestePreludiul ? punePreludiulAici : marcheazaAici}>
                                                    {t('Aici începe cântarea')} <span className="kbd">Enter</span>
                                                </button>
                                                <button className="btn-sm" onClick={faraPreludiu}>{t('Fără preludiu')}</button>
                                            </>
                                        ) : maiSunt ? (
                                            <>
                                                {urmatorulIndex + 1 < sectiuni.length ? (
                                                    <>
                                                        <div className="admin-cere">
                                                            {t('Acum marchezi începutul:')} <strong>{numeSectiune(urmatorulIndex + 1)}</strong>
                                                            <span className="admin-text"> „{primulRand(urmatorulIndex + 1)}…"</span>
                                                        </div>
                                                        <button className="btn-mare accent" onClick={marcheazaAici}>
                                                            {t('Aici începe')} <span className="kbd">Enter</span>
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="admin-cere">
                                                            {t('Acum marchezi:')} <strong>{t('sfârșitul cântării')}</strong>
                                                            <span className="admin-text"> — {t('după ultimul vers, „{rand}…"', {
                                                                rand: (sectiuni[urmatorulIndex]?.text.split('\n').filter(Boolean).pop() ?? '').slice(0, 60),
                                                            })}</span>
                                                        </div>
                                                        <button className="btn-mare accent" onClick={marcheazaAici}>
                                                            {t('Aici s-a terminat')} <span className="kbd">Enter</span>
                                                        </button>
                                                    </>
                                                )}
                                            </>
                                        ) : (
                                            <div className="admin-cere gata">
                                                {sectiuni.length === 0
                                                    ? t('Imnul nu e în carte, deci nu știu câte bucăți are. Marchează cu Enter, în ordine.')
                                                    : t('Toate cele {n} bucăți sunt marcate. Ascultă-le pe rând și salvează.', { n: sectiuni.length })}
                                                {sectiuni.length > 0 && (
                                                    <div className="admin-text">
                                                        {t('O trecere e greșită? Ascultă și apasă pe butonul ei de mai jos (sau Enter, pentru cea galbenă) exact când o auzi.')}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {dinCalcul && (
                                    <div className="admin-cere atentie">
                                        {t('Liniile vin din calcul, nu de la un om. Ascultă imnul, mută cu butoanele de trecere ce nu se potrivește, apoi salvează.')}
                                    </div>
                                )}

                                {sectiuni.length > 0 && (
                                    <div className="admin-progres">
                                        <span
                                            className={`admin-bul ${cuPreludiu && (marks?.length ?? 0) > 0 ? 'gata' : ''} ${cerePreludiu ? 'acum' : ''}`}
                                            title={t('preludiul')}>
                                            P
                                        </span>
                                        {sectiuni.map((s, i) => (
                                            <span key={i}
                                                className={`admin-bul ${i < slideuriMarcate ? 'gata' : ''} ${
                                                    !cerePreludiu && i === urmatorulIndex ? 'acum' : ''}`}
                                                title={`${numeSectiune(i)} — ${primulRand(i)}`}>
                                                {s.type === 'refren' ? 'R' : 'S'}
                                            </span>
                                        ))}
                                        <span className="admin-progres-text">
                                            {cuPreludiu
                                                ? t('preludiu + {ok} din {total}', { ok: slideuriMarcate, total: sectiuni.length })
                                                : t('{ok} din {total}, fără preludiu', { ok: slideuriMarcate, total: sectiuni.length })}
                                        </span>
                                    </div>
                                )}

                                {marks && marks.length > 0 && (
                                    <div className="admin-treceri">
                                        {marks.map(([slide, sfarsit], i) => {
                                            const stareTrecere = i === trecereTinta ? 'tinta'
                                                : sfarsit < pozitie * 1000 ? 'trecut' : 'viitor';
                                            return (
                                                <div key={i}
                                                    className={`admin-trecere ${stareTrecere} ${i === selectat ? 'ales' : ''}`}>
                                                    {/* mousedown fără focus: Space de după clic
                                                        trebuie să rămână al ascultării. */}
                                                    <button className="admin-trecere-muta"
                                                        onMouseDown={e => e.preventDefault()}
                                                        onClick={() => mutaTrecereAici(i)}
                                                        title={t('Mută trecerea acolo unde e ascultarea acum')}>
                                                        <span className="admin-trecere-nume">{numeLinie(slide)}</span>
                                                        <span className="admin-trecere-timp tabular">
                                                            {mmssSec(sfarsit / 1000)}.{Math.floor((sfarsit % 1000) / 100)}
                                                        </span>
                                                    </button>
                                                    <button className="admin-trecere-asculta"
                                                        onMouseDown={e => e.preventDefault()}
                                                        onClick={() => { setSelectat(i); asculta(sfarsit); }}
                                                        title={t('Ascultă trecerea, de la 3 secunde înainte')}>
                                                        ▶
                                                    </button>
                                                </div>
                                            );
                                        })}
                                        {areIstoric && (
                                            <button className="btn-sm" onMouseDown={e => e.preventDefault()}
                                                onClick={anuleazaMutarea} title="⌘Z">
                                                ↶ {t('Anulează ultima mutare')}
                                            </button>
                                        )}
                                        {mesajTrecere && <p className="field-hint admin-trecere-mesaj">{mesajTrecere}</p>}
                                    </div>
                                )}

                                {seCantaAcum !== null && (
                                    <div className="admin-versuri">
                                        <div className="admin-versuri-alt">
                                            {seCantaAcum >= 0 && (
                                                <>
                                                    <span className="admin-versuri-eticheta">
                                                        {seCantaAcum === 0 ? t('preludiul') : numeSectiune(seCantaAcum - 1)}
                                                    </span>
                                                    {seCantaAcum > 0 && <span>{primulRand(seCantaAcum - 1)}…</span>}
                                                </>
                                            )}
                                        </div>
                                        <div className="admin-versuri-acum">
                                            <span className="admin-versuri-eticheta">
                                                {seCantaAcum === -1 ? t('preludiul') : numeSectiune(seCantaAcum)}
                                            </span>
                                            <div className="admin-versuri-text">
                                                {seCantaAcum === -1
                                                    ? t('doar pianul — cântarea începe cu:') + ` „${primulRand(0)}…"`
                                                    : sectiuni[seCantaAcum].text}
                                            </div>
                                        </div>
                                        <div className="admin-versuri-alt">
                                            {seCantaAcum + 1 < sectiuni.length && (
                                                <>
                                                    <span className="admin-versuri-eticheta">{numeSectiune(seCantaAcum + 1)}</span>
                                                    <span>{primulRand(seCantaAcum + 1)}…</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}

                                <div className="admin-bar">
                                    <span className="admin-eticheta">{t('Vedere:')}</span>
                                    <button className="btn-sm" onClick={() => plimba(-0.5)}
                                        disabled={totVizibil} title={t('Înapoi')}>◀</button>
                                    <button className="btn-sm" onClick={() => plimba(0.5)}
                                        disabled={totVizibil} title={t('Înainte')}>▶</button>
                                    <button className="btn-sm" onClick={() => zoom(0.5)}
                                        title={t('Vezi o bucată mai mică, mai în detaliu')}>{t('mai aproape')}</button>
                                    <button className="btn-sm" onClick={() => zoom(2)}
                                        disabled={totVizibil} title={t('Vezi o bucată mai mare')}>{t('mai departe')}</button>
                                    <button className="btn-sm" onClick={() => setVedere([0, durata])}
                                        disabled={totVizibil}>{t('tot imnul')}</button>
                                    <span className="admin-eticheta">
                                        {totVizibil
                                            ? t('vezi tot imnul ({d})', { d: mmssSec(durata) })
                                            : t('vezi {a} – {b} din {d}', { a: mmssSec(vedere[0]), b: mmssSec(vedere[1]), d: mmssSec(durata) })}
                                    </span>
                                </div>

                                <div className="admin-wave-loc">
                                    <canvas ref={canvasRef} width={1400} height={200}
                                        className="admin-wave"
                                        onMouseDown={onMouseDown}
                                        onWheel={onWheel} />
                                    {/* Cine a mărit unda și n-o mai găsește întreagă: ieșirea stă
                                        pe ea, nu printre butoanele mici de deasupra. */}
                                    {!totVizibil && (
                                        <button className="admin-wave-tot" onClick={() => setVedere([0, durata])}>
                                            ↔ {t('Arată tot imnul')}
                                        </button>
                                    )}
                                </div>

                                <canvas ref={hartaRef} width={1400} height={38}
                                    className="admin-harta"
                                    title={t('Tot imnul. Trage peste o bucată ca s-o mărești; dublu clic: tot imnul.')}
                                    onMouseDown={hartaJos}
                                    onMouseMove={hartaMiscare}
                                    onMouseUp={hartaSus}
                                    onMouseLeave={() => { trageHartaRef.current = null; setAlegereHarta(null); }}
                                    onDoubleClick={() => setVedere([0, durata])} />
                                <p className="field-hint admin-harta-ajutor">
                                    {t('Bara de jos e tot imnul:')} <strong>{t('trage peste o bucată')}</strong> {t('ca s-o mărești,')}
                                    {' '}<strong>{t('dublu clic')}</strong> {t('ca să vezi iar tot imnul.')}
                                </p>
                            </>
                        )}

                        {marks && selectat !== null && marks[selectat] && (
                            <div className="admin-sel">
                                <strong>{numeLinie(marks[selectat][0])}</strong>
                                <span className="tabular">{mmssms(marks[selectat][1])}</span>
                                <button className="btn-sm" onClick={() => mutaCu(selectat, -PAS_MARE)}>{t('← mai devreme')}</button>
                                <button className="btn-sm" onClick={() => mutaCu(selectat, PAS_MARE)}>{t('mai târziu →')}</button>
                                <button className="btn-sm" onClick={() => asculta(marks[selectat][1])}>{t('ascultă aici')}</button>
                                <button className="btn-sm danger" onClick={() => sterge(selectat)}>{t('șterge linia')}</button>
                                <span className="admin-text">
                                    {t('pași de 0,1 s — cu tastele ← → mută cu 10 ms')}
                                </span>
                            </div>
                        )}

                        {peaks && (
                            <p className="field-hint">
                                {t('Pe undă:')} <strong>{t('clic')}</strong> {t('mută ascultarea acolo,')}
                                <strong> {t('tragi de o linie')}</strong> {t('ca s-o muți,')} <strong>{t('rotița')}</strong> {t('plimbă înainte și înapoi,')}
                                <strong> {t('ciupitul pe trackpad')}</strong> {t('apropie și depărtează. Linia mutată se așază singură în cea mai liniștită clipă din apropiere, deci nu trebuie să nimerești la milisecundă.')}
                            </p>
                        )}
                        <audio ref={audioRef} style={{ display: 'none' }}
                            onPlay={() => setReda(true)} onPause={() => setReda(false)} />
                    </section>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Context Menu
// ═════════════════════════════════════════════════════════════════════════════

function ContextMenu({
    x, y, hymn, categories, onEdit, onDelete, onChangeCategory,
}: {
    x: number;
    y: number;
    hymn: Hymn;
    categories: Category[];
    onClose: () => void;
    onEdit: () => void;
    onDelete: () => void;
    onChangeCategory: (catId?: number) => void;
}) {
    const t = useT();
    const [showCategories, setShowCategories] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    // Adjust position if menu goes off-screen
    const style: React.CSSProperties = {
        position: 'fixed',
        left: Math.min(x, window.innerWidth - 220),
        top: Math.min(y, window.innerHeight - 250),
        zIndex: 1000,
    };

    return (
        <div className="context-menu" style={style} ref={menuRef} onClick={e => e.stopPropagation()}>
            <div className="context-menu-header">
                <span className="context-hymn-num">{hymn.number}</span>
                <span className="context-hymn-title">{hymn.title}</span>
            </div>
            <button className="context-item" onClick={onEdit}>
                <Edit3 className="icon-xs" /> {t('Editează')}
            </button>
            <button className="context-item" onClick={() => setShowCategories(!showCategories)}>
                <FolderOpen className="icon-xs" /> {t('Schimbă categoria')}
                <ChevronRight className="icon-xs ml-auto" />
            </button>
            {showCategories && (
                <div className="context-submenu">
                    {categories.map(cat => (
                        <button
                            key={cat.id}
                            className={`context-subitem ${hymn.category_id === cat.id ? 'active' : ''}`}
                            onClick={() => onChangeCategory(cat.id)}
                        >
                            {cat.name}
                        </button>
                    ))}
                </div>
            )}
            <div className="context-divider" />
            <button className="context-item danger" onClick={onDelete}>
                <Trash2 className="icon-xs" /> {t('Șterge')}
            </button>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Hymn Editor Modal (Add / Edit)
// ═════════════════════════════════════════════════════════════════════════════

function HymnEditorModal({
    editor, onClose, onSave,
}: {
    editor: {
        mode: 'add' | 'edit';
        hymnId?: number;
        number: string;
        title: string;
        sections: { type: 'strofa' | 'refren'; text: string }[];
        categoryId?: number;
    };
    onClose: () => void;
    onSave: () => void;
}) {
    const t = useT();
    const [number, setNumber] = useState(editor.number);
    const [title, setTitle] = useState(editor.title);
    const [sections, setSections] = useState(editor.sections.length > 0
        ? editor.sections
        : [{ type: 'strofa' as const, text: '' }]);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    // Imnul care ocupă deja numărul scris, verificat la fiecare tastă: nimic nu se
    // salvează peste un imn existent din aceeași colecție.
    const [numberTaken, setNumberTaken] = useState<string | null>(null);

    useEffect(() => {
        if (editor.mode !== 'add' || editor.number) return;
        window.electron.db.nextHymnNumber().then(n => setNumber(cur => cur || n)).catch(() => { });
    }, [editor.mode, editor.number]);

    useEffect(() => {
        if (!number.trim()) { setNumberTaken(null); return; }
        let viu = true;
        const tm = setTimeout(() => {
            window.electron.db.hymnOnNumber(number, editor.categoryId ?? null, editor.hymnId)
                .then(h => { if (viu) setNumberTaken(h ? h.title : null); })
                .catch(() => { });
        }, 150);
        return () => { viu = false; clearTimeout(tm); };
    }, [number, editor.categoryId, editor.hymnId]);
    // Închidem pe click pe fundal DOAR dacă apăsarea a început tot pe fundal.
    // Altfel, o selecție de text cu mouse-ul (mousedown în textarea, mouseup pe
    // fundal) genera un „click" pe overlay și închidea editorul, pierzând tot.
    const overlayMouseDownOnSelf = useRef(false);

    const addSection = (type: 'strofa' | 'refren') => {
        setSections([...sections, { type, text: '' }]);
    };

    const updateSection = (idx: number, field: 'type' | 'text', value: string) => {
        const updated = [...sections];
        if (field === 'type') updated[idx] = { ...updated[idx], type: value as 'strofa' | 'refren' };
        else updated[idx] = { ...updated[idx], text: value };
        setSections(updated);
    };

    const removeSection = (idx: number) => {
        if (sections.length <= 1) return;
        setSections(sections.filter((_, i) => i !== idx));
    };

    const moveSection = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= sections.length) return;
        const updated = [...sections];
        [updated[idx], updated[target]] = [updated[target], updated[idx]];
        setSections(updated);
    };

    const handleSave = async () => {
        setError('');
        if (!number.trim()) { setError(t('Numărul este obligatoriu.')); return; }
        if (numberTaken !== null) { setError(t('Numărul {num} e deja ocupat de «{title}». Alege alt număr.', { num: number.trim(), title: numberTaken })); return; }
        if (!title.trim()) { setError(t('Titlul este obligatoriu.')); return; }
        const validSections = sections.filter(s => s.text.trim());
        if (validSections.length === 0) { setError(t('Adaugă cel puțin o secțiune cu text.')); return; }

        setSaving(true);
        try {
            if (editor.mode === 'add') {
                await window.electron.db.createHymnWithSections({
                    number: number.trim(),
                    title: title.trim(),
                    categoryId: editor.categoryId,
                    sections: validSections,
                });
            } else if (editor.hymnId) {
                await window.electron.db.updateHymnWithSections(editor.hymnId, {
                    number: number.trim(),
                    title: title.trim(),
                    sections: validSections,
                });
            }
            showToast(t('Imn salvat: {num} — {title}', { num: number.trim(), title: title.trim() }));
            onSave();
        } catch (err) {
            setError((err as Error)?.message ?? t('Eroare la salvare'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="modal-overlay"
            onMouseDown={e => { overlayMouseDownOnSelf.current = e.target === e.currentTarget; }}
            onClick={e => {
                if (e.target === e.currentTarget && overlayMouseDownOnSelf.current) onClose();
                overlayMouseDownOnSelf.current = false;
            }}
        >
            <div className="modal-dialog modal-wide">
                <div className="modal-header">
                    <h3>{editor.mode === 'add' ? t('Adaugă Imn') : t('Editează Imn')}</h3>
                    <button className="modal-close" onClick={onClose}><X className="icon-sm" /></button>
                </div>
                <div className="modal-body">
                    <div className="hymn-editor">
                        {editor.mode === 'add' && (
                            <div className="field">
                                <button
                                    className="btn-sm"
                                    disabled={importing}
                                    onClick={async () => {
                                        setError('');
                                        const file = await window.electron.presentation.pickFile();
                                        if (!file) return;
                                        setImporting(true);
                                        try {
                                            const res = await window.electron.presentation.parseHymn(file);
                                            if (res.ok) {
                                                // precompletăm — userul revizuiește/corectează,
                                                // imnul se salvează DOAR la „Salvează"
                                                setNumber(res.data.number || '');
                                                setTitle(res.data.title || '');
                                                if (res.data.sections.length > 0) setSections(res.data.sections);
                                            } else {
                                                setError(res.error);
                                            }
                                        } finally {
                                            setImporting(false);
                                        }
                                    }}
                                >
                                    {importing ? t('Se citește prezentarea...') : t('Din PowerPoint... (precompletează din .ppt/.pptx)')}
                                </button>
                            </div>
                        )}
                        <div className="editor-row">
                            <div className="field">
                                <label>{t('Număr')}</label>
                                <input
                                    type="text"
                                    className="editor-input"
                                    value={number}
                                    onChange={e => setNumber(e.target.value)}
                                    placeholder="001"
                                    aria-invalid={numberTaken !== null}
                                />
                                {numberTaken !== null && (
                                    <div className="editor-error">{t('Ocupat: «{title}»', { title: numberTaken })}</div>
                                )}
                            </div>
                            <div className="field" style={{ flex: 1 }}>
                                <label>{t('Titlu')}</label>
                                <input
                                    type="text"
                                    className="editor-input"
                                    value={title}
                                    onChange={e => setTitle(e.target.value)}
                                    placeholder={t('Titlul imnului...')}
                                />
                            </div>
                        </div>

                        <div className="editor-sections-label">{t('Secțiuni')}</div>
                        {sections.map((sec, i) => (
                            <div key={i} className="editor-section">
                                <div className="editor-section-header">
                                    <select
                                        value={sec.type}
                                        onChange={e => updateSection(i, 'type', e.target.value)}
                                        className="editor-select"
                                    >
                                        <option value="strofa">{t('Strofa')}</option>
                                        <option value="refren">{t('Refren')}</option>
                                    </select>
                                    <div className="editor-section-actions">
                                        <button
                                            className="btn-sm"
                                            onClick={() => moveSection(i, -1)}
                                            disabled={i === 0}
                                            title={t('Mută mai sus')}
                                            aria-label={t('Mută mai sus')}
                                        >
                                            <ChevronUp className="icon-xs" />
                                        </button>
                                        <button
                                            className="btn-sm"
                                            onClick={() => moveSection(i, 1)}
                                            disabled={i === sections.length - 1}
                                            title={t('Mută mai jos')}
                                            aria-label={t('Mută mai jos')}
                                        >
                                            <ChevronDown className="icon-xs" />
                                        </button>
                                        <button
                                            className="btn-sm danger"
                                            onClick={() => removeSection(i)}
                                            disabled={sections.length <= 1}
                                            title={t('Șterge secțiunea')}
                                            aria-label={t('Șterge secțiunea')}
                                        >
                                            <X className="icon-xs" />
                                        </button>
                                    </div>
                                </div>
                                <textarea
                                    className="editor-textarea"
                                    value={sec.text}
                                    onChange={e => updateSection(i, 'text', e.target.value)}
                                    placeholder={t('Textul secțiunii...')}
                                    rows={4}
                                />
                            </div>
                        ))}

                        <div className="editor-add-btns">
                            <button className="btn-sm" onClick={() => addSection('strofa')}>
                                <Plus className="icon-xs" /> {t('Strofa')}
                            </button>
                            <button className="btn-sm" onClick={() => addSection('refren')}>
                                <Plus className="icon-xs" /> {t('Refren')}
                            </button>
                        </div>
                        <p className="field-hint">
                            {t('O strofă prea lungă pentru ecran se poate împărți: pune un rând cu „---” unde vrei să treacă pe ecranul următor.')}
                        </p>

                        {error && <div className="editor-error">{error}</div>}

                        <div className="editor-actions">
                            <button className="btn-project" onClick={handleSave} disabled={saving || numberTaken !== null}>
                                {saving ? t('Se salvează...') : t('Salvează')}
                            </button>
                            <button className="btn-clear" onClick={onClose}>{t('Anulează')}</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Password Modal
// ═════════════════════════════════════════════════════════════════════════════

// Buton + text scurt de recuperare a parolei, afișat în TOATE prompturile care
// cer parola existentă (gate de acțiune + schimbare). Recuperarea cere oricum un
// cod telefonic de la autori, deci e benign să fie mereu vizibil.
function ForgotPasswordHint({ onForgot }: { onForgot: () => void }) {
    const t = useT();
    return (
        <div className="forgot-hint">
            <button type="button" className="btn-link-forgot" onClick={onForgot}>
                {t('Am uitat parola')}
            </button>
            <span className="forgot-hint-text">
                {t('O poți reseta acum, cu un cod primit telefonic de la autori.')}
            </span>
        </div>
    );
}

function PasswordModal({
    title, onSuccess, onCancel, onForgot,
}: {
    title: string;
    onSuccess: () => void;
    onCancel: () => void;
    onForgot: () => void;
}) {
    const t = useT();
    const [pw, setPw] = useState('');
    const [error, setError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useReliableAutofocus(inputRef);

    // verificarea durează o clipă: un al doilea Enter nu repetă acțiunea
    const busy = useRef(false);
    const handleSubmit = async () => {
        if (busy.current) return;
        busy.current = true;
        const ok = await window.electron.adminPassword.check(pw);
        busy.current = false;
        if (ok) {
            onSuccess();
        } else {
            setError(t('Parolă incorectă'));
            setPw('');
        }
    };

    return (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onCancel(); }}>
            <div className="modal-dialog modal-sm">
                <div className="modal-header">
                    <h3><Lock className="icon-sm" style={{ display: 'inline', marginRight: 6, verticalAlign: 'middle' }} />{title}</h3>
                    <button className="modal-close" onClick={onCancel}><X className="icon-sm" /></button>
                </div>
                <div className="modal-body">
                    <div className="field">
                        <label>{t('Introduceți parola de admin:')}</label>
                        <input
                            ref={inputRef}
                            type="password"
                            className="editor-input"
                            value={pw}
                            onChange={e => { setPw(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') handleSubmit(); }}
                            placeholder={t('Parola...')}
                        />
                    </div>
                    {error && <div className="editor-error">{error}</div>}
                    <ForgotPasswordHint onForgot={onForgot} />
                    <div className="editor-actions" style={{ marginTop: 12 }}>
                        <button className="btn-project" onClick={handleSubmit}>{t('Confirmă')}</button>
                        <button className="btn-clear" onClick={onCancel}>{t('Anulează')}</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Exemplele previzualizării: text real din baza de date (Imnuri Creștine 1, Ioan 3:16).
const PREVIZ_IMN: ProjectionSlideData = {
    sections: [
        { id: 0, hymn_id: 0, order_index: 0, type: 'strofa', text: 'Plecați-vă lui Dumnezeu,\nPopoare-oriunde vă găsiți;\nEl ni L-a dat pe Fiul Său,\nCunoașteți-L și Îi serviți!' },
        { id: 0, hymn_id: 0, order_index: 1, type: 'strofa', text: 'Veniți ‘nainte-I mulțumind!\nEl ne-a făcut, nu singuri, noi\nȘi, când umblam noi rătăcind,\nLa turma Lui ne-aduse-apoi.' },
    ],
    currentIndex: 0,
    hymnTitle: 'Plecați-vă lui Dumnezeu',
    hymnNumber: '1',
    contentType: 'hymn',
};
const PREVIZ_VERSET: ProjectionSlideData = {
    sections: [{ id: 0, hymn_id: 0, order_index: 0, type: 'strofa', text: 'Fiindcă atât de mult a iubit Dumnezeu lumea, că a dat pe singurul Lui Fiu, pentru ca oricine crede în El să nu piară, ci să aibă viața veșnică.' }],
    currentIndex: 0,
    hymnTitle: 'Ioan 3',
    hymnNumber: '',
    contentType: 'bible',
    bibleRef: 'Ioan 3:16',
};

/**
 * Cum arată pe ecranul mare: chiar pagina de proiecție, la mărimea ecranului ales,
 * micșorată într-un iframe (`projectionPreview.ts`). Primește setările de acum, deci
 * se schimbă pe loc la culori, fonturi, mărime și fundal.
 */
function PrevizualizareProiectie({ settings }: { settings: AppSettings }) {
    const t = useT();
    const [fel, setFel] = useState<'imn' | 'verset'>('imn');
    const [ecran, setEcran] = useState({ w: 1920, h: 1080 });
    const [gata, setGata] = useState(false);
    const frameRef = useRef<HTMLIFrameElement>(null);
    const LATIME = 360;

    useEffect(() => {
        // Fereastra de proiecție are mărimea ecranului în pixeli logici: un ecran 4K
        // merge de obicei la 200%, deci se socotește la jumătate.
        window.electron.screen.getDisplays().then(l => {
            const a = l.ecrane.find(e => e.ales);
            if (a && a.width > 0 && a.height > 0) {
                const f = a.width > 2560 ? 2 : 1;
                setEcran({ w: Math.round(a.width / f), h: Math.round(a.height / f) });
            }
        }).catch(() => { });
        const onMesaj = (e: MessageEvent) => {
            if (e.source === frameRef.current?.contentWindow && e.data?.tip === MESAJ_PREVIZUALIZARE_GATA) setGata(true);
        };
        window.addEventListener('message', onMesaj);
        return () => window.removeEventListener('message', onMesaj);
    }, []);

    useEffect(() => {
        const m: MesajPrevizualizare = { tip: MESAJ_PREVIZUALIZARE, setari: settings, slide: fel === 'imn' ? PREVIZ_IMN : PREVIZ_VERSET };
        frameRef.current?.contentWindow?.postMessage(m, '*');
    }, [settings, fel, gata]);

    const scara = LATIME / ecran.w;
    const src = `${window.location.href.split(/[?#]/)[0]}?mode=preview`;
    return (
        <div className="spreview-sticky">
            <section className="scard spreview">
                <div className="spreview-box" style={{ width: LATIME, height: Math.round(ecran.h * scara) }}>
                    <iframe ref={frameRef} src={src} title={t('Cum arată pe ecranul mare')} tabIndex={-1} aria-hidden="true"
                        style={{ width: ecran.w, height: ecran.h, transform: `scale(${scara})` }} />
                </div>
                <div className="spreview-side">
                    <h3>{t('Cum arată pe ecranul mare')}</h3>
                    <p>{t('Se schimbă pe loc când modifici ceva mai jos.')}</p>
                    <div className="sseg">
                        <button className={fel === 'imn' ? 'on' : ''} onClick={() => setFel('imn')}>{t('Imn')}</button>
                        <button className={fel === 'verset' ? 'on' : ''} onClick={() => setFel('verset')}>{t('Verset')}</button>
                    </div>
                </div>
            </section>
        </div>
    );
}

/**
 * Bara cu taste de jos: doar tastele care merg acum, după fila deschisă și după ce
 * e pe ecranul mare. Tastele sunt cele din Ajutor; bara doar le arată.
 */
function KeyBar({ tab, projecting, liveKind, preparedWaiting, videoLoaded, onHelp }: {
    tab: Tab;
    projecting: boolean;
    liveKind: 'hymn' | 'bible' | null;
    preparedWaiting: boolean;
    videoLoaded: boolean;
    onHelp: () => void;
}) {
    const t = useT();
    const sp = t('Spațiu');
    // Fiecare text spune ce se întâmplă când apeși, în cuvintele operatorului, nu ale programului.
    const stinge: [string[], string] = [['Esc'], t('oprește proiecția')];
    const enterDublu: [string[], string] = [['Enter'], t('primul pregătește, al 2-lea afișează pe ecran')];
    let taste: [string[], string][];
    if (tab === 'video') {
        taste = videoLoaded
            ? [[[sp], t('pornește / pauză')], [['←', '→'], t('sari 5 secunde (cu Shift 30)')], [['↑', '↓'], t('mai tare / mai încet')], [['M'], t('fără sunet')]]
            : [];
        if (projecting) taste.push(stinge);
    } else if (tab === 'timer') {
        taste = projecting ? [stinge] : [];
    } else if (tab === 'mesaj') {
        taste = projecting ? [[['←', '→'], t('slide-ul anterior / următor')], stinge] : [];
    } else if (projecting) {
        const biblie = liveKind === 'bible';
        taste = [
            [['→', sp], biblie ? t('versetul următor') : t('strofa următoare')],
            [['←'], biblie ? t('versetul anterior') : t('strofa anterioară')],
            [['+', '−'], t('text mai mare / mai mic')],
        ];
        if (preparedWaiting) taste.push([['Enter'], t('afișează ce ai pregătit')]);
        taste.push(stinge);
    } else if (tab === 'biblia') {
        taste = [[['/'], t('caută')], [['↑', '↓'], t('alege versetul')], enterDublu];
    } else {
        taste = [[['/'], t('caută')], [['↑', '↓'], t('alege imnul')], enterDublu, [['A'], t('pornește acompaniamentul')]];
    }
    return (
        <div className="key-bar">
            <span className={`key-bar-state ${projecting ? 'live' : ''}`}>
                {projecting && <span className="key-bar-dot" />}
                {projecting ? t('În proiecție') : t('Nimic pe ecran')}
            </span>
            <div className="key-bar-items">
                {taste.map(([k, text]) => (
                    <span key={text} className="key-bar-item">
                        {k.map(x => <kbd key={x}>{x}</kbd>)} {text}
                    </span>
                ))}
            </div>
            <button className="key-bar-help" onClick={onHelp}>{t('Toate tastele în Ajutor')}</button>
        </div>
    );
}

/** Ce a adus fișierul de setări și ce lipsește pe calculatorul ăsta. */
function SetariIncarcateModal({ rezultat, onFundal, onClose }: {
    rezultat: SettingsImportResult;
    onFundal: () => void;
    onClose: () => void;
}) {
    const t = useT();
    useEffect(() => {
        // Captură: Esc închide doar fereastra asta, nu și Setările de sub ea.
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' && e.key !== 'Enter') return;
            e.preventDefault();
            e.stopPropagation();
            onClose();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [onClose]);

    const grupe: Record<string, string> = {
        culori: t('Culorile, fonturile și mărimea textului'),
        fundal: t('Fundalul general'),
        fundalImnuri: t('Fundalul de la Imnuri'),
        fundalBiblia: t('Fundalul de la Biblie'),
        interfata: t('Tema, limba și mărimea ferestrei'),
        acompaniament: t('Volumul și sincronizarea acompaniamentului'),
        biserica: t('Datele bisericii'),
    };
    const unde: Record<string, string> = {
        fundal: t('Fundalul general a rămas cel de până acum.'),
        fundalImnuri: t('Fundalul de la Imnuri a rămas cel de până acum.'),
        fundalBiblia: t('Fundalul de la Biblie a rămas cel de până acum.'),
    };

    return (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="modal-dialog modal-sm setari-incarcate" role="dialog" aria-label={t('Setările au fost încărcate')}>
                {'eroare' in rezultat ? (
                    <div className="modal-body">
                        <h3>{t('Fișierul nu a putut fi încărcat')}</h3>
                        <p>{rezultat.eroare === 'versiune-noua'
                            ? t('Fișierul a fost făcut cu o versiune mai nouă a aplicației. Actualizați aplicația, apoi încercați din nou.')
                            : t('Fișierul ales nu e o copie a setărilor AdventShow. Nu s-a schimbat nimic.')}</p>
                        <div className="setari-incarcate-actiuni">
                            <button className="sbtn sbtn-primary" onClick={onClose}>{t('Bine')}</button>
                        </div>
                    </div>
                ) : (
                    <div className="modal-body">
                        <h3>{t('Setările au fost încărcate')}</h3>
                        <p className="setari-incarcate-sursa">{t('Din fișierul „{fisier}”', { fisier: rezultat.fisier })}</p>
                        <ul className="setari-incarcate-lista">
                            {rezultat.grupe.map(g => <li key={g}><Check className="icon-xs" /> {grupe[g]}</li>)}
                        </ul>
                        {rezultat.lipsa.map((l, i) => (
                            <div key={i} className="setari-incarcate-lipsa">
                                {t('Lipsește pe acest calculator „{fisier}”.', { fisier: l.fisier })} {unde[l.unde]}
                            </div>
                        ))}
                        <p className="setari-incarcate-nota">{t('Ecranele, ieșirea sunetului și parola au rămas cele de pe acest calculator.')}</p>
                        <div className="setari-incarcate-actiuni">
                            {rezultat.lipsa.length > 0 && <button className="sbtn" onClick={onFundal}>{t('Deschide Fundal')}</button>}
                            <button className="sbtn sbtn-primary" onClick={onClose}>{t('Bine')}</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function ConfirmModal({ message, onAnswer }: { message: string; onAnswer: (ok: boolean) => void }) {
    const t = useT();
    const okRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        okRef.current?.focus();
        // Captură: Enter/Esc răspund aici și nu ajung la scurtăturile globale
        // (Esc ar opri proiecția, Enter ar trece imnul pregătit live).
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' && e.key !== 'Enter') return;
            e.preventDefault();
            e.stopPropagation();
            onAnswer(e.key === 'Enter');
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [onAnswer]);

    return (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onAnswer(false); }}>
            <div className="modal-dialog modal-sm">
                <div className="modal-body">
                    <p style={{ margin: '4px 0 0', lineHeight: 1.5 }}>{message}</p>
                    <div className="editor-actions" style={{ marginTop: 16 }}>
                        <button ref={okRef} className="btn-project" onClick={() => onAnswer(true)}>{t('Da')}</button>
                        <button className="btn-clear" onClick={() => onAnswer(false)}>{t('Anulează')}</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Password Setup Modal (first launch)
// ═════════════════════════════════════════════════════════════════════════════

function PasswordSetupModal({ onSave }: {
    onSave: (pw: string, church: string, city: string, downloadFolder?: string) => void;
}) {
    const t = useT();
    const [pw, setPw] = useState('');
    const [confirm, setConfirm] = useState('');
    const [church, setChurch] = useState('');
    const [city, setCity] = useState('');
    const [downloadFolder, setDownloadFolder] = useState('');
    const [defaultFolder, setDefaultFolder] = useState('');
    const [error, setError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useReliableAutofocus(inputRef);
    useEffect(() => {
        window.electron.playlist.getDownloadFolder().then(f => {
            setDefaultFolder(f);
            setDownloadFolder(f);
        });
        // resetare de parolă întreruptă / reinstalare: biserica e deja cunoscută
        window.electron.settings.get().then(s => {
            if (s.churchName) setChurch(s.churchName);
            if (s.churchCity) setCity(s.churchCity);
        });
    }, []);

    const handleSave = () => {
        if (pw.length < 4) { setError(t('Parola trebuie să aibă cel puțin 4 caractere.')); return; }
        if (pw !== confirm) { setError(t('Parolele nu se potrivesc.')); return; }
        if (!church.trim()) { setError(t('Completează numele bisericii.')); return; }
        if (!city.trim()) { setError(t('Completează localitatea.')); return; }
        if (!downloadFolder) { setError(t('Selectează un folder pentru descărcări video.')); return; }
        onSave(pw, church.trim(), city.trim(), downloadFolder !== defaultFolder ? downloadFolder : undefined);
    };

    return (
        <div className="modal-overlay">
            <div className="modal-dialog modal-sm">
                <div className="modal-header">
                    <h3><Lock className="icon-sm" style={{ display: 'inline', marginRight: 6, verticalAlign: 'middle' }} />{t('Configurare Inițială')}</h3>
                </div>
                <div className="modal-body">
                    <p className="setup-hint">
                        {t('Bine ai venit în AdventShow! Configurează parola de administrare și folderul pentru videoclipuri descărcate.')}
                    </p>
                    <p className="setup-hint setup-hint-pw">
                        {t('Parola protejează acțiunile care pot strica baza de imnuri sau șabloanele — ți se va cere la:')} <b>{t('adăugarea, editarea sau ștergerea imnurilor')}</b>,
                        <b>{t('mutarea unui imn în altă categorie')}</b>, <b>{t('importurile în baza de date')}</b>
                        {t('(PPT în masă sau backup JSON) și')} <b>{t('ștergerea ori suprascrierea șabloanelor')}</b>.
                        {t('Proiecția și folosirea de zi cu zi nu cer niciodată parola.')}
                        {t('Dacă o uiți, o poți recupera oricând — butonul')} <b>„{t('Am uitat parola')}"</b> {t('apare la fiecare cerere de parolă; primești un cod telefonic de la autori.')}
                    </p>
                    <div className="field">
                        <label>{t('Parolă admin')}</label>
                        <input
                            ref={inputRef}
                            type="password"
                            className="editor-input"
                            value={pw}
                            onChange={e => { setPw(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') document.getElementById('confirm-pw')?.focus(); }}
                            placeholder={t('Minim 4 caractere...')}
                        />
                    </div>
                    <div className="field">
                        <label>{t('Confirmă parola')}</label>
                        <input
                            id="confirm-pw"
                            type="password"
                            className="editor-input"
                            value={confirm}
                            onChange={e => { setConfirm(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') handleSave(); }}
                            placeholder={t('Repetă parola...')}
                        />
                    </div>
                    <div className="field" style={{ marginTop: 8 }}>
                        <label>{t('Biserica')}</label>
                        <input
                            type="text"
                            className="editor-input"
                            value={church}
                            onChange={e => { setChurch(e.target.value); setError(''); }}
                            placeholder={t('ex: Biserica Adventistă Speranța')}
                        />
                    </div>
                    <div className="field">
                        <label>{t('Localitatea')}</label>
                        <input
                            type="text"
                            className="editor-input"
                            value={city}
                            onChange={e => { setCity(e.target.value); setError(''); }}
                            placeholder={t('ex: Cluj-Napoca')}
                        />
                    </div>
                    <p className="text-fg/40 text-xs mt-1">
                        {t('Biserica și localitatea se trimit autorilor pentru evidența instalărilor și pentru ajutor la recuperarea parolei. În afară de ele pleacă doar date tehnice despre calculator (sistemul, procesorul, memoria, ecranele), fără nume și fără fișiere.')}
                    </p>
                    <div className="field" style={{ marginTop: 8 }}>
                        <label>{t('Folder descărcări video')}</label>
                        <div className="field-row">
                            <span className="field-value" title={downloadFolder}>
                                {downloadFolder ? downloadFolder.split('/').slice(-2).join('/') : t('Se detectează...')}
                            </span>
                            <button className="btn-sm" onClick={async () => {
                                const p = await window.electron.dialog.selectFolder();
                                if (p) setDownloadFolder(p);
                            }}>{t('Schimbă...')}</button>
                        </div>
                        <p className="text-fg/40 text-xs mt-1">
                            {t('Aici se vor salva videoclipurile descărcate de pe YouTube.')}
                        </p>
                    </div>
                    {error && <div className="editor-error">{error}</div>}
                    <div className="editor-actions" style={{ marginTop: 12 }}>
                        <button className="btn-project" onClick={handleSave}>{t('Salvează')}</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Church Info Modal — instalările existente (de dinainte de registru) își
// completează biserica + localitatea la prima pornire după upgrade
// ═════════════════════════════════════════════════════════════════════════════

function ChurchInfoModal({ onSave }: { onSave: (church: string, city: string) => void }) {
    const t = useT();
    const [church, setChurch] = useState('');
    const [city, setCity] = useState('');
    const [error, setError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useReliableAutofocus(inputRef);

    const handleSave = () => {
        if (!church.trim()) { setError(t('Completează numele bisericii.')); return; }
        if (!city.trim()) { setError(t('Completează localitatea.')); return; }
        onSave(church.trim(), city.trim());
    };

    return (
        <div className="modal-overlay">
            <div className="modal-dialog modal-sm">
                <div className="modal-header">
                    <h3>{t('Despre instalarea ta')}</h3>
                </div>
                <div className="modal-body">
                    <p className="setup-hint">
                        {t('AdventShow ține acum o evidență a bisericilor unde e instalat — ca autorii să știe pe cine ajută aplicația și ca să te poată sprijini la recuperarea parolei. Completează o singură dată:')}
                    </p>
                    <div className="field">
                        <label>{t('Biserica')}</label>
                        <input
                            ref={inputRef}
                            type="text"
                            className="editor-input"
                            value={church}
                            onChange={e => { setChurch(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') document.getElementById('church-city')?.focus(); }}
                            placeholder={t('ex: Biserica Adventistă Speranța')}
                        />
                    </div>
                    <div className="field">
                        <label>{t('Localitatea')}</label>
                        <input
                            id="church-city"
                            type="text"
                            className="editor-input"
                            value={city}
                            onChange={e => { setCity(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') handleSave(); }}
                            placeholder={t('ex: Cluj-Napoca')}
                        />
                    </div>
                    <p className="text-fg/40 text-xs mt-1">
                        {t('Se trimit doar aceste două câmpuri și versiunea aplicației. Nimic altceva.')}
                    </p>
                    {error && <div className="editor-error">{error}</div>}
                    <div className="editor-actions" style={{ marginTop: 12 }}>
                        <button className="btn-project" onClick={handleSave}>{t('Salvează')}</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Unealta de descărcare de pe YouTube
// ═════════════════════════════════════════════════════════════════════════════

/** Peste atât, unealta de descărcare e destul de veche cât să pice pe YouTube. */
const YTDLP_ZILE_VECHIME = 90;

type YtDlpHealth = { installed: boolean; version: string; staleDays: number };

/** Lipsă sau prea veche — merită spusă la adăugarea unui link YouTube. Nu și când e proaspătă. */
function ytCereAtentie(h: YtDlpHealth | null): boolean {
  if (!h) return false;
  return !h.installed || h.staleDays > YTDLP_ZILE_VECHIME;
}

/**
 * Unealta de descărcare de pe YouTube, lipsă sau veche: se spune doar unde se
 * folosește, la adăugarea unui link YouTube. Înainte stătea în plicul din antet și-l
 * ținea aprins pe veci la orice biserică ce n-a descărcat niciodată de pe YouTube.
 */
function YtDlpAvertisment() {
    const t = useT();
    const [yt, setYt] = useState<YtDlpHealth | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => { window.electron.ytdlp.health().then(setYt).catch(() => setYt(null)); }, []);
    if (!ytCereAtentie(yt)) return null;
    return (
        <div className="review-block">
            <div className="review-head">
                <strong>{yt?.installed
                    ? t('Unealta de descărcare de pe YouTube e veche')
                    : t('Unealta de descărcare de pe YouTube lipsește')}</strong>
                <p>{yt?.installed
                    ? t('Ai versiunea {v}, veche de {zile} de zile. YouTube schimbă des felul în care servește filmele, iar o unealtă veche se oprește exact când ai nevoie de ea.', { v: yt.version, zile: yt.staleDays })
                    : t('Fără ea nu se pot descărca filme de pe YouTube. Se ia o singură dată și rămâne.')}</p>
            </div>
            {error && <div className="editor-error">{error}</div>}
            <div className="row">
                <button className="btn-action" disabled={busy}
                    onClick={async () => {
                        setBusy(true);
                        setError('');
                        const r = yt?.installed
                            ? await window.electron.ytdlp.update()
                            : await window.electron.ytdlp.install();
                        setBusy(false);
                        if (!r.success) { setError(r.error ?? t('Nu am putut aduce unealta.')); return; }
                        window.electron.ytdlp.health().then(setYt).catch(() => { });
                    }}>
                    {busy
                        ? t('Se aduce…')
                        : yt?.installed ? t('Actualizează acum') : t('Instalează acum')}
                </button>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Mesajele trimise autorilor — problemele și sugestiile instalării, cu starea și
// răspunsul lor. Lista vine din hangar (după identificatorul instalării), deci
// cuprinde și ce s-a trimis înainte ca aplicația să țină evidența.
// ═════════════════════════════════════════════════════════════════════════════

function MessageCard({ m, children }: { m: SentMessage; children?: React.ReactNode }) {
    const t = useT();
    const stare: Record<SentMessage['status'], string> = {
        new: t('Primit'), triaged: t('Analizat'), open: t('În lucru'),
        resolved: t('Rezolvat'), rejected: t('Nu se face'),
    };
    const data = new Date(m.created_at).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' });
    return (
        <div className="message-card">
            <div className="message-head">
                <strong>{m.subject || (m.kind === 'bug' ? t('Problemă') : t('Sugestie'))}</strong>
                <span className={`message-status message-status-${m.status}`}>{stare[m.status] ?? m.status}</span>
            </div>
            <div className="message-meta">
                {m.kind === 'bug' ? t('Problemă') : t('Sugestie')} · {data}
            </div>
            {m.body && <p className="message-body">{m.body}</p>}
            {m.reply && (
                <div className={`message-reply ${m.unread ? 'is-new' : ''}`}>
                    <span className="message-reply-label">{t('Răspunsul autorilor')}</span>
                    <p>{m.reply}</p>
                </div>
            )}
            {children && <div className="row">{children}</div>}
        </div>
    );
}

type ElementCaseta =
    | { fel: 'alegere'; st: HymnState }
    | { fel: 'raspuns'; m: SentMessage & { unread: boolean } }
    | { fel: 'verdict'; d: PendingDecision }
    | { fel: 'anunt'; a: Announcement }
    | { fel: 'powerpoint'; imnuri: HymnToReview[] }
    | { fel: 'ecran'; nume: string };

/**
 * Caseta de sub colecții = singurul loc pentru ce e de citit și de hotărât (decizia
 * ownerului, 2026-11-21; plicul din antet nu mai există). În ordine: imnurile la care
 * omul are de ales între varianta lui și cea oficială, răspunsurile autorilor la ce a
 * trimis calculatorul ăsta, ce s-a hotărât cu corecturile lui, anunțurile generale,
 * la urmă imnurile aduse din PowerPoint încă necitite (un singur card). Un singur
 * mesaj deschis, teanc cu „1/n”. Un anunț important stă pe ecran cel puțin
 * `min_seconds`; numărătoarea curge doar cât e chiar văzut (fereastra în față, fără
 * proiecție pornită) și continuă după repornire. În timpul proiecției caseta se
 * strânge la un rând, ca să nu tragă ochiul tehnicianului de pe strofe.
 */
function CasetaMesaje({ projecting, rev, ecranLipsa, onOpenSettings, onChanged, onReviewHymn }: {
    projecting: boolean;
    rev: number;
    /** Ecranul de proiecție ales nu e conectat: numele lui. Stă primul, și în timpul proiecției. */
    ecranLipsa: string | null;
    onOpenSettings: () => void;
    /** Ceva s-a schimbat (alegere, „Am citit”): lista de imnuri și semnele din ea se reîncarcă. */
    onChanged: () => void;
    onReviewHymn: (hymnId: number) => void;
}) {
    const t = useT();
    const [listaServer, setLista] = useState<ElementCaseta[]>([]);
    const lista = useMemo<ElementCaseta[]>(() => ecranLipsa !== null
        ? [{ fel: 'ecran', nume: ecranLipsa }, ...listaServer] : listaServer, [ecranLipsa, listaServer]);
    const [idx, setIdx] = useState(0);
    const [intrebare, setIntrebare] = useState(false);
    const [tot, setTot] = useState(false);
    const [toateMesajele, setToateMesajele] = useState(false);
    const [inPlus, setInPlus] = useState<Record<number, number>>({});
    const [ocupat, setOcupat] = useState(false);
    const [eroare, setEroare] = useState('');
    const netrimis = useRef<Record<number, number>>({});

    const incarca = useCallback(async () => {
        const [st, m, d, a, pp] = await Promise.all([
            window.electron.contrib.hymnStates().catch(() => [] as HymnState[]),
            window.electron.feedback.messages().catch(() => [] as (SentMessage & { unread: boolean })[]),
            window.electron.contrib.decisions().catch(() => [] as PendingDecision[]),
            window.electron.feedback.announcements().catch(() => [] as Announcement[]),
            window.electron.db.hymnsToReview().catch(() => [] as HymnToReview[]),
        ]);
        const raspunsuri = (m as (SentMessage & { unread: boolean })[]).filter(x => x.unread)
            .sort((x, y) => (x.replied_at ?? '').localeCompare(y.replied_at ?? ''));
        const anunturi = [...a].sort((x, y) => x.created_at.localeCompare(y.created_at));
        // `shown` din fișier are deja secundele trimise; în plus rămân doar cele netrimise,
        // altfel după fiecare verificare la hangar aceleași secunde s-ar număra de două ori.
        setInPlus({ ...netrimis.current });
        setLista([
            ...st.map(s => ({ fel: 'alegere' as const, st: s })),
            ...raspunsuri.map(m => ({ fel: 'raspuns' as const, m })),
            ...d.map(x => ({ fel: 'verdict' as const, d: x })),
            ...anunturi.map(a => ({ fel: 'anunt' as const, a })),
            ...(pp.length ? [{ fel: 'powerpoint' as const, imnuri: pp }] : []),
        ]);
    }, []);
    useEffect(() => { void incarca(); }, [incarca, rev]);
    useEffect(() => { if (ecranLipsa !== null) setIdx(0); }, [ecranLipsa]);

    const curent = lista[Math.min(idx, Math.max(0, lista.length - 1))];
    useEffect(() => { setIntrebare(false); setTot(false); setEroare(''); }, [idx, curent]);

    // O acțiune pe cardul deschis: după ea lista se reîncarcă și cardul rezolvat pleacă.
    const actiune = async (f: () => Promise<{ ok: boolean; error?: string } | void>) => {
        setOcupat(true);
        setEroare('');
        const r = await f().catch(err => ({ ok: false, error: String(err) }));
        setOcupat(false);
        if (r && !r.ok) { setEroare(r.error ?? t('Nu am putut aplica alegerea.')); return; }
        await incarca();
        onChanged();
    };

    // Timpul pe ecran al anunțului important deschis acum.
    const anuntDeNumarat = curent?.fel === 'anunt' && curent.a.important && curent.a.min_seconds > 0 ? curent.a : null;
    useEffect(() => {
        if (!anuntDeNumarat) return;
        const id = anuntDeNumarat.id;
        const coada = netrimis.current;
        const tick = window.setInterval(() => {
            if (projecting || document.visibilityState !== 'visible' || !document.hasFocus()) return;
            setInPlus(p => ({ ...p, [id]: (p[id] ?? 0) + 1 }));
            coada[id] = (coada[id] ?? 0) + 1;
            if (coada[id] >= 5) {
                void window.electron.feedback.announcementShown(id, coada[id]);
                coada[id] = 0;
            }
        }, 1000);
        return () => {
            window.clearInterval(tick);
            if (coada[id]) {
                void window.electron.feedback.announcementShown(id, coada[id]);
                coada[id] = 0;
            }
        };
    }, [anuntDeNumarat, projecting]);

    if (lista.length === 0 || !curent) return null;

    if (projecting && ecranLipsa !== null) {
        return (
            <div className="caseta-mesaje ecran strans">
                <MonitorOff className="icon-xs" />
                {ecranLipsa
                    ? t('Proiecția așteaptă ecranul „{nume}”: nu e conectat.', { nume: ecranLipsa })
                    : t('Proiecția așteaptă ecranul ales: nu e conectat.')}
            </div>
        );
    }

    if (projecting) {
        return (
            <div className="caseta-mesaje strans" title={t('Mesajele se citesc după proiecție.')}>
                <Mail className="icon-xs" />
                {t(lista.length === 1 ? 'Un mesaj necitit' : '{n} mesaje necitite', { n: lista.length })}
            </div>
        );
    }

    const ramase = anuntDeNumarat
        ? Math.max(0, Math.ceil(anuntDeNumarat.min_seconds - anuntDeNumarat.shown - (inPlus[anuntDeNumarat.id] ?? 0)))
        : 0;
    const procent = anuntDeNumarat ? 1 - ramase / anuntDeNumarat.min_seconds : 1;
    const data = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' });
    const textul = curent.fel === 'raspuns' ? curent.m.reply
        : curent.fel === 'anunt' ? curent.a.body
        : curent.fel === 'alegere'
            ? (curent.st.fel === 'oficial-nou'
                ? t('Ai varianta ta la imnul ăsta, iar între timp a apărut una oficială nouă. Nu am schimbat nimic — alegi tu.')
                : t('Am înlocuit varianta ta pentru că textul oficial era greșit. Ți-am păstrat-o — o poți pune la loc oricând.'))
        : curent.fel === 'ecran'
            ? t('Proiecția nu apare nicăieri până îl conectezi; apoi revine singură pe el, cu tot ce era pe ea. Dacă vrei să proiectezi pe alt ecran, alege-l din Setări → Proiecție.')
        : curent.fel === 'verdict'
            ? (curent.d.autoCleaned && curent.d.publishedAs
                ? t('Imnul „{titlu}” e acum în colecția oficială: îl găsești la {unde}. Ca să nu-l ai de două ori, am șters copia din „{cat}”. Dacă vrei textul tău, îl poți modifica acolo, pe calculatorul tău.',
                    { titlu: curent.d.title, unde: `${curent.d.publishedAs.category} #${curent.d.publishedAs.number}`, cat: curent.d.category })
                : curent.d.note || (curent.d.status === 'accepted'
                    ? t('Modificarea ta a fost preluată în versiunea oficială.')
                    : t('Modificarea ta nu a fost preluată în versiunea oficială.')))
        : t('Conversia din slide-uri greșește des — strofe lipite, titlu luat din alt loc. Deschide fiecare imn, uită-te peste el și salvează; marcajul dispare de la sine.');
    const lung = textul.length > 260;

    const amCitit = async () => {
        if (ramase > 0) return;
        if (curent.fel === 'raspuns') await window.electron.feedback.markRead([curent.m.id]);
        else if (curent.fel === 'anunt') await window.electron.feedback.announcementRead(curent.a.id);
        await incarca();
        setIdx(i => Math.max(0, Math.min(i, lista.length - 2)));
        onChanged();
    };
    const alegeImn = (alegere: 'adopta-oficial' | 'pastreaza-al-meu' | 'pune-la-loc-al-meu') => {
        if (curent.fel === 'alegere') void actiune(() => window.electron.contrib.applyHymnState(curent.st.key, alegere));
    };

    const eticheta = {
        alegere: { icon: <AlertCircle className="icon-xs" />, text: t('De ales') },
        raspuns: { icon: <Mail className="icon-xs" />, text: t('Răspuns AdventShow') },
        verdict: { icon: <Edit3 className="icon-xs" />, text: curent.fel === 'verdict' && curent.d.fel === 'imn' ? t('Imnul tău') : t('Corectura ta') },
        anunt: { icon: <Sparkles className="icon-xs" />, text: t('Noutate') },
        powerpoint: { icon: <Upload className="icon-xs" />, text: t('De citit') },
        ecran: { icon: <MonitorOff className="icon-xs" />, text: t('Proiecție') },
    }[curent.fel];

    return (
        <div className={`caseta-mesaje ${curent.fel} ${lista.length > 1 ? 'teanc' : ''}`}>
            <div className="caseta-mesaje-cap">
                {eticheta.icon}<span className="caseta-mesaje-eticheta">{eticheta.text}</span>
                {lista.length > 1 && (
                    <span className="caseta-mesaje-nav">
                        <button onClick={() => setIdx(i => Math.max(0, i - 1))} disabled={idx === 0}
                            aria-label={t('Mesajul anterior')}>‹</button>
                        {Math.min(idx, lista.length - 1) + 1}/{lista.length}
                        <button onClick={() => setIdx(i => Math.min(lista.length - 1, i + 1))}
                            disabled={idx >= lista.length - 1} aria-label={t('Mesajul următor')}>›</button>
                    </span>
                )}
            </div>
            {curent.fel === 'raspuns' ? (
                <button className="caseta-mesaje-intrebare" onClick={() => setIntrebare(v => !v)}>
                    <span>
                        {t(curent.m.kind === 'bug' ? 'La problema trimisă pe {data}:' : 'La sugestia trimisă pe {data}:',
                            { data: data(curent.m.created_at) })}{' '}
                        <strong>„{curent.m.subject || t('fără subiect')}”</strong>
                    </span>
                    <span className="caseta-mesaje-sageata">{intrebare ? '▾' : '▸'}</span>
                </button>
            ) : curent.fel === 'anunt' ? (
                curent.a.title && <div className="caseta-mesaje-titlu">{curent.a.title}</div>
            ) : curent.fel === 'alegere' ? (
                <div className="caseta-mesaje-titlu">{curent.st.category} #{curent.st.number} — {curent.st.titlu}</div>
            ) : curent.fel === 'verdict' ? (
                <div className="caseta-mesaje-titlu">{curent.d.category} #{curent.d.number} — {curent.d.title}</div>
            ) : curent.fel === 'ecran' ? (
                <div className="caseta-mesaje-titlu">
                    {curent.nume
                        ? t('Ecranul „{nume}” nu e conectat', { nume: curent.nume })
                        : t('Ecranul de proiecție ales nu e conectat')}
                </div>
            ) : (
                <div className="caseta-mesaje-titlu">
                    {t(curent.imnuri.length === 1
                        ? '{n} imn adus din PowerPoint așteaptă să fie citit'
                        : '{n} imnuri aduse din PowerPoint așteaptă să fie citite', { n: curent.imnuri.length })}
                </div>
            )}
            {curent.fel === 'raspuns' && intrebare && curent.m.body && (
                <p className="caseta-mesaje-original">{curent.m.body}</p>
            )}
            <p className={`caseta-mesaje-text ${lung && !tot ? 'scurtat' : ''}`}>{textul}</p>
            {lung && !tot && (
                <button className="caseta-mesaje-link" onClick={() => setTot(true)}>{t('Citește tot')}</button>
            )}
            {curent.fel === 'powerpoint' && (
                <div className="caseta-mesaje-imnuri">
                    {curent.imnuri.map(h => (
                        <div key={h.id} className="caseta-mesaje-imn">
                            <span className="caseta-mesaje-imn-titlu" title={`${h.category} · ${h.title}`}>{h.number}. {h.title}</span>
                            <button className="caseta-mesaje-link" onClick={() => onReviewHymn(h.id)}>{t('Deschide')}</button>
                            <button className="caseta-mesaje-link" disabled={ocupat}
                                onClick={() => void actiune(() => window.electron.db.markReviewed(h.id))}>{t('E bun așa')}</button>
                        </div>
                    ))}
                </div>
            )}
            {eroare && <div className="editor-error">{eroare}</div>}
            <div className="caseta-mesaje-jos">
                {(curent.fel === 'raspuns' || curent.fel === 'anunt') && (
                    <button className="caseta-mesaje-citit" onClick={() => void amCitit()} disabled={ramase > 0}
                        style={{ ['--progres' as string]: `${Math.round(procent * 360)}deg` }}>
                        {ramase > 0
                            ? <><span className="caseta-mesaje-inel" />{t('Poți închide în {t}', { t: `${Math.floor(ramase / 60)}:${String(ramase % 60).padStart(2, '0')}` })}</>
                            : t('Am citit')}
                    </button>
                )}
                {curent.fel === 'alegere' && curent.st.fel === 'oficial-nou' && (<>
                    <button className="caseta-mesaje-citit" disabled={ocupat} onClick={() => alegeImn('adopta-oficial')}>
                        {t('Trec pe varianta oficială')}
                    </button>
                    <button className="caseta-mesaje-link" disabled={ocupat} onClick={() => alegeImn('pastreaza-al-meu')}>
                        {t('Rămân cu a mea')}
                    </button>
                </>)}
                {curent.fel === 'alegere' && curent.st.fel === 'inlocuit' && (<>
                    <button className="caseta-mesaje-citit" disabled={ocupat} onClick={() => alegeImn('pastreaza-al-meu')}>
                        {t('E în regulă')}
                    </button>
                    <button className="caseta-mesaje-link" disabled={ocupat} onClick={() => alegeImn('pune-la-loc-al-meu')}>
                        {t('Pune la loc varianta mea')}
                    </button>
                </>)}
                {curent.fel === 'verdict' && (
                    <button className="caseta-mesaje-citit" disabled={ocupat}
                        onClick={() => { const hash = curent.d.hash; void actiune(() => window.electron.contrib.resolveDecision(hash)); }}>
                        {t('Am înțeles')}
                    </button>
                )}
                {curent.fel === 'raspuns' && (
                    <button className="caseta-mesaje-link" onClick={() => setToateMesajele(true)}>{t('Toate mesajele')}</button>
                )}
                {curent.fel === 'ecran' && (
                    <button className="caseta-mesaje-citit" onClick={onOpenSettings}>{t('Deschide Setările')}</button>
                )}
            </div>
            {toateMesajele && <MessagesModal onClose={() => { setToateMesajele(false); void incarca(); onChanged(); }} />}
        </div>
    );
}

/**
 * Identitatea instalării (Setări → Despre), cu buton de copiere: după ea se găsește
 * calculatorul în hangar — rapoarte, deblocări, marcaje (cerut de owner, 2026-11-07).
 */
function IdentitateInstalare() {
    const t = useT();
    const [id, setId] = useState('');
    const [copiat, setCopiat] = useState(false);
    useEffect(() => { window.electron.feedback.installId().then(setId).catch(() => setId('')); }, []);
    if (!id) return null;
    return (
        <div className="identitate-instalare">
            <span className="text-fg/40 text-xs">{t('Identitatea acestui calculator')}</span>
            <button className="identitate-cod" title={t('Copiază')}
                onClick={() => {
                    void navigator.clipboard.writeText(id).then(() => {
                        setCopiat(true);
                        window.setTimeout(() => setCopiat(false), 1500);
                    });
                }}>
                <code>{id}</code>
                {copiat ? <Check className="icon-xs" /> : <Copy className="icon-xs" />}
            </button>
        </div>
    );
}

function MessagesModal({ onClose }: { onClose: () => void }) {
    const t = useT();
    const [list, setList] = useState<SentMessage[] | null>(null);

    // Doar istoric: deschiderea nu marchează nimic citit (decizia ownerului, 2026-11-21).
    // Înainte, cine se uita doar prin listă ștergea din casetă răspunsurile pe care
    // omul care trimisese întrebarea nu le văzuse. Citit = „Am citit” din casetă.
    useEffect(() => {
        window.electron.feedback.messages().then(setList).catch(() => setList([]));
    }, []);

    return (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="modal-dialog">
                <div className="modal-header">
                    <h3>{t('Mesajele mele')}</h3>
                    <button className="modal-close" onClick={onClose}><X className="icon-sm" /></button>
                </div>
                <div className="modal-body">
                    {list === null ? null : list.length === 0 ? (
                        <div className="text-fg/50 text-sm py-6 text-center">
                            {t('N-ai trimis încă nicio problemă sau sugestie de pe acest calculator.')}
                        </div>
                    ) : list.map(m => <MessageCard key={m.id} m={m} />)}
                    <p className="text-fg/40 text-xs mt-3">
                        {t('Aici apar problemele și sugestiile trimise de pe acest calculator, cu răspunsurile autorilor. Un răspuns nou apare întâi în caseta din stânga, sub colecții.')}
                    </p>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Feedback — o problemă sau o sugestie, trimisă direct autorilor
//
// Regula, învățată din ghidul hangar: dacă trimiterea eșuează, dialogul NU se
// închide și textul NU se pierde. Un feedback pierdut pentru că omul era offline
// e un feedback care nu mai vine niciodată.
// ═════════════════════════════════════════════════════════════════════════════

function FeedbackModal({ initialKind, onClose, onSent }: {
    initialKind: 'bug' | 'suggestion';
    onClose: () => void;
    onSent: (msg: string) => void;
}) {
    const t = useT();
    const [kind, setKind] = useState<'bug' | 'suggestion'>(initialKind);
    const [severity, setSeverity] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
    const [subject, setSubject] = useState('');
    const [body, setBody] = useState('');
    const [contact, setContact] = useState('');
    const [attachLog, setAttachLog] = useState(true);
    const [showLog, setShowLog] = useState(false);
    const [logPreview, setLogPreview] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useReliableAutofocus(inputRef);

    const send = async () => {
        if (!subject.trim()) { setError(t('Scrieți pe scurt despre ce e vorba.')); return; }
        if (!body.trim()) { setError(t('Adăugați câteva detalii — ce ați făcut și ce s-a întâmplat.')); return; }
        setBusy(true);
        setError('');
        const res = await window.electron.feedback.send({
            kind,
            subject: subject.trim(),
            body: body.trim(),
            severity: kind === 'bug' ? severity : undefined,
            contact: contact.trim() || undefined,
            attachLog,
        });
        setBusy(false);
        if (res.ok) {
            onSent(t('Mulțumim! Mesajul a ajuns la autori.'));
            onClose();
            return;
        }
        // Textul rămâne pe ecran, indiferent de motiv.
        setError(res.message);
    };

    const toggleLogPreview = async () => {
        if (!showLog && !logPreview) setLogPreview(await window.electron.feedback.logPreview());
        setShowLog(!showLog);
    };

    return (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="modal-dialog modal-sm">
                <div className="modal-header">
                    <h3>{kind === 'bug' ? t('Raportează o problemă') : t('Sugerează o îmbunătățire')}</h3>
                    <button className="modal-close" onClick={onClose}><X className="icon-sm" /></button>
                </div>
                <div className="modal-body">
                    <div className="field">
                        <label>{t('Tip')}</label>
                        <select className="timer-text-input" value={kind}
                            onChange={e => setKind(e.target.value as 'bug' | 'suggestion')}>
                            <option value="bug">{t('Problemă (ceva nu merge)')}</option>
                            <option value="suggestion">{t('Sugestie (ceva ar merge mai bine)')}</option>
                        </select>
                    </div>
                    {kind === 'bug' && (
                        <div className="field">
                            <label>{t('Cât de grav e')}</label>
                            <select className="timer-text-input" value={severity}
                                onChange={e => setSeverity(e.target.value as typeof severity)}>
                                <option value="low">{t('Mic — mă încurcă, dar merge')}</option>
                                <option value="medium">{t('Mediu — trebuie să ocolesc problema')}</option>
                                <option value="high">{t('Mare — nu pot folosi o funcție')}</option>
                                <option value="critical">{t('Critic — nu pot ține serviciul')}</option>
                            </select>
                        </div>
                    )}
                    <div className="field">
                        <label>{t('Pe scurt')}</label>
                        <input ref={inputRef} type="text" className="timer-text-input" maxLength={200}
                            value={subject} onChange={e => { setSubject(e.target.value); setError(''); }}
                            placeholder={kind === 'bug'
                                ? t('ex: proiecția rămâne neagră la al doilea imn')
                                : t('ex: căutare după primul vers, nu doar după titlu')} />
                    </div>
                    <div className="field">
                        <label>{t('Detalii')}</label>
                        <textarea className="timer-text-input" rows={6} maxLength={20000}
                            value={body} onChange={e => { setBody(e.target.value); setError(''); }}
                            placeholder={kind === 'bug'
                                ? t('Ce ați făcut, ce ați așteptat să se întâmple și ce s-a întâmplat de fapt.')
                                : t('Ce ați vrea să puteți face și de ce v-ar ajuta.')} />
                    </div>
                    <div className="field">
                        <label>{t('Cum vă putem contacta (opțional)')}</label>
                        <input type="text" className="timer-text-input" maxLength={120}
                            value={contact} onChange={e => setContact(e.target.value)}
                            placeholder={t('telefon sau e-mail, dacă vreți răspuns')} />
                    </div>
                    <label className="flex items-center gap-2 text-fg/70 text-xs mt-1 cursor-pointer">
                        <input type="checkbox" checked={attachLog}
                            onChange={e => setAttachLog(e.target.checked)} />
                        {t('Atașează ultimele 200 de linii din jurnalul aplicației')}
                        <button type="button" className="underline opacity-60" onClick={toggleLogPreview}>
                            {showLog ? t('ascunde') : t('vezi ce se trimite')}
                        </button>
                    </label>
                    {showLog && (
                        <pre className="text-fg/50 text-[10px] mt-2 p-2 rounded bg-sunk/40 max-h-40 overflow-auto whitespace-pre-wrap">
                            {logPreview || t('(jurnalul e gol — depanarea nu e pornită)')}
                        </pre>
                    )}
                    {error && <div className="editor-error">{error}</div>}
                    <div className="editor-actions" style={{ marginTop: 12 }}>
                        <button className="btn-clear" onClick={onClose} disabled={busy}>{t('Renunță')}</button>
                        <button className="btn-project" onClick={send} disabled={busy}>
                            {busy ? t('Se trimite…') : t('Trimite')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Parolă uitată — cerere de deblocare prin formular + cod dictat telefonic
// ═════════════════════════════════════════════════════════════════════════════

function ForgotPasswordModal({ onUnlocked, onCancel }: {
    onUnlocked: () => void;
    onCancel: () => void;
}) {
    const t = useT();
    const [phone, setPhone] = useState('');
    const [requestCode, setRequestCode] = useState<string | null>(null);
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => { inputRef.current?.focus(); }, [requestCode]);

    // O cerere trimisă înainte și încă valabilă se regăsește, nu se înlocuiește: altfel
    // codul aprobat sau dictat de autori ar fi al cererii vechi și n-ar mai merge.
    useEffect(() => {
        window.electron.registry.unlockPending()
            .then(p => { if (p) setRequestCode(p.requestCode); })
            .catch(() => { /* fără cerere în așteptare */ });
    }, []);

    // Cât fereastra stă deschisă, aplicația întreabă hangarul dacă autorii au aprobat
    // deblocarea („Deblochează” la raportul ei). Aprobată = gata, fără cod dictat.
    useEffect(() => {
        if (!requestCode) return;
        let oprit = false;
        const verifica = () => window.electron.registry.unlockCheck()
            .then(ok => { if (ok && !oprit) onUnlocked(); })
            .catch(() => { /* offline: rămâne codul dictat */ });
        void verifica();
        const tm = window.setInterval(verifica, 15000);
        return () => { oprit = true; window.clearInterval(tm); };
    }, [requestCode, onUnlocked]);

    const sendRequest = async () => {
        const digits = phone.replace(/\D/g, '');
        if (digits.length < 7) {
            setError(t('Număr de telefon invalid — introduceți un număr real la care puteți fi sunat (codul se dictează telefonic).'));
            return;
        }
        setBusy(true);
        setError('');
        const res = await window.electron.registry.unlockRequest(phone.trim());
        setBusy(false);
        if (res.ok && res.requestCode) {
            setRequestCode(res.requestCode);
        } else {
            setError(res.error ?? t('Cererea nu a putut fi trimisă.'));
        }
    };

    const verify = async () => {
        if (!code.trim()) { setError(t('Introduceți codul de deblocare primit.')); return; }
        setBusy(true);
        setError('');
        const ok = await window.electron.registry.unlockVerify(code.trim());
        setBusy(false);
        if (ok) {
            onUnlocked();
        } else {
            setError(t('Cod incorect sau expirat. Verificați și reîncercați.'));
            setCode('');
        }
    };

    return (
        // Fără închidere la clic pe fundal: o fereastră pierdută din greșeală ducea la o
        // cerere nouă, care anula codul deja aprobat. Se închide doar din X sau Anulează.
        <div className="modal-overlay">
            <div className="modal-dialog modal-sm">
                <div className="modal-header">
                    <h3><Lock className="icon-sm" style={{ display: 'inline', marginRight: 6, verticalAlign: 'middle' }} />{t('Recuperare parolă')}</h3>
                    <button className="modal-close" onClick={onCancel}><X className="icon-sm" /></button>
                </div>
                <div className="modal-body">
                    {!requestCode ? (
                        <>
                            <p className="setup-hint">
                                {t('Aplicația trimite o cerere către autorii AdventShow. Vei fi contactat la numărul de mai jos și vei primi un cod de deblocare.')}
                            </p>
                            <div className="field">
                                <label>{t('Telefonul tău')}</label>
                                <input
                                    ref={inputRef}
                                    type="tel"
                                    className="editor-input"
                                    value={phone}
                                    onChange={e => { setPhone(e.target.value); setError(''); }}
                                    onKeyDown={e => { if (e.key === 'Enter') sendRequest(); }}
                                    placeholder={t('ex: 07xx xxx xxx')}
                                />
                            </div>
                            {error && <div className="editor-error">{error}</div>}
                            <div className="editor-actions" style={{ marginTop: 12 }}>
                                <button className="btn-project" onClick={sendRequest} disabled={busy}>
                                    {busy ? t('Se trimite...') : t('Trimite cererea')}
                                </button>
                                <button className="btn-clear" onClick={onCancel}>{t('Anulează')}</button>
                            </div>
                        </>
                    ) : (
                        <>
                            <p className="setup-hint">
                                {t('Cererea a fost trimisă. Când autorii o aprobă, aplicația se deblochează singură, în cel mult un minut — păstrează fereastra deschisă sau revino aici. Codul cererii:')}
                            </p>
                            <div className="unlock-request-code">{requestCode}</div>
                            <p className="text-fg/40 text-xs mt-1">
                                {t('Dacă ai primit un cod la telefon, îl poți scrie mai jos.')}
                            </p>
                            <div className="field" style={{ marginTop: 10 }}>
                                <label>{t('Codul de deblocare primit')}</label>
                                <input
                                    ref={inputRef}
                                    type="text"
                                    className="editor-input"
                                    value={code}
                                    onChange={e => { setCode(e.target.value); setError(''); }}
                                    onKeyDown={e => { if (e.key === 'Enter') verify(); }}
                                    placeholder={t('ex: ABCD-2345')}
                                    autoCapitalize="characters"
                                />
                            </div>
                            <p className="text-fg/40 text-xs mt-1">
                                {t('Codul e valabil 7 zile și poate fi folosit o singură dată.')}
                            </p>
                            {error && <div className="editor-error">{error}</div>}
                            <div className="editor-actions" style={{ marginTop: 12 }}>
                                <button className="btn-project" onClick={verify} disabled={busy}>
                                    {busy ? t('Se verifică...') : t('Deblochează')}
                                </button>
                                <button className="btn-clear" onClick={onCancel}>{t('Anulează')}</button>
                                <button className="btn-clear" onClick={() => { setRequestCode(null); setCode(''); setError(''); }}
                                    title={t('O cerere nouă înlocuiește codul cererii de mai sus.')}>
                                    {t('Trimite din nou cererea')}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Setare parolă nouă — după deblocare (fără parola veche) sau din Setări (cu ea)
// ═════════════════════════════════════════════════════════════════════════════

function SetPasswordModal({ oldHash, onSave, onCancel, onForgot }: {
    oldHash: string | null;        // null = resetare (nu se cere parola veche)
    onSave: (newPw: string) => void;
    onCancel?: () => void;         // absent = nu se poate închide (după deblocare)
    onForgot?: () => void;         // recuperare parolă (doar în modul „schimbă")
}) {
    const t = useT();
    const [oldPw, setOldPw] = useState('');
    const [pw, setPw] = useState('');
    const [confirm, setConfirm] = useState('');
    const [error, setError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useReliableAutofocus(inputRef);

    const busy = useRef(false);
    const handleSave = async () => {
        if (busy.current) return;
        busy.current = true;
        const oldOk = !oldHash || await window.electron.adminPassword.check(oldPw);
        busy.current = false;
        if (!oldOk) { setError(t('Parola actuală e incorectă.')); setOldPw(''); return; }
        if (pw.length < 4) { setError(t('Parola trebuie să aibă cel puțin 4 caractere.')); return; }
        if (pw !== confirm) { setError(t('Parolele nu se potrivesc.')); return; }
        busy.current = true;
        onSave(pw);
    };

    return (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget && onCancel) onCancel(); }}>
            <div className="modal-dialog modal-sm">
                <div className="modal-header">
                    <h3><Lock className="icon-sm" style={{ display: 'inline', marginRight: 6, verticalAlign: 'middle' }} />
                        {oldHash ? t('Schimbă parola') : t('Setează parola nouă')}</h3>
                    {onCancel && <button className="modal-close" onClick={onCancel}><X className="icon-sm" /></button>}
                </div>
                <div className="modal-body">
                    {!oldHash && (
                        <p className="setup-hint">
                            {t('Deblocare reușită — alege acum o parolă nouă de administrare.')}
                        </p>
                    )}
                    {oldHash && (
                        <div className="field">
                            <label>{t('Parola actuală')}</label>
                            <input
                                ref={inputRef}
                                type="password"
                                className="editor-input"
                                value={oldPw}
                                onChange={e => { setOldPw(e.target.value); setError(''); }}
                                onKeyDown={e => { if (e.key === 'Enter') document.getElementById('new-pw')?.focus(); }}
                                placeholder={t('Parola curentă...')}
                            />
                        </div>
                    )}
                    <div className="field">
                        <label>{t('Parola nouă')}</label>
                        <input
                            id="new-pw"
                            ref={oldHash ? undefined : inputRef}
                            type="password"
                            className="editor-input"
                            value={pw}
                            onChange={e => { setPw(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') document.getElementById('new-pw-confirm')?.focus(); }}
                            placeholder={t('Minim 4 caractere...')}
                        />
                    </div>
                    <div className="field">
                        <label>{t('Confirmă parola nouă')}</label>
                        <input
                            id="new-pw-confirm"
                            type="password"
                            className="editor-input"
                            value={confirm}
                            onChange={e => { setConfirm(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') handleSave(); }}
                            placeholder={t('Repetă parola...')}
                        />
                    </div>
                    {error && <div className="editor-error">{error}</div>}
                    {oldHash && onForgot && <ForgotPasswordHint onForgot={onForgot} />}
                    <div className="editor-actions" style={{ marginTop: 12 }}>
                        <button className="btn-project" onClick={handleSave}>{t('Salvează')}</button>
                        {onCancel && <button className="btn-clear" onClick={onCancel}>{t('Anulează')}</button>}
                    </div>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Settings Modal
// ═════════════════════════════════════════════════════════════════════════════

type SettingsTab = 'ecran' | 'fundal' | 'sunet' | 'aplicatia' | 'biserica' | 'despre' | 'ajutor';

function SettingsModal({ onClose, onCategoriesChanged, onHymnsChanged, onChangePassword, onForgotPassword, onShowHistory, initialTab }: {
    onClose: () => void;
    onCategoriesChanged: () => void;
    onHymnsChanged: () => void;
    onChangePassword: () => void;
    onForgotPassword: () => void;
    /** Istoricul versiunilor — se deschide în locul Setărilor. */
    onShowHistory: () => void;
    initialTab?: SettingsTab;
}) {
    const t = useT();
    const lang = useLang();
    const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab ?? 'ecran');
    const [settings, setSettings] = useState<AppSettings>({});
    const [importStatus, setImportStatus] = useState('');
    const [updateChannelValue, setUpdateChannelValue] = useState<'stable' | 'beta'>('stable');
    const [feedbackKind, setFeedbackKind] = useState<'bug' | 'suggestion' | null>(null);
    const [pendingFeedback, setPendingFeedback] = useState(0);
    const [messagesOpen, setMessagesOpen] = useState(false);
    const [setariIncarcate, setSetariIncarcate] = useState<SettingsImportResult | null>(null);

    useEffect(() => {
        window.electron.settings.get().then(s => setSettings(s));
        window.electron.update.getChannel().then(setUpdateChannelValue).catch(() => { });
        window.electron.feedback.pending().then(setPendingFeedback).catch(() => { });
    }, []);

    // Close on Escape
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.key === 'Escape') { e.preventDefault(); onClose(); }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [onClose]);

    // Doar tabul atins pleacă spre salvare: cealaltă mărime o poate schimba chiar acum
    // bara de proiecție („Păstrează” / „Pune 100%”), iar valoarea ținută aici ar fi veche.
    const saveFontSize = async (tab: 'imnuri' | 'biblia', value: number) => {
        setSettings(s => ({ ...s, projectionFontSizeByTab: { ...s.projectionFontSizeByTab, [tab]: value } }));
        await window.electron.settings.set({ projectionFontSizeByTab: { [tab]: value } });
    };

    const saveSettings = async (patch: Partial<AppSettings>) => {
        const updated = { ...settings, ...patch };
        setSettings(updated);
        await window.electron.settings.set(patch);
    };

    const pagini: { id: SettingsTab; titlu: string; icon: React.ReactNode }[] = [
        { id: 'ecran', titlu: t('Ecran și text'), icon: <Monitor className="icon-sm" /> },
        { id: 'fundal', titlu: t('Fundal'), icon: <Images className="icon-sm" /> },
        { id: 'sunet', titlu: t('Sunet'), icon: <Volume2 className="icon-sm" /> },
        { id: 'aplicatia', titlu: t('Aplicația'), icon: <SlidersHorizontal className="icon-sm" /> },
        { id: 'biserica', titlu: t('Biserica'), icon: <Church className="icon-sm" /> },
    ];
    const pagini2: { id: SettingsTab; titlu: string; icon: React.ReactNode }[] = [
        { id: 'despre', titlu: t('Despre'), icon: <Info className="icon-sm" /> },
        { id: 'ajutor', titlu: t('Ajutor'), icon: <CircleQuestionMark className="icon-sm" /> },
    ];
    const navItem = (p: { id: SettingsTab; titlu: string; icon: React.ReactNode }) => (
        <button key={p.id} className={`snav-item ${activeTab === p.id ? 'active' : ''}`} onClick={() => setActiveTab(p.id)}>
            {p.icon}<span>{p.titlu}</span>
        </button>
    );
    const trimiteBiserica = () => {
        window.electron.registry.submit().then(sent => { if (sent) showToast(t('Datele bisericii au fost trimise')); }).catch(() => { });
    };

    return (
        <div className="modal-overlay settings-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="settings-frame">
                <aside className="settings-sidebar">
                    <div className="settings-sidebar-head">
                        <h3>{t('Setări')}</h3>
                        <button className="modal-close" onClick={onClose} aria-label={t('Închide')}><X className="icon-sm" /></button>
                    </div>
                    <nav className="settings-nav">
                        {pagini.map(navItem)}
                        <div className="snav-sep" />
                        {pagini2.map(navItem)}
                    </nav>
                </aside>
                <div className="settings-main">

                    {activeTab === 'ecran' && (
                        <div className="spage">
                            <header className="spage-head">
                                <h2>{t('Ecran și text')}</h2>
                                <p>{t('Pe ce ecran iese proiecția și cum arată textul pe el.')}</p>
                            </header>
                            <PrevizualizareProiectie settings={settings} />

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Ecranul de proiecție')}</h3>
                                    <p>{t('Apasă pe ecranul pe care vrei proiecția. Dă-le nume ca să știe oricine care e care.')}</p>
                                </div>
                                <div className="scard-body"><DisplayPicker /></div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Mărimea textului')}</h3>
                                    <p>{t('Mărimea obișnuită, separat la Imnuri și la Biblie. În timpul proiecției, + și − o schimbă doar pentru imnul de pe ecran, iar la Biblie până închizi proiecția. Un text prea lung se micșorează singur.')}</p>
                                </div>
                                {(['imnuri', 'biblia'] as const).map(tab => {
                                    // 1.2 în setări = mărimea obișnuită, arătată ca 100%
                                    const v = settings.projectionFontSizeByTab?.[tab] ?? settings.projectionFontSize ?? 1.2;
                                    const pct = Math.round((v / 1.2) * 100);
                                    return (
                                        <div className="srow" key={tab}>
                                            <div className="srow-text">
                                                <div className="srow-label">{tab === 'imnuri' ? t('Imnuri') : t('Biblia')}</div>
                                            </div>
                                            <div className="srow-control srow-range">
                                                <input type="range" min="0.6" max="3.0" step="0.05" value={v}
                                                    onChange={e => saveFontSize(tab, parseFloat(e.target.value))} />
                                                <span className="srow-value">{pct}%</span>
                                                <button className="sbtn-link srow-reset" style={{ visibility: pct === 100 ? 'hidden' : undefined }}
                                                    onClick={() => saveFontSize(tab, 1.2)}>
                                                    {t('Resetează')}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Culori și fonturi')}</h3>
                                    <p>{t('Exemplul de lângă fiecare culoare arată cum se va vedea pe ecran.')}</p>
                                </div>
                                <div className="srow">
                                    <div className="srow-text"><div className="srow-label">{t('Numărul imnului')}</div></div>
                                    <div className="srow-control">
                                        <span className="scolor-preview" style={{ color: settings.hymnNumberColor ?? '#9fb3ff' }}>123.</span>
                                        <input type="color" className="scolor" value={settings.hymnNumberColor ?? '#9fb3ff'}
                                            onChange={e => saveSettings({ hymnNumberColor: e.target.value })} />
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text"><div className="srow-label">{t('Textul imnului sau al versetului')}</div></div>
                                    <div className="srow-control">
                                        <span className="scolor-preview" style={{ color: settings.contentTextColor ?? '#ffffff' }}>{t('Exemplu text')}</span>
                                        <input type="color" className="scolor" value={settings.contentTextColor ?? '#ffffff'}
                                            onChange={e => saveSettings({ contentTextColor: e.target.value })} />
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Fontul imnurilor')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <ProjectionFontPicker value={settings.hymnFont ?? ''} onChange={f => saveSettings({ hymnFont: f })} />
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Fontul versetelor')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <ProjectionFontPicker value={settings.bibleFont ?? ''} onChange={f => saveSettings({ bibleFont: f })} />
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Trimiterea de sub verset')}</div>
                                        <div className="srow-hint">{t('ex: IOAN 3:16')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <select className="sselect" value={String(settings.bibleRefScale ?? 1)}
                                            onChange={e => saveSettings({ bibleRefScale: Number(e.target.value) })}>
                                            <option value="1">{t('Normală')}</option>
                                            <option value="1.5">{t('Mare')}</option>
                                            <option value="2">{t('Foarte mare')}</option>
                                        </select>
                                    </div>
                                </div>
                            </section>
                        </div>
                    )}

                    {activeTab === 'fundal' && (
                        <div className="spage">
                            <header className="spage-head">
                                <h2>{t('Fundal')}</h2>
                                <p>{t('Ce se vede în spatele textului pe ecranul mare. Peste imagine sau video se pune singur un voal întunecat, ca textul să rămână lizibil.')}</p>
                            </header>
                            <PrevizualizareProiectie settings={settings} />

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Fundalul general')}</h3>
                                    <p>{t('Peste tot unde nu alegi altul: la Imnuri și la Biblie (dacă nu le dai mai jos unul separat), la Ceas și la Anunțuri.')}</p>
                                </div>
                                <BgFieldsEditor value={settings} onChange={patch => saveSettings(patch)} />
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Fundal separat')}</h3>
                                    <p>{t('Opțional: Imnurile sau Biblia pot avea propriul fundal, diferit de cel general.')}</p>
                                </div>
                                {(['imnuri', 'biblia'] as const).map(tab => (
                                    <Fragment key={tab}>
                                        <label className="srow srow-click">
                                            <div className="srow-text">
                                                <div className="srow-label">{tab === 'imnuri' ? t('Fundal propriu la Imnuri') : t('Fundal propriu la Biblie')}</div>
                                            </div>
                                            <div className="srow-control">
                                                <input type="checkbox" className="sswitch"
                                                    checked={!!settings.bgByTab?.[tab]}
                                                    onChange={e => saveSettings({
                                                        bgByTab: {
                                                            ...settings.bgByTab,
                                                            [tab]: e.target.checked
                                                                ? (settings.bgByTab?.[tab] ?? { bgType: settings.bgType, bgColor: settings.bgColor })
                                                                : undefined,
                                                        },
                                                    })} />
                                            </div>
                                        </label>
                                        {settings.bgByTab?.[tab] && (
                                            <div className="snested">
                                                <BgFieldsEditor
                                                    value={settings.bgByTab[tab]!}
                                                    onChange={patch => saveSettings({
                                                        bgByTab: { ...settings.bgByTab, [tab]: { ...settings.bgByTab?.[tab], ...patch } },
                                                    })} />
                                            </div>
                                        )}
                                    </Fragment>
                                ))}
                            </section>
                        </div>
                    )}

                    {activeTab === 'sunet' && (
                        <div className="spage">
                            <header className="spage-head">
                                <h2>{t('Sunet')}</h2>
                                <p>{t('Unde se aude videoul și acompaniamentul, și înregistrările imnurilor păstrate pe calculator.')}</p>
                            </header>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Ieșirea sunetului')}</h3>
                                    <p>{t('De obicei aceeași cu a ecranului mare, dacă e legat prin HDMI.')}</p>
                                </div>
                                <div className="scard-body"><AudioOutputPicker settings={settings} onSave={saveSettings} /></div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Acompaniament')}</h3>
                                    <p>{t('Fiecare imn are o înregistrare instrumentală. Se descarcă singură când apeși „Cântă" și rămâne pe calculator. Dacă în sală n-ai internet, descarcă-le pe toate din vreme.')}</p>
                                </div>
                                <AccompanimentSettings settings={settings} onSave={saveSettings} />
                            </section>
                        </div>
                    )}

                    {activeTab === 'aplicatia' && (
                        <div className="spage">
                            <header className="spage-head">
                                <h2>{t('Aplicația')}</h2>
                                <p>{t('Cum arată fereastra principală pe calculatorul tău, actualizările și uneltele ajutătoare.')}</p>
                            </header>

                            <section className="scard">
                                <div className="scard-head"><h3>{t('Interfața')}</h3></div>
                                <div className="srow">
                                    <div className="srow-text"><div className="srow-label">{t('Temă')}</div></div>
                                    <div className="srow-control">
                                        <div className="sseg">
                                            {(['dark', 'light'] as const).map(th => (
                                                <button key={th} className={(settings.appTheme ?? 'dark') === th ? 'on' : ''}
                                                    onClick={() => { document.documentElement.dataset.theme = th; saveSettings({ appTheme: th }); }}>
                                                    {th === 'dark' ? t('Închisă') : t('Deschisă')}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text"><div className="srow-label">{t('Limba')}</div></div>
                                    <div className="srow-control">
                                        <div className="sseg">
                                            {(['ro', 'en'] as const).map(l => (
                                                <button key={l} className={lang === l ? 'on' : ''}
                                                    onClick={() => { setLang(l); saveSettings({ uiLanguage: l }); }}>
                                                    {l === 'ro' ? 'Română' : 'English'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Mărimea textului și a butoanelor')}</div>
                                        <div className="srow-hint">{t('Doar în fereastra ta, nu pe ecranul mare.')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <select className="sselect" value={String(settings.uiZoom ?? 1)}
                                            onChange={e => {
                                                const f = parseFloat(e.target.value);
                                                saveSettings({ uiZoom: f });
                                                window.electron.settings.setUiZoom(f);
                                            }}>
                                            <option value="1">100%</option>
                                            <option value="1.15">115%</option>
                                            <option value="1.3">130%</option>
                                            <option value="1.5">150%</option>
                                        </select>
                                    </div>
                                </div>
                                <label className="srow srow-click">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Bara cu taste')}</div>
                                        <div className="srow-hint">{t('Rândul de jos din fereastra principală, cu tastele care merg în acel moment.')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <input type="checkbox" className="sswitch" checked={settings.showKeyBar !== false}
                                            onChange={e => saveSettings({ showKeyBar: e.target.checked })} />
                                    </div>
                                </label>
                            </section>

                            <section className="scard">
                                <div className="scard-head"><h3>{t('Actualizări')}</h3></div>
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Canalul de actualizare')}</div>
                                        <div className="srow-hint">{t('Pe „beta" primești versiunile noi cu câteva zile înaintea celorlalți.')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <div className="sseg">
                                            {(['stable', 'beta'] as const).map(ch => (
                                                <button key={ch} className={updateChannelValue === ch ? 'on' : ''}
                                                    onClick={async () => {
                                                        if (ch === updateChannelValue) return;
                                                        setUpdateChannelValue(ch);
                                                        await window.electron.update.setChannel(ch);
                                                        showToast(ch === 'beta'
                                                            ? t('Vei primi versiunile de test, înaintea celorlalți')
                                                            : t('Vei primi doar versiunile stabile'));
                                                    }}>
                                                    {ch === 'stable' ? t('Stabil') : t('Beta')}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Versiunea {v}', { v: import.meta.env.VITE_APP_VERSION ?? '' })}</div>
                                    </div>
                                    <div className="srow-control"><UpdateChecker /></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Descărcări de pe YouTube')}</h3>
                                </div>
                                <DownloadFolderPicker settings={settings} onSave={saveSettings} />
                                <YtDlpSettings />
                            </section>

                            <section className="scard">
                                <div className="scard-head"><h3>{t('Depanare')}</h3></div>
                                <label className="srow srow-click">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Scrie un jurnal detaliat')}</div>
                                        <div className="srow-hint">{t('Pornește-l doar dacă îți cerem noi, când raportezi o problemă.')}</div>
                                    </div>
                                    <div className="srow-control">
                                        {settings.debugLog && (
                                            <button className="sbtn" onClick={e => { e.preventDefault(); window.electron.update.openLogFile(); }}>
                                                {t('Deschide jurnalul')}
                                            </button>
                                        )}
                                        <input type="checkbox" className="sswitch" checked={settings.debugLog ?? false}
                                            onChange={e => saveSettings({ debugLog: e.target.checked })} />
                                    </div>
                                </label>
                            </section>
                        </div>
                    )}

                    {activeTab === 'biserica' && (
                        <div className="spage">
                            <header className="spage-head">
                                <h2>{t('Biserica')}</h2>
                                <p>{t('Datele bisericii, parola de administrare, copiile de siguranță și legătura cu autorii.')}</p>
                            </header>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Datele bisericii')}</h3>
                                    <p>{t('Se trimit autorilor pentru evidența instalărilor și ca să te poată ajuta dacă uiți parola. Modificările pleacă singure.')}</p>
                                </div>
                                <div className="srow">
                                    <div className="srow-text"><div className="srow-label">{t('Numele bisericii')}</div></div>
                                    <div className="srow-control srow-wide">
                                        <input type="text" className="sinput" placeholder={t('ex: Biserica Adventistă Speranța')}
                                            value={settings.churchName ?? ''}
                                            onChange={e => saveSettings({ churchName: e.target.value })}
                                            onBlur={trimiteBiserica} />
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text"><div className="srow-label">{t('Localitatea')}</div></div>
                                    <div className="srow-control srow-wide">
                                        <input type="text" className="sinput" placeholder={t('ex: Cluj-Napoca')}
                                            value={settings.churchCity ?? ''}
                                            onChange={e => saveSettings({ churchCity: e.target.value })}
                                            onBlur={trimiteBiserica} />
                                    </div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label srow-title">{t('Parola de administrare')}</div>
                                        <div className="srow-hint">{t('Protejează modificarea imnurilor, importurile și ștergerea șabloanelor.')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <button className="sbtn-link" onClick={onForgotPassword}>{t('Am uitat parola…')}</button>
                                        <button className="sbtn" onClick={onChangePassword}><Lock className="icon-xs" /> {t('Schimbă parola')}</button>
                                    </div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Copie de siguranță')}</h3>
                                    <p>{t('Ca să recuperezi ce ai lucrat sau să muți totul pe alt calculator, de exemplu de pe laptopul de acasă pe cel din sală.')}</p>
                                </div>
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Imnurile')}</div>
                                        <div className="srow-hint">{t('Imnurile tale și corecturile. Încărcarea adaugă peste ce ai deja.')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <button className="sbtn" onClick={async () => {
                                            const p = await window.electron.dialog.saveJsonFile('backup-imnuri.json');
                                            if (p) {
                                                const r = await window.electron.db.exportJsonBackup(p);
                                                setImportStatus(t('Export reușit: {hymns} imnuri, {sections} secțiuni', { hymns: r.hymns, sections: r.sections }));
                                            }
                                        }}>
                                            <Download className="icon-xs" /> {t('Salvează imnurile')}
                                        </button>
                                        <button className="sbtn" onClick={() => adminGate.require(async () => {
                                            const p = await window.electron.dialog.selectJsonFile();
                                            if (p) {
                                                await window.electron.db.importJsonBackup(p);
                                                onCategoriesChanged();
                                                onHymnsChanged();
                                                setImportStatus(t('Import imnuri din JSON reușit!'));
                                            }
                                        }, t('Import bază de date (JSON)'))}>
                                            <Upload className="icon-xs" /> {t('Încarcă dintr-o copie')}
                                        </button>
                                    </div>
                                </div>
                                <div className="srow">
                                    <div className="srow-text">
                                        <div className="srow-label">{t('Setările')}</div>
                                        <div className="srow-hint">{t('Culori, fonturi, mărimi, fundaluri cu imaginile lor, volumul acompaniamentului, tema, limba și datele bisericii.')}</div>
                                    </div>
                                    <div className="srow-control">
                                        <button className="sbtn" onClick={async () => {
                                            const r = await window.electron.settings.exportToFile();
                                            if (!r) return;
                                            setImportStatus(r.imaginiLipsa.length
                                                ? t('Setările au fost salvate în „{fisier}”, fără imaginea „{img}”, care nu mai e pe calculator.', { fisier: r.fisier, img: r.imaginiLipsa.join('”, „') })
                                                : t('Setările au fost salvate în „{fisier}”.', { fisier: r.fisier }));
                                        }}>
                                            <Download className="icon-xs" /> {t('Salvează setările')}
                                        </button>
                                        <button className="sbtn" onClick={() => adminGate.require(async () => {
                                            const r = await window.electron.settings.importFromFile();
                                            if (!r) return;
                                            if (!('eroare' in r)) {
                                                setSettings(r.setari);
                                                document.documentElement.dataset.theme = r.setari.appTheme === 'light' ? 'light' : 'dark';
                                                if (r.setari.uiLanguage) setLang(r.setari.uiLanguage);
                                                if (r.grupe.includes('biserica')) trimiteBiserica();
                                            }
                                            setSetariIncarcate(r);
                                        }, t('Încarcă setările'))}>
                                            <Upload className="icon-xs" /> {t('Încarcă setările')}
                                        </button>
                                    </div>
                                </div>
                                <p className="scard-foot">
                                    {t('Nu se mută, pentru că țin de fiecare calculator: ecranele și etichetele lor, ieșirea sunetului, parola de administrare, poziția ferestrei. Videoclipurile de fundal nu intră în fișier, sunt prea mari.')}{' '}
                                    <button className="sbtn-link sbtn-inline" onClick={async () => {
                                        const p = await window.electron.dialog.saveFile('hymns-backup.db');
                                        if (p) {
                                            await window.electron.db.exportDb(p);
                                            setImportStatus(t('Baza de date cu imnuri exportată!'));
                                        }
                                    }}>
                                        {t('Salvează toată baza de date')}
                                    </button>
                                </p>
                                {importStatus && <div className="import-msg scard-msg">{importStatus}</div>}
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Legătura cu autorii')}</h3>
                                    <p>{t('Corecturile tale la imnuri pleacă singure, la două zile după ultima modificare. Răspunsurile autorilor apar în caseta din stânga, sub colecții.')}</p>
                                </div>
                                <div className="scard-body">
                                    <div className="sbtns">
                                        <button className="sbtn" onClick={() => setMessagesOpen(true)}>{t('Mesajele mele')}</button>
                                        <button className="sbtn" onClick={() => setFeedbackKind('bug')}>{t('Raportează o problemă')}</button>
                                        <button className="sbtn" onClick={() => setFeedbackKind('suggestion')}>{t('Sugerează o îmbunătățire')}</button>
                                    </div>
                                    {pendingFeedback > 0 && (
                                        <p className="srow-hint" style={{ marginTop: 8 }}>
                                            {pendingFeedback === 1
                                                ? t('{n} mesaj așteaptă să plece — nu era internet când le-ai scris. Se trimit automat.', { n: pendingFeedback })
                                                : t('{n} mesaje așteaptă să plece — nu era internet când le-ai scris. Se trimit automat.', { n: pendingFeedback })}
                                        </p>
                                    )}
                                </div>
                            </section>
                        </div>
                    )}

                    {activeTab === 'despre' && (
                        <div className="spage">
                            <div className="flex flex-col items-center gap-5 py-6 text-center">

                                {/* Logo + versiune */}
                                <img src={logoUrl} alt="" className="w-20 h-20" />
                                <h2 className="text-3xl font-black text-primary tracking-wide">AdventShow</h2>
                                <p className="text-fg/40 text-xs -mt-3">{t('versiunea {v}', { v: import.meta.env.VITE_APP_VERSION ?? '1.0.0' })}</p>
                                <IdentitateInstalare />
                                <button className="btn-clear" onClick={onShowHistory}>
                                    {t('Ce s-a schimbat în fiecare versiune')}
                                </button>

                                {/* Descriere */}
                                <p className="text-fg/70 text-sm leading-relaxed max-w-sm">
                                    {t('Aplicație gratuită și open-source pentru proiecția imnurilor și versetelor biblice în biserici.')}
                                </p>

                                <div className="border-t border-fg/10 w-full" />

                                {/* Ce include */}
                                <div className="text-sm text-fg/60 leading-relaxed max-w-sm w-full text-left">
                                    <p className="font-semibold text-fg/80 mb-2 text-center">{t('Ce include')}</p>
                                    <ul className="list-disc list-inside space-y-1">
                                        <li><strong>{t('1.345 de imnuri și cântări')}</strong> — {t('Imnuri Creștine, Imnuri Speciale, Licurici, Exploratori, Companioni, Tineret, Amicus')}</li>
                                        <li><strong>{t('Biblia Cornilescu')}</strong> — {t('66 cărți, 31.102 versete')}</li>
                                        <li>{t('Biblia în engleză (World English Bible)')}</li>
                                        <li>{t('Proiecție fullscreen pe ecran secundar')}</li>
                                        <li>{t('Redare video — fișiere locale și YouTube')}</li>
                                        <li>{t('Editor integrat, import PowerPoint, căutare')}</li>
                                        <li>{t('Actualizări automate — descarcă și instalează ultima versiune')}</li>
                                    </ul>
                                </div>

                                <div className="border-t border-fg/10 w-full" />

                                {/* Dezvoltatori */}
                                <div className="w-full max-w-sm">
                                    <p className="font-semibold text-fg/80 mb-3 text-center text-sm">{t('Dezvoltatori')}</p>
                                    <div className="flex flex-col gap-2">
                                        <div className="rounded-lg bg-fg/5 px-4 py-3 text-left">
                                            <p className="text-fg/90 font-semibold text-sm">Ovidius Zanfir</p>
                                            <p className="text-fg/40 text-xs mt-0.5">
                                                {t('Autor original, interfață, structura aplicației')}
                                            </p>
                                        </div>
                                        <div className="rounded-lg bg-fg/5 px-4 py-3 text-left">
                                            <p className="text-fg/90 font-semibold text-sm">Samy Balasa</p>
                                            <p className="text-fg/40 text-xs mt-0.5">
                                                {t('Dezvoltarea versiunilor recente: colecțiile noi de cântări, video & YouTube, căutarea în Biblie, Ceas, Anunțuri cu prezentări și șabloane, acompaniamentul instrumental al imnurilor — pentru când nu e pianist la biserică — cu trecerea strofelor pe melodie, corecturile care circulă între biserici și autori, parola și recuperarea ei, actualizarea automată pe canal stabil sau beta')}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="border-t border-fg/10 w-full" />

                                <button
                                    className="flex flex-col items-center gap-0.5 text-sm"
                                    onClick={() => window.electron.openExternal('https://adventhub.ro')}
                                >
                                    <span className="flex items-center gap-2 text-primary hover:text-primary/80 font-semibold transition-colors">
                                        <Globe className="icon-sm" /> adventhub.ro
                                    </span>
                                    <span className="text-fg/40 text-xs">{t('Toate proiectele noastre, într-un singur loc')}</span>
                                </button>

                                {/* Link GitHub */}
                                <a
                                    href="https://github.com/AdventTools"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 text-primary hover:text-primary/80 text-sm font-medium transition-colors"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M12 2C6.477 2 2 6.484 2 12.021c0 4.428 2.865 8.184 6.839 9.504.5.092.682-.217.682-.482 0-.237-.009-.868-.013-1.703-2.782.605-3.369-1.342-3.369-1.342-.454-1.154-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.026 2.747-1.026.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.741 0 .267.18.578.688.48C19.138 20.2 22 16.447 22 12.021 22 6.484 17.522 2 12 2z" />
                                    </svg>
                                    github.com/AdventTools
                                </a>

                                <div className="border-t border-fg/10 w-full" />

                                <p className="text-fg/25 text-xs">
                                    {t('Distribuit gratuit. Biblia Cornilescu — text în domeniu public.')}
                                </p>
                            </div>
                        </div>
                    )}

                    {activeTab === 'ajutor' && (
                        <div className="spage">
                            <header className="spage-head">
                                <h2>{t('Ajutor')}</h2>
                                <p>{t('Cum se lucrează cu aplicația, tastele și ce faci când ceva nu merge.')}</p>
                            </header>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Cum ajunge textul pe ecranul mare')}</h3>
                                    <p>{t('Doi pași, mereu aceiași: întâi pregătești, apoi trimiți.')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row">
                                        <kbd>1</kbd>
                                        <span>{t('Alegi imnul sau versetul din listă. Apare în panoul de previzualizare, din dreapta. Congregația NU vede încă nimic.')}</span>
                                    </div>
                                    <div className="help-row">
                                        <kbd>2</kbd>
                                        <span>{t('Apeși')} <kbd>Enter</kbd> {t('sau „Proiectează". Abia acum apare pe ecranul mare.')}</span>
                                    </div>
                                    <div className="help-row">
                                        <kbd>3</kbd>
                                        <span>{t('Treci prin strofe cu')} <kbd>→</kbd> {t('și')} <kbd>←</kbd>. {t('Poți pregăti următorul imn în timp ce unul e pe ecran: alege-l din listă și apasă')} <kbd>Enter</kbd> {t('când vrei să-l schimbi.')}</span>
                                    </div>
                                    <div className="help-row">
                                        <kbd>4</kbd>
                                        <span><kbd>Esc</kbd> {t('stinge ecranul mare.')}</span>
                                    </div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Taste — când NU proiectezi')}</h3>
                                    <p>{t('Pentru pregătit repede, fără mouse.')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>/</kbd>
                                        <span>{t('Sare în câmpul de căutare și selectează ce era scris — poți tasta direct numărul.')}</span></div>
                                    <div className="help-row"><kbd>↑</kbd><kbd>↓</kbd>
                                        <span>{t('Treci prin lista de imnuri sau prin versete; fiecare apăsare le arată în previzualizare.')}</span></div>
                                    <div className="help-row"><kbd>Enter</kbd>
                                        <span>{t('Trimite pe ecran ce e în previzualizare.')}</span></div>
                                    <div className="help-row"><kbd>Esc</kbd>
                                        <span>{t('Golește previzualizarea și câmpurile de căutare.')}</span></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Taste — în timpul proiecției')}</h3>
                                    <p>{t('Merg și din fereastra principală, și din fereastra de control.')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>→</kbd><kbd>PgDn</kbd><kbd>{t('Spațiu')}</kbd>
                                        <span>{t('Strofa următoare.')}</span></div>
                                    <div className="help-row"><kbd>←</kbd><kbd>PgUp</kbd>
                                        <span>{t('Strofa anterioară.')}</span></div>
                                    <div className="help-row"><kbd>+</kbd><kbd>−</kbd>
                                        <span>{t('Mărește sau micșorează textul de pe ecranul mare, doar pentru imnul de pe ecran (la Biblie, până închizi proiecția). Mărimea obișnuită se alege în Setări. Dacă o strofă lungă nu încape, aplicația o micșorează oricum singură.')}</span></div>
                                    <div className="help-row"><kbd>Enter</kbd>
                                        <span>{t('Trece pe ecran imnul pregătit între timp.')}</span></div>
                                    <div className="help-row"><kbd>Esc</kbd>
                                        <span>{t('Stinge ecranul mare.')}</span></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Taste — la video')}</h3>
                                    <p>{t('În fila Video, cu un film încărcat.')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>{t('Spațiu')}</kbd><span>{t('Pornește sau oprește filmul.')}</span></div>
                                    <div className="help-row"><kbd>←</kbd><kbd>→</kbd>
                                        <span>{t('Înapoi / înainte 5 secunde. Cu')} <kbd>Shift</kbd> {t('apăsat, 30 de secunde.')}</span></div>
                                    <div className="help-row"><kbd>↑</kbd><kbd>↓</kbd><span>{t('Sunetul mai tare sau mai încet.')}</span></div>
                                    <div className="help-row"><kbd>M</kbd><span>{t('Taie sau repune sunetul.')}</span></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Anunțuri și prezentări')}</h3>
                                    <p>{t('Filele Anunțuri și Ceas ocupă singure ecranul mare.')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>←</kbd><kbd>→</kbd>
                                        <span>{t('Trec prin slide-urile prezentării proiectate.')}</span></div>
                                    <div className="help-row"><kbd>Esc</kbd>
                                        <span>{t('Prima apăsare închide editorul mare, a doua stinge ecranul.')}</span></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Colecțiile de imnuri')}</h3>
                                    <p>{t('Două dintre ele au reguli aparte, și e bine să le știi.')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>1</kbd>
                                        <span><strong>{t('Cărțile')}</strong> {t('— Imnuri Creștine, Licurici, Exploratori, Companioni, Tineret, Amicus. Le ținem noi la zi. Dacă schimbi ceva într-un imn de aici, varianta ta rămâne a ta: o corectură venită de la noi nu ți-o mai suprascrie, ci te întreabă.')}</span></div>
                                    <div className="help-row"><kbd>2</kbd>
                                        <span><strong>{t('Imnuri Speciale')}</strong> {t('— colecția oficială de cântări care nu sunt în cărți. Numerele le dăm noi.')}</span></div>
                                    <div className="help-row"><kbd>3</kbd>
                                        <span><strong>{t('Imnurile mele')}</strong> {t('— a ta. Tot ce adaugi ajunge aici și noi nu scriem niciodată în ea. În schimb, ce pui aici pleacă spre noi ca propunere, la două zile după ultima modificare; dacă o acceptăm, imnul intră în colecția oficială și ești anunțat.')}</span></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Adăugarea imnurilor')}</h3>
                                    <p>{t('Butonul')} <strong>+</strong> {t('din capul ferestrei, la Imnuri.')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Scriu eu un imn nou')}</strong> {t('— editorul gol, cu strofe și refrene.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Din fișiere PowerPoint')}</strong> {t('— un fișier sau mai multe. La un singur fișier, imnul se deschide pe loc în editor, ca să-l îndrepți imediat.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Dintr-un folder întreg')}</strong> {t('— pentru zeci sau sute deodată. Toate rămân marcate cu un punct portocaliu: conversia din slide-uri greșește des. Le găsești adunate în caseta din stânga, sub colecții, și le citești pe rând.')}</span></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Caseta din stânga, sub colecții')}</h3>
                                    <p>{t('Apare doar când chiar te așteaptă ceva, câte un mesaj pe rând. Adună:')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>·</kbd>
                                        <span>{t('Imnurile la care alegi între varianta ta și una oficială nouă (au și un punct albastru în listă).')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span>{t('Răspunsurile autorilor la problemele și sugestiile trimise de pe acest calculator.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span>{t('Ce au hotărât autorii cu imnurile și corecturile pe care le-ai trimis.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span>{t('Noutățile de la AdventShow.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span>{t('Imnurile aduse din PowerPoint și încă necitite.')}</span></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Actualizări')}</h3>
                                    <p>{t('Setări → Administrare.')}</p>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Stabil')}</strong> {t('e canalul recomandat.')} <strong>{t('Beta')}</strong> {t('îți dă versiunile cu câteva zile mai devreme.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span>{t('O actualizare marcată obligatorie se descarcă singură, dar')}
                                            <strong> {t('nu se instalează peste o proiecție în curs')}</strong> —
                                            {t('așteaptă să stingi ecranul.')}</span></div>
                                </div>
                            </section>

                            <section className="scard">
                                <div className="scard-head">
                                    <h3>{t('Când ceva nu merge')}</h3>
                                </div>
                                <div className="help-shortcuts">
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Nu apare nimic pe ecranul mare')}</strong> {t('— Setări → Proiecție: alege ecranul corect; „Arată etichetele” îți arată pe fiecare monitor care e care.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Filmul merge fără sunet')}</strong> {t('— Setări → Proiecție → Sunetul videoclipurilor → „Detectează dispozitive" și alege ieșirea pe care e legat ecranul.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Nu se descarcă de pe YouTube')}</strong> {t('— în tabul Video, la „Link YouTube”, apare un buton de actualizare dacă unealta e veche; o găsești și în Setări → Descărcări de pe YouTube.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Ai pierdut un imn adăugat')}</strong> {t('— caută-l în „Imnurile mele"; tot ce adaugi ajunge acolo.')}</span></div>
                                    <div className="help-row"><kbd>·</kbd>
                                        <span><strong>{t('Altceva')}</strong> {t('— gândacul din bara de sus, pentru o problemă, sau becul, pentru o sugestie.')}</span></div>
                                </div>
                            </section>

                        </div>
                    )}

                </div>
            </div>

            {messagesOpen && (
                <MessagesModal onClose={() => setMessagesOpen(false)} />
            )}

            {setariIncarcate && (
                <SetariIncarcateModal rezultat={setariIncarcate}
                    onFundal={() => { setSetariIncarcate(null); setActiveTab('fundal'); }}
                    onClose={() => setSetariIncarcate(null)} />
            )}

            {feedbackKind && (
                <FeedbackModal
                    initialKind={feedbackKind}
                    onClose={() => {
                        setFeedbackKind(null);
                        window.electron.feedback.pending().then(setPendingFeedback).catch(() => { });
                    }}
                    onSent={msg => showToast(msg)}
                />
            )}
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Timer panel — countdown (default) / stopwatch / clock, projected full-screen
// ═════════════════════════════════════════════════════════════════════════════

// Următoarea apariție a orei HH:MM: azi dacă mai e în viitor (sau trecută cu
// sub un minut → acum), altfel mâine. Fără surprize la miezul nopții.
function nextClockOccurrence(hh: number, mm: number): { epoch: number; tomorrow: boolean } {
    const d = new Date();
    d.setHours(hh, mm, 0, 0);
    let epoch = d.getTime();
    let tomorrow = false;
    if (epoch < Date.now() - 60_000) { epoch += 24 * 60 * 60 * 1000; tomorrow = true; }
    return { epoch, tomorrow };
}

// Format H:MM:SS (fără oră când e zero → M:SS) — identic cu cel de pe proiecție,
// ca previzualizarea și ecranul să afișeze exact același text.
function fmtTimerMs(ms: number): string {
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Starea ceasului trăiește la nivel de MODUL (nu doar în TimerPanel), pentru că
// TimerPanel se demontează la schimbarea tabului. Astfel:
//  • numărătoarea programată pornește chiar dacă operatorul e pe alt tab;
//  • la revenirea pe tabul Ceas, panoul reflectă ce e live acum.
const timerCtl: {
    timeoutId: ReturnType<typeof setTimeout> | null;
    armed: { fireAtEpochMs: number; label: string } | null;
    live: import('./vite-env').ProjectionTimerData | null;
    anchor: { targetEpochMs?: number; startEpochMs?: number };
    sync: (() => void) | null;
} = { timeoutId: null, armed: null, live: null, anchor: {}, sync: null };

function TimerPanel() {
    const t = useT();
    const [mode, setMode] = useState<'countdown' | 'stopwatch' | 'clock'>(timerCtl.live?.mode ?? 'countdown');
    const [minutes, setMinutes] = useState(5);
    const [seconds, setSeconds] = useState(0);
    const [title, setTitle] = useState('');
    const [zeroMessage, setZeroMessage] = useState('');
    const [afterZero, setAfterZero] = useState<'stay' | 'black' | 'stop'>('stay');
    const [afterZeroStopSec, setAfterZeroStopSec] = useState(30);
    const [hideTitleAtZero, setHideTitleAtZero] = useState(false);
    const [zeroImage, setZeroImage] = useState('');
    // previzualizarea arată finalul (mesaj / imagine) fără să proiecteze nimic
    const [previewEnd, setPreviewEnd] = useState(false);
    const [clock24h, setClock24h] = useState(true);
    const [clockShowSeconds, setClockShowSeconds] = useState(false);
    const [clockAnalog, setClockAnalog] = useState(false);
    const [running, setRunning] = useState(timerCtl.live ? timerCtl.live.running !== false : false);
    const [projected, setProjected] = useState(!!timerCtl.live);
    const [bgChoice, setBgChoice] = useState<BgChoice>({ kind: 'preset', css: '' });

    // Pornire numărătoare: acum / numără până la ora X / automat la ora X
    const [startMode, setStartMode] = useState<'now' | 'until' | 'at'>('now');
    const [untilHH, setUntilHH] = useState(10);
    const [untilMM, setUntilMM] = useState(0);
    const [atHH, setAtHH] = useState(9);
    const [atMM, setAtMM] = useState(50);
    // numărătoare programată armată (supraviețuiește schimbării de tab prin timerCtl)
    const [scheduled, setScheduled] = useState<{ fireAtEpochMs: number; label: string } | null>(timerCtl.armed);

    // Anchors for the currently projected timer (so Pause can freeze accurately)
    const anchorRef = useRef<{ targetEpochMs?: number; startEpochMs?: number }>({});
    // ultima trimitere — ca schimbarea fundalului să se aplice LIVE fără a
    // reseta ancorele cronometrului
    const lastSentRef = useRef<import('./vite-env').ProjectionTimerData | null>(null);

    const durationMs = Math.max(0, (minutes * 60 + seconds) * 1000);

    const bgRef = useRef(bgChoice);
    bgRef.current = bgChoice;
    const send = useCallback((data: import('./vite-env').ProjectionTimerData) => {
        const payload = { ...data, background: bgToPayload(bgRef.current) };
        lastSentRef.current = payload;
        timerCtl.live = payload;   // persistă pentru remontarea panoului (schimbare de tab)
        window.electron.projection.showTimer(payload);
        setProjected(true);
        liveBus.notify();
    }, []);

    // fundal schimbat în timp ce proiecția rulează → retrimite același payload
    // cu noul fundal (ancorele rămân, ceasul nu sare)
    useEffect(() => {
        if (!projected || !lastSentRef.current) return;
        const payload = { ...lastSentRef.current, background: bgToPayload(bgChoice) };
        lastSentRef.current = payload;
        timerCtl.live = payload;
        window.electron.projection.showTimer(payload);
    }, [bgChoice, projected]);

    // Titlul, mesajul de final și opțiunile lor, schimbate cât rulează, ajung pe
    // proiecție fără să mai apeși ceva. Canal fără focus: tastele rămân în casetă.
    useEffect(() => {
        const live = lastSentRef.current;
        if (!projected || !live) return;
        const payload: import('./vite-env').ProjectionTimerData = {
            ...live,
            title: title || undefined,
            ...(live.mode === 'countdown'
                ? { zeroMessage: zeroMessage || undefined, afterZero, afterZeroSeconds: afterZeroStopSec, hideTitleAtZero, zeroImage: zeroImage || undefined }
                : {}),
        };
        lastSentRef.current = payload;
        timerCtl.live = payload;
        window.electron.projection.updateTimer(payload);
    }, [title, zeroMessage, afterZero, afterZeroStopSec, hideTitleAtZero, zeroImage, projected]);

    // proiectează o numărătoare cu ținta dată (folosit și de „până la ora X")
    const projectCountdown = useCallback((targetEpochMs: number) => {
        anchorRef.current = { targetEpochMs };
        timerCtl.anchor = anchorRef.current;
        setRunning(true);
        send({ mode: 'countdown', targetEpochMs, running: true, title: title || undefined, zeroMessage: zeroMessage || undefined, afterZero, afterZeroSeconds: afterZeroStopSec, hideTitleAtZero, zeroImage: zeroImage || undefined });
    }, [title, zeroMessage, afterZero, afterZeroStopSec, hideTitleAtZero, zeroImage, send]);

    const startCountdown = useCallback(() => projectCountdown(Date.now() + durationMs), [durationMs, projectCountdown]);

    const startStopwatch = useCallback(() => {
        const start = Date.now();
        anchorRef.current = { startEpochMs: start };
        timerCtl.anchor = anchorRef.current;
        setRunning(true);
        send({ mode: 'stopwatch', startEpochMs: start, running: true, title: title || undefined });
    }, [title, send]);

    const showClock = useCallback(() => {
        setRunning(true);
        send({
            mode: 'clock', running: true, title: title || undefined,
            clock24h, clockShowSeconds, clockAnalog,
        });
    }, [title, clock24h, clockShowSeconds, clockAnalog, send]);

    const pause = useCallback(() => {
        const now = Date.now();
        if (mode === 'countdown' && anchorRef.current.targetEpochMs != null) {
            const remaining = Math.max(0, anchorRef.current.targetEpochMs - now);
            setRunning(false);
            send({ mode: 'countdown', running: false, frozenValueMs: remaining, title: title || undefined, zeroMessage: zeroMessage || undefined, afterZero, afterZeroSeconds: afterZeroStopSec, hideTitleAtZero, zeroImage: zeroImage || undefined });
        } else if (mode === 'stopwatch' && anchorRef.current.startEpochMs != null) {
            const elapsed = now - anchorRef.current.startEpochMs;
            setRunning(false);
            send({ mode: 'stopwatch', running: false, frozenValueMs: elapsed, title: title || undefined });
        }
    }, [mode, title, zeroMessage, afterZero, afterZeroStopSec, hideTitleAtZero, zeroImage, send]);

    // „Continuă" reia din valoarea ÎNGHEȚATĂ la pauză (nu de la capăt): ancorează
    // o țintă/start nou care produce exact timpul rămas/scurs de la pauză.
    const resume = useCallback(() => {
        const frozen = lastSentRef.current?.frozenValueMs;
        if (mode === 'countdown') {
            projectCountdown(Date.now() + (frozen ?? durationMs));
        } else if (mode === 'stopwatch') {
            const start = Date.now() - (frozen ?? 0);
            anchorRef.current = { startEpochMs: start };
            timerCtl.anchor = anchorRef.current;
            setRunning(true);
            send({ mode: 'stopwatch', startEpochMs: start, running: true, title: title || undefined });
        }
    }, [mode, durationMs, title, projectCountdown, send]);

    // programează pornirea automată a numărătorii la ora atHH:atMM. Timerul stă în
    // timerCtl (nivel modul) ca să pornească și dacă operatorul e pe alt tab.
    const scheduleAt = useCallback(() => {
        const { epoch, tomorrow } = nextClockOccurrence(atHH, atMM);
        const pad = (n: number) => String(n).padStart(2, '0');
        const label = tomorrow
            ? t('mâine la {hh}:{mm}', { hh: pad(atHH), mm: pad(atMM) })
            : t('la {hh}:{mm}', { hh: pad(atHH), mm: pad(atMM) });
        const durMs = durationMs, ttl = title, z = zeroMessage, az = afterZero, azs = afterZeroStopSec, hz = hideTitleAtZero, zi = zeroImage, bg = bgToPayload(bgRef.current);
        if (timerCtl.timeoutId) clearTimeout(timerCtl.timeoutId);
        timerCtl.armed = { fireAtEpochMs: epoch, label };
        timerCtl.timeoutId = setTimeout(() => {
            timerCtl.timeoutId = null;
            timerCtl.armed = null;
            const target = Date.now() + durMs;
            timerCtl.anchor = { targetEpochMs: target };
            const payload: import('./vite-env').ProjectionTimerData = {
                mode: 'countdown', targetEpochMs: target, running: true,
                title: ttl || undefined, zeroMessage: z || undefined,
                afterZero: az, afterZeroSeconds: azs, hideTitleAtZero: hz, zeroImage: zi || undefined, background: bg,
            };
            timerCtl.live = payload;
            window.electron.projection.showTimer(payload);
            timerCtl.sync?.();   // dacă panoul e montat, își reîmprospătează starea
            liveBus.notify();
        }, Math.max(0, epoch - Date.now()));
        setScheduled(timerCtl.armed);
    }, [atHH, atMM, durationMs, title, zeroMessage, afterZero, afterZeroStopSec, hideTitleAtZero, zeroImage, t]);

    const cancelSchedule = useCallback(() => {
        if (timerCtl.timeoutId) { clearTimeout(timerCtl.timeoutId); timerCtl.timeoutId = null; }
        timerCtl.armed = null;
        setScheduled(null);
    }, []);

    const start = useCallback(() => {
        if (mode === 'stopwatch') { startStopwatch(); return; }
        if (mode === 'clock') { showClock(); return; }
        // countdown
        if (startMode === 'until') projectCountdown(nextClockOccurrence(untilHH, untilMM).epoch);
        else if (startMode === 'at') scheduleAt();
        else startCountdown();
    }, [mode, startMode, untilHH, untilMM, startStopwatch, showClock, projectCountdown, scheduleAt, startCountdown]);

    const stop = useCallback(() => {
        if (timerCtl.timeoutId) { clearTimeout(timerCtl.timeoutId); timerCtl.timeoutId = null; }
        timerCtl.armed = null;
        timerCtl.live = null;
        timerCtl.anchor = {};
        setScheduled(null);
        setRunning(false);
        setProjected(false);
        anchorRef.current = {};
        window.electron.projection.close();
        liveBus.notify();
    }, []);

    // Esc oprește și ceasul/cronometrul; iar dacă proiecția se închide pe altă
    // cale (Esc pe ecranul de proiecție), starea panoului se resetează și ea
    useEffect(() => {
        realtimeCtl.projected = projected;
        realtimeCtl.stop = stop;
        realtimeCtl.notifyClosed = () => {
            timerCtl.live = null;
            timerCtl.anchor = {};
            setProjected(false);
            setRunning(false);
            anchorRef.current = {};
            liveBus.notify();
        };
        return () => { realtimeCtl.projected = false; };
    }, [projected, stop]);

    // Resincronizare panou ↔ timerCtl: la montare (revenire pe tab) preia ce e
    // live/armat acum; iar numărătoarea programată care pornește cât panoul e
    // montat îl anunță prin timerCtl.sync().
    useEffect(() => {
        const pull = () => {
            if (timerCtl.live) {
                lastSentRef.current = timerCtl.live;
                anchorRef.current = timerCtl.anchor;
                setMode(timerCtl.live.mode);
                setTitle(timerCtl.live.title ?? '');
                setZeroMessage(timerCtl.live.zeroMessage ?? '');
                if (timerCtl.live.afterZero) setAfterZero(timerCtl.live.afterZero);
                if (timerCtl.live.afterZeroSeconds != null) setAfterZeroStopSec(timerCtl.live.afterZeroSeconds);
                setHideTitleAtZero(timerCtl.live.hideTitleAtZero === true);
                setZeroImage(timerCtl.live.zeroImage ?? '');
                setProjected(true);
                setRunning(timerCtl.live.running !== false);
                setScheduled(null);
            }
            setScheduled(timerCtl.armed);
        };
        pull();
        timerCtl.sync = pull;
        return () => { if (timerCtl.sync === pull) timerCtl.sync = null; };
    }, []);

    const presets = [1, 3, 5, 10, 15, 20];

    // ── Previzualizare live (coloana din dreapta) ────────────────────────────
    const [projBg, setProjBg] = useState<{ bgType?: string; bgColor?: string; bgImagePath?: string }>({});
    const [, setNowTick] = useState(0);
    useEffect(() => {
        window.electron.settings.get().then(s => setProjBg({ bgType: s.bgType, bgColor: s.bgColor, bgImagePath: s.bgImagePath })).catch(() => { });
    }, []);
    // ticăie o dată pe secundă cât timp e ceva de arătat live: ceasul, o
    // numărătoare/cronometru proiectate și pornite, sau o programare armată
    useEffect(() => {
        const liveTick = mode === 'clock' || (projected && running) || !!scheduled;
        if (!liveTick) return;
        const id = setInterval(() => setNowTick(n => n + 1), 1000);
        return () => clearInterval(id);
    }, [mode, projected, running, scheduled]);
    const previewBg = (() => {
        const b = bgToPayload(bgChoice);
        if (b) return b.type === 'image' ? `url('localfile://${encodeURI(b.value)}') center / cover no-repeat` : b.value;
        if (projBg.bgType === 'image' && projBg.bgImagePath) return `url('localfile://${encodeURI(projBg.bgImagePath)}') center / cover no-repeat`;
        return projBg.bgColor || '#000000';
    })();
    // timpul brut pe care îl arată proiecția ACUM (live când e proiectat, din ancore)
    const previewMs = (() => {
        if (mode === 'countdown') {
            if (projected) return running
                ? Math.max(0, (anchorRef.current.targetEpochMs ?? Date.now()) - Date.now())
                : (lastSentRef.current?.frozenValueMs ?? 0);
            if (startMode === 'until') return Math.max(0, nextClockOccurrence(untilHH, untilMM).epoch - Date.now());
            return durationMs;
        }
        if (mode === 'stopwatch') {
            if (projected) return running
                ? Date.now() - (anchorRef.current.startEpochMs ?? Date.now())
                : (lastSentRef.current?.frozenValueMs ?? 0);
            return 0;
        }
        return 0;
    })();
    const previewAtZero = mode === 'countdown' && projected && running && previewMs <= 0;
    const previewWarn = mode === 'countdown' && projected && running && previewMs > 0 && previewMs < 60_000;
    const showEndPreview = mode === 'countdown' && (previewEnd || previewAtZero);
    const endTitleShown = !!title && !((zeroImage || zeroMessage) && hideTitleAtZero);
    const previewClockText = (() => {
        const d = new Date(); let h = d.getHours();
        const mm = String(d.getMinutes()).padStart(2, '0'); const ss = String(d.getSeconds()).padStart(2, '0');
        let ap = ''; if (!clock24h) { ap = h >= 12 ? ' PM' : ' AM'; h = h % 12 || 12; }
        return `${h}:${mm}${clockShowSeconds ? ':' + ss : ''}${ap}`;
    })();
    const previewTime = mode === 'clock'
        ? previewClockText
        : fmtTimerMs(previewMs);
    // echivalentul în minute pentru „numără până la ora X" (afișat live)
    const untilEquivMin = Math.max(0, Math.round((nextClockOccurrence(untilHH, untilMM).epoch - Date.now()) / 60_000));
    // cât mai e până pornește numărătoarea programată
    const scheduledInMs = scheduled ? Math.max(0, scheduled.fireAtEpochMs - Date.now()) : 0;

    return (
        <div className="content-inner timer-panel rt-host">
          <div className="rt-layout">
            <div className="rt-left">
            <div className="timer-mode-switch">
                {(['countdown', 'stopwatch', 'clock'] as const).map(m => (
                    <button
                        key={m}
                        className={`timer-mode-btn ${mode === m ? 'active' : ''}`}
                        onClick={() => { setMode(m); setRunning(false); }}
                    >
                        {m === 'countdown' ? t('Numărătoare inversă') : m === 'stopwatch' ? t('Cronometru') : t('Ceas')}
                    </button>
                ))}
            </div>

            {mode === 'countdown' && (
                <div className="timer-section">
                    <label className="timer-label">{t('Presetări')}</label>
                    <div className="timer-presets">
                        {presets.map(p => (
                            <button key={p} className="timer-preset-btn" onClick={() => { setMinutes(p); setSeconds(0); }}>
                                {p} {t('min')}
                            </button>
                        ))}
                    </div>
                    <label className="timer-label">{t('Cât ține')}</label>
                    <div className={`timer-duration ${startMode === 'until' ? 'is-disabled' : ''}`}>
                        <input type="number" min={0} max={599} value={minutes} disabled={startMode === 'until'}
                            onChange={e => setMinutes(Math.max(0, Math.min(599, parseInt(e.target.value) || 0)))} />
                        <span>{t('min')}</span>
                        <input type="number" min={0} max={59} value={seconds} disabled={startMode === 'until'}
                            onChange={e => setSeconds(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))} />
                        <span>{t('sec')}</span>
                    </div>
                    {startMode === 'until' && (
                        <div className="timer-hint-sm">
                            {t('Nu o mai stabilești tu: ai ales să se termine la o oră anume, deci durata iese din calcul singură.')}
                        </div>
                    )}

                    <label className="timer-label">{t('Când pornește')}</label>
                    <div className="timer-start-modes">
                        <label className="timer-radio">
                            <input type="radio" name="startMode" checked={startMode === 'now'} onChange={() => setStartMode('now')} />
                            <span>{t('Acum — pornește când apeși „Proiectează”')}</span>
                        </label>
                        <label className="timer-radio">
                            <input type="radio" name="startMode" checked={startMode === 'until'} onChange={() => setStartMode('until')} />
                            <span>{t('Acum, dar se oprește fix la ora')}</span>
                            <input className="timer-time-input" type="number" min={0} max={23} value={untilHH}
                                onFocus={() => setStartMode('until')}
                                onChange={e => setUntilHH(Math.max(0, Math.min(23, parseInt(e.target.value) || 0)))} />
                            <span className="timer-colon">:</span>
                            <input className="timer-time-input" type="number" min={0} max={59} value={untilMM}
                                onFocus={() => setStartMode('until')}
                                onChange={e => setUntilMM(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))} />
                        </label>
                        {startMode === 'until' && (
                            <div className="timer-hint-sm">
                                {t('Pentru „mai avem X minute până începe programul": pui ora de început, iar aplicația socotește cât mai e. Acum ar fi ≈ {n} min{tomorrow}.', {
                                    n: untilEquivMin,
                                    tomorrow: nextClockOccurrence(untilHH, untilMM).tomorrow ? t(' (mâine)') : '',
                                })}
                            </div>
                        )}
                        <label className="timer-radio">
                            <input type="radio" name="startMode" checked={startMode === 'at'} onChange={() => setStartMode('at')} />
                            <span>{t('Mai târziu, singură, la ora')}</span>
                            <input className="timer-time-input" type="number" min={0} max={23} value={atHH}
                                onFocus={() => setStartMode('at')}
                                onChange={e => setAtHH(Math.max(0, Math.min(23, parseInt(e.target.value) || 0)))} />
                            <span className="timer-colon">:</span>
                            <input className="timer-time-input" type="number" min={0} max={59} value={atMM}
                                onFocus={() => setStartMode('at')}
                                onChange={e => setAtMM(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))} />
                        </label>
                        {startMode === 'at' && (
                            <div className="timer-hint-sm">{t('Numărătoarea de {dur} pornește singură {tomorrow}la {hh}:{mm}.', {
                                dur: fmtTimerMs(durationMs),
                                tomorrow: nextClockOccurrence(atHH, atMM).tomorrow ? t('mâine ') : '',
                                hh: String(atHH).padStart(2, '0'),
                                mm: String(atMM).padStart(2, '0'),
                            })}</div>
                        )}
                    </div>

                    <label className="timer-label">{t('Mesaj la final (opțional)')}</label>
                    <input className="timer-text-input" type="text" placeholder={t('ex: Bine ați venit!')}
                        value={zeroMessage} onChange={e => setZeroMessage(e.target.value)} />
                    <div className="timer-zero-image">
                        {zeroImage ? (<>
                            <img src={`localfile://${encodeURI(zeroImage)}`} alt="" />
                            <span className="timer-hint-sm">{t('La final apare imaginea, în locul mesajului.')}</span>
                            <button className="btn-sm" onClick={() => setZeroImage('')}>{t('Scoate imaginea')}</button>
                        </>) : (
                            <button className="btn-sm" onClick={async () => {
                                const p = await window.electron.dialog.pickMedia('image');
                                if (p) setZeroImage(p);
                            }}>{t('Sau o imagine la final…')}</button>
                        )}
                    </div>
                    {(zeroMessage || zeroImage) && (
                        <label className="timer-checkbox">
                            <input type="checkbox" checked={hideTitleAtZero} onChange={e => setHideTitleAtZero(e.target.checked)} />
                            {t('La final fără titlu')}
                        </label>
                    )}

                    <label className="timer-label">{t('După terminare')}</label>
                    <div className="timer-after-zero">
                        <select className="timer-text-input" value={afterZero}
                            onChange={e => setAfterZero(e.target.value as 'stay' | 'black' | 'stop')}>
                            <option value="stay">{t('Rămâne mesajul')}</option>
                            <option value="black">{t('Ecran negru')}</option>
                            <option value="stop">{t('Oprește proiecția')}</option>
                        </select>
                        {afterZero === 'stop' && (
                            <span className="timer-after-zero-sec">
                                {t('după')}
                                <input className="timer-time-input" type="number" min={0} max={600} value={afterZeroStopSec}
                                    onChange={e => setAfterZeroStopSec(Math.max(0, Math.min(600, parseInt(e.target.value) || 0)))} />
                                {t('sec')}
                            </span>
                        )}
                    </div>
                    {afterZero === 'black' && (
                        <div className="timer-hint">{t('La zero ecranul devine negru (fără text).')}</div>
                    )}
                    {afterZero === 'stop' && (
                        <div className="timer-hint">{t('La zero proiecția se închide automat după {n} sec.', { n: afterZeroStopSec })}</div>
                    )}
                </div>
            )}

            {mode === 'clock' && (
                <div className="timer-section">
                    <label className="timer-label">{t('Tip ceas')}</label>
                    <div className="timer-mode-switch">
                        <button
                            className={`timer-mode-btn ${!clockAnalog ? 'active' : ''}`}
                            onClick={() => setClockAnalog(false)}
                        >
                            {t('Digital')}
                        </button>
                        <button
                            className={`timer-mode-btn ${clockAnalog ? 'active' : ''}`}
                            onClick={() => setClockAnalog(true)}
                        >
                            {t('Analogic')}
                        </button>
                    </div>
                    <label className="timer-checkbox">
                        <input type="checkbox" checked={clockShowSeconds} onChange={e => setClockShowSeconds(e.target.checked)} />
                        {t('Afișează secundele')}
                    </label>
                    {!clockAnalog && (
                        <label className="timer-checkbox">
                            <input type="checkbox" checked={clock24h} onChange={e => setClock24h(e.target.checked)} />
                            {t('Format 24 de ore')}
                        </label>
                    )}
                </div>
            )}

            <div className="timer-section">
                <label className="timer-label">{t('Titlu (opțional)')}</label>
                <input className="timer-text-input" type="text"
                    placeholder={mode === 'countdown' ? t('ex: Serviciul începe în')
                        : mode === 'stopwatch' ? t('ex: Timp scurs')
                            : t('ex: Bine ați venit!')}
                    value={title} onChange={e => setTitle(e.target.value)} />
            </div>

            <div className="timer-section">
                <BackgroundPicker bg={bgChoice} onChange={setBgChoice} />
            </div>

            {scheduled ? (
                <div className="timer-scheduled">
                    <div className="timer-scheduled-info">
                        <strong>{t('Programat {label}', { label: scheduled.label })}</strong>
                        <span>{t('Pornește în {dur} — proiecția pornește singură.', { dur: fmtTimerMs(scheduledInMs) })}</span>
                    </div>
                    <button className="btn-sm timer-stop" onClick={cancelSchedule}>{t('Anulează')}</button>
                </div>
            ) : (
                <div className="timer-actions">
                    {!projected || mode === 'clock' ? (
                        <button className="btn-project timer-start" onClick={start}>
                            {mode === 'clock' ? t('Proiectează ceasul')
                                : (mode === 'countdown' && startMode === 'at') ? t('Programează')
                                    : t('Proiectează')}
                        </button>
                    ) : running ? (
                        previewAtZero ? (
                            <button className="btn-project timer-start" onClick={startCountdown}>{t('Repornește')}</button>
                        ) : (
                            <button className="btn-sm timer-pause" onClick={pause}>{t('Pauză')}</button>
                        )
                    ) : (
                        <button className="btn-project timer-start" onClick={resume}>{t('Continuă')}</button>
                    )}
                    {projected && (
                        <button className="btn-sm timer-stop" onClick={stop}>{t('Oprește')}</button>
                    )}
                </div>
            )}
            <p className="timer-hint">
                {mode === 'countdown' ? t('Numărătoarea inversă apare pe ecranul de proiecție.')
                    : mode === 'stopwatch' ? t('Cronometrul pornește de la zero și urcă.')
                        : t('Se afișează ora curentă pe ecranul de proiecție.')}
            </p>
            </div>

            <div className="rt-right">
                <div className="rt-preview-head">
                    <label className="timer-label">{t('Previzualizare (cum apare pe ecran)')}</label>
                    {mode === 'countdown' && !previewAtZero && (
                        <button className="btn-sm" onClick={() => setPreviewEnd(v => !v)}>
                            {previewEnd ? t('Vezi numărătoarea') : t('Vezi finalul')}
                        </button>
                    )}
                </div>
                <div className="rt-preview" style={{ background: showEndPreview && afterZero === 'black' ? '#000' : previewBg }}>
                    {showEndPreview ? (
                        afterZero === 'black' ? (
                            <div className="rt-preview-center"><div className="rt-preview-note">{t('(ecran negru)')}</div></div>
                        ) : (
                            <div className="rt-preview-center">
                                {endTitleShown && <div className="rt-preview-title">{title}</div>}
                                {zeroImage ? (
                                    <img className="rt-preview-endimg" src={`localfile://${encodeURI(zeroImage)}`} alt="" />
                                ) : zeroMessage ? (
                                    <div className="rt-preview-endmsg" style={{ fontSize: `${zeroMessageSize(zeroMessage, endTitleShown)}cqi` }}>{zeroMessage}</div>
                                ) : (
                                    <div className="rt-preview-time">0:00</div>
                                )}
                            </div>
                        )
                    ) : (
                        <div className="rt-preview-center">
                            {title && <div className="rt-preview-title">{title}</div>}
                            <div className="rt-preview-time" style={{ color: previewWarn ? '#f59e0b' : undefined }}>{previewTime}</div>
                            {mode === 'clock' && clockAnalog && <div className="rt-preview-note">{t('(pe proiecție: ceas analogic)')}</div>}
                            {projected && !running && mode !== 'clock' && <div className="rt-preview-note">⏸ {t('pauză')}</div>}
                        </div>
                    )}
                </div>
                {projected
                    ? <span className="live-indicator">{t('● LIVE pe proiecție{end}', { end: previewAtZero ? t(' — s-a terminat') : '' })}</span>
                    : scheduled && <span className="live-indicator scheduled">{t('◷ programat {label}', { label: scheduled.label })}</span>}
            </div>
          </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// Message panel — free text projected live as you type
// ═════════════════════════════════════════════════════════════════════════════
// ═════════════════════════════════════════════════════════════════════════════
// Realtime — text liber proiectat live + prezentări editabile (PPT/șabloane)
// ═════════════════════════════════════════════════════════════════════════════

// registru pentru handlerul global de taste: starea Realtime trăiește în
// MessagePanel, dar Esc e gestionat global (primul Esc = închide editorul mare,
// al doilea = oprește proiecția)
// poarta de parolă admin, folosibilă și din componente fără acces la state-ul
// App-ului (ex. managerul de șabloane); App o leagă la requirePassword la montare
const adminGate: { require: (action: () => void, title: string) => void } = {
    // implicit: rulează direct; App o înlocuiește cu requirePassword la montare
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    require: (action, _title) => { action(); },
};

// Confirmare desenată de aplicație. confirm() nativ lasă pe Windows fereastra fără
// tastatură: după el nu se mai putea da click în nicio casetă de text până la repornire.
const confirmGate: { ask: (message: string) => Promise<boolean> } = {
    ask: async () => false,
};

const realtimeCtl = {
    overlayOpen: false,
    closeOverlay: () => { /* setat de MessagePanel */ },
    projected: false,
    stop: () => { /* setat de MessagePanel */ },
    // proiecția s-a închis pe ORICE cale (Esc pe ecranul de proiecție, buton etc.)
    // → indicatorii LIVE din Realtime trebuie să moară odată cu ea
    notifyClosed: () => { /* setat de MessagePanel */ },
    // R2: navigarea slide-urilor de prezentare din fereastra principală, prin
    // aceeași rută ca butoanele ‹ › (goSlide → projection.updateText). presSlides
    // > 1 ⇔ o prezentare cu mai multe slide-uri e proiectată acum.
    presSlides: 0,
    nextSlide: () => { /* setat de MessagePanel */ },
    prevSlide: () => { /* setat de MessagePanel */ },
};

// Badge LIVE global din header: starea „ce e live acum" vine din surse reactive
// (proiectare imn/verset, video) DAR și din registre de modul (Ceas = timerCtl,
// Anunțuri = realtimeCtl). liveBus lasă acele registre să ceară App-ului o
// re-randare când pornesc/opresc, ca badge-ul să reflecte și ceasul/anunțul.
const liveBus: { notify: () => void } = { notify: () => { /* setat de App */ } };

// ── Toast global (registru la nivel de MODUL, în stilul realtimeCtl) ──────────
// Un singur ToastHost e montat în App(); showToast() poate fi apelat de oriunde
// din acest modul (editor imn, setări, salvări) fără prop-drilling.
const toastCtl: { show: (msg: string, ms?: number) => void } = {
    show: () => { /* setat de ToastHost la montare */ },
};
function showToast(msg: string, ms?: number) { toastCtl.show(msg, ms); }

function ToastHost() {
    const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
    useEffect(() => {
        toastCtl.show = (msg: string, ms = 2600) => {
            const id = Date.now() + Math.random();
            setToasts(t => [...t, { id, msg }]);
            setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), ms);
        };
        return () => { toastCtl.show = () => { /* demontat */ }; };
    }, []);
    if (toasts.length === 0) return null;
    return (
        <div className="toast-stack">
            {toasts.map(t => (
                <div key={t.id} className="toast">{t.msg}</div>
            ))}
        </div>
    );
}

// fundaluri predefinite pentru Realtime (CSS — fără asset-uri)
const BG_PRESETS: { name: string; css: string }[] = [
    { name: 'Fundalul aplicației', css: '' },
    { name: 'Albastru noapte', css: 'linear-gradient(135deg,#0b1026,#1b2a5b)' },
    { name: 'Vișiniu', css: 'linear-gradient(135deg,#2a0a12,#5b1b2a)' },
    { name: 'Verde pădure', css: 'linear-gradient(135deg,#06170f,#1b4332)' },
    { name: 'Auriu apus', css: 'linear-gradient(135deg,#3a2305,#7a4a0f)' },
    { name: 'Ardezie', css: 'linear-gradient(135deg,#0f172a,#334155)' },
    { name: 'Negru', css: '#000000' },
];

// igienizare strictă a HTML-ului din editorul contenteditable: doar structura de
// text (p/div/ul/ol/li/b/i/u/s/br/span) și doar stilurile de formatare validate
// (aliniere, indentare, mărime, culoare, tăiere). E POARTA COMUNĂ pentru toolbar
// ȘI pentru importul din PPT — orice stil neacceptat aici dispare la editare.
const SANITIZE_ALLOWED = new Set(['P', 'DIV', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'SPAN']);
const RE_FONT_SIZE = /^([\d.]+(em|px|rem|%)|xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger)$/;
const RE_COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\([\d.,\s%]+\))$/;
const RE_TEXT_DECO = /^(none|underline|line-through|overline|underline line-through)$/;
function sanitizePresHtml(html: string): string {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const clean = (parent: Node) => {
        for (const node of Array.from(parent.childNodes)) {
            if (node.nodeType === Node.COMMENT_NODE) { node.remove(); continue; }
            if (node.nodeType !== Node.ELEMENT_NODE) continue;
            const el = node as HTMLElement;
            clean(el); // întâi copiii (unwrap-ul de mai jos îi mută în părinte)
            if (!SANITIZE_ALLOWED.has(el.tagName)) {
                el.replaceWith(...Array.from(el.childNodes));
                continue;
            }
            const align = el.style?.textAlign;
            const marginLeft = el.style?.marginLeft;
            const fontSize = el.style?.fontSize;
            const color = el.style?.color;
            const deco = el.style?.textDecorationLine || el.style?.textDecoration;
            for (const attr of Array.from(el.attributes)) el.removeAttribute(attr.name);
            let style = '';
            if (align) style += `text-align:${align};`;
            if (marginLeft && /^[\d.]+(em|px|rem|%)$/.test(marginLeft)) style += `margin-left:${marginLeft};`;
            if (fontSize && RE_FONT_SIZE.test(fontSize)) style += `font-size:${fontSize};`;
            if (color && RE_COLOR.test(color)) style += `color:${color};`;
            if (deco && RE_TEXT_DECO.test(deco)) style += `text-decoration:${deco};`;
            if (style) el.setAttribute('style', style);
        }
    };
    clean(tpl.content);
    return tpl.innerHTML;
}

// 'app' = transparent: fără fundalul din fișier, totul peste fundalul aplicației
type BgChoice = { kind: 'preset'; css: string } | { kind: 'image'; path: string } | { kind: 'app' };

function bgToPayload(bg: BgChoice, slide?: { bgColor?: string; bgGradient?: string; bgImage?: string }): ProjectionTextData['background'] {
    // alegerea explicită a userului bate fundalul venit din PPT
    if (bg.kind === 'app') return null;
    if (bg.kind === 'image') return { type: 'image', value: bg.path };
    if (bg.css) return { type: 'gradient', value: bg.css };
    if (slide?.bgImage) return { type: 'image', value: slide.bgImage };
    if (slide?.bgGradient) return { type: 'gradient', value: slide.bgGradient };
    if (slide?.bgColor) return { type: 'color', value: slide.bgColor };
    return null; // fundalul global al aplicației
}

// Fonturi care există pe Windows și pe macOS și au ș/ț; fontul unui PowerPoint
// nu se poate prelua, fiindcă de cele mai multe ori nu e instalat pe calculator.
const ANNOUNCE_FONTS: { label: string; css: string }[] = [
    { label: 'Arial', css: 'Arial, Helvetica, sans-serif' },
    { label: 'Verdana', css: 'Verdana, Geneva, sans-serif' },
    { label: 'Tahoma', css: 'Tahoma, Verdana, sans-serif' },
    { label: 'Trebuchet MS', css: "'Trebuchet MS', sans-serif" },
    { label: 'Georgia', css: 'Georgia, serif' },
    { label: 'Times New Roman', css: "'Times New Roman', Times, serif" },
    { label: 'Palatino', css: "'Palatino Linotype', Palatino, serif" },
    { label: 'Impact', css: "Impact, 'Arial Black', sans-serif" },
];

function AnnounceFontPicker({ value, onChange }: { value: string; onChange: (css: string) => void }) {
    const t = useT();
    return (
        <div className="field">
            <label className="timer-label">{t('Font')}</label>
            <select className="timer-text-input" value={value} onChange={e => onChange(e.target.value)}
                style={value ? { fontFamily: value } : undefined}>
                <option value="">{t('Implicit')}</option>
                {ANNOUNCE_FONTS.map(f => (
                    <option key={f.css} value={f.css} style={{ fontFamily: f.css }}>{f.label}</option>
                ))}
            </select>
        </div>
    );
}

// Fontul textului pe proiecție. Revenirea la cel implicit e un link mic, vizibil
// doar cât e ales altul.
function ProjectionFontPicker({ value, onChange }: { value: string; onChange: (css: string) => void }) {
    const t = useT();
    return (
        <>
            {value && <button type="button" className="sbtn-link" onClick={() => onChange('')}>{t('implicit')}</button>}
            <select className="sselect" value={value} onChange={e => onChange(e.target.value)} style={value ? { fontFamily: value } : undefined}>
                <option value="">{t('Implicit')}</option>
                {ANNOUNCE_FONTS.map(f => (
                    <option key={f.css} value={f.css} style={{ fontFamily: f.css }}>{f.label}</option>
                ))}
            </select>
        </>
    );
}

function BackgroundPicker({ bg, onChange, existingLabel, appBgCss }: {
    bg: BgChoice; onChange: (b: BgChoice) => void; existingLabel?: string;
    /** dat doar la prezentări: arată „Fără fundal", cu fundalul aplicației în pătrățel */
    appBgCss?: string;
}) {
    const t = useT();
    const resolvedExistingLabel = existingLabel ?? t('Fundalul aplicației');
    const pickImage = async () => {
        const p = await window.electron.dialog.pickMedia('image');
        if (p) onChange({ kind: 'image', path: p });
    };
    // fără „Fără fundal" în listă, alegerea lui înseamnă tot fundalul aplicației
    const defaultActive = (bg.kind === 'preset' && bg.css === '') || (bg.kind === 'app' && appBgCss === undefined);
    return (
        <div className="field">
            <label className="timer-label">{t('Fundal')}</label>
            <div className="bg-grid">
                {/* fundal implicit al aplicației / existent din PPT */}
                <button
                    type="button"
                    className={`bg-card ${defaultActive ? 'active' : ''}`}
                    title={resolvedExistingLabel}
                    onClick={() => onChange({ kind: 'preset', css: '' })}
                >
                    <span className="bg-card-swatch bg-card-default">
                        {defaultActive && <span className="bg-card-check">✓</span>}
                    </span>
                    <span className="bg-card-name">{resolvedExistingLabel}</span>
                </button>
                {appBgCss !== undefined && (
                    <button
                        type="button"
                        className={`bg-card ${bg.kind === 'app' ? 'active' : ''}`}
                        title={t('Fără fundalul din fișier: textul și imaginile apar peste fundalul aplicației (imagine sau video)')}
                        onClick={() => onChange({ kind: 'app' })}
                    >
                        <span className="bg-card-swatch" style={{ background: appBgCss }}>
                            {bg.kind === 'app' && <span className="bg-card-check">✓</span>}
                        </span>
                        <span className="bg-card-name">{t('Fără fundal')}</span>
                    </button>
                )}
                {/* culori / gradient predefinite */}
                {BG_PRESETS.filter(p => p.css).map(p => {
                    const active = bg.kind === 'preset' && bg.css === p.css;
                    return (
                        <button
                            key={p.name}
                            type="button"
                            className={`bg-card ${active ? 'active' : ''}`}
                            title={t(p.name)}
                            onClick={() => onChange({ kind: 'preset', css: p.css })}
                        >
                            <span className="bg-card-swatch" style={{ background: p.css }}>
                                {active && <span className="bg-card-check">✓</span>}
                            </span>
                            <span className="bg-card-name">{t(p.name)}</span>
                        </button>
                    );
                })}
                {/* imagine de pe disc */}
                <button
                    type="button"
                    className={`bg-card ${bg.kind === 'image' ? 'active' : ''}`}
                    title={t('Imagine de pe disc')}
                    onClick={pickImage}
                >
                    <span className="bg-card-swatch bg-card-image">
                        {bg.kind === 'image' ? <span className="bg-card-check">✓</span> : <ImageIcon className="icon-xs" />}
                    </span>
                    <span className="bg-card-name">{t('Imagine…')}</span>
                </button>
            </div>
            {bg.kind === 'image' && (
                <span className="bg-image-name">📎 {bg.path.split('/').pop()}</span>
            )}
        </div>
    );
}

// Textul anunțului trăiește cât aplicația, nu cât panoul: la o trecere pe Biblie
// și înapoi panoul se demontează, iar omul își găsea anunțul șters.
let anuntScris = '';

function MessagePanel() {
    const t = useT();
    const [mode, setMode] = useState<'text' | 'pres'>('text');

    // ── Text simplu ──────────────────────────────────────────────────────────
    const [text, setTextState] = useState(anuntScris);
    const setText = useCallback((v: string) => { anuntScris = v; setTextState(v); }, []);
    const [live, setLive] = useState(true);
    const [projected, setProjected] = useState(false);
    const [bgChoice, setBgChoice] = useState<BgChoice>({ kind: 'preset', css: '' });
    // culoarea textului (text simplu ȘI prezentare) — peste contentTextColor global
    const [textColor, setTextColor] = useState('#ffffff');
    // fontul anunțului (text simplu ȘI prezentare); ținut minte între porniri
    const [fontFamily, setFontFamilyState] = useState('');
    const setFontFamily = useCallback((f: string) => {
        setFontFamilyState(f);
        window.electron.settings.set({ announceFont: f }).catch(() => { /* rămâne doar pe sesiune */ });
    }, []);
    // fundalul global configurat al proiecției — ca previzualizarea să arate exact
    // ce iese pe ecran (nu o altă culoare)
    const [projBg, setProjBg] = useState<{ bgType?: string; bgColor?: string; bgImagePath?: string }>({});
    // mărimea cu care proiecția înmulțește anunțul scris (aceeași în previzualizare)
    const [textScale, setTextScale] = useState(1.2);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // preluăm fundalul global + culoarea implicită a textului din setări (o singură dată)
    useEffect(() => {
        window.electron.settings.get().then(s => {
            setProjBg({ bgType: s.bgType, bgColor: s.bgColor, bgImagePath: s.bgImagePath });
            setTextScale(s.projectionFontSize ?? 1.2);
            if (s.contentTextColor) setTextColor(s.contentTextColor);
            if (s.announceFont) setFontFamilyState(s.announceFont);
        }).catch(() => { /* implicit */ });
    }, []);

    // Prima proiectare: deschide fereastra (cu dansul de focus, O SINGURĂ dată).
    const project = useCallback((value: string) => {
        window.electron.projection.showText({ text: value, background: bgToPayload(bgChoice), textColor, fontFamily: fontFamily || undefined });
        setProjected(true);
    }, [bgChoice, textColor, fontFamily]);

    // Actualizările ulterioare: canal PUR de date — fără creare de fereastră, fără
    // focus. showText la fiecare propagare fura focusul de pe textarea și înghițea
    // tastele: scriai „pe sărite".
    const update = useCallback((value: string) => {
        window.electron.projection.updateText({ text: value, background: bgToPayload(bgChoice), textColor, fontFamily: fontFamily || undefined });
    }, [bgChoice, textColor, fontFamily]);

    useEffect(() => {
        if (mode !== 'text' || !live || !projected) return;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => update(text), 400);
        return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
    }, [text, live, projected, update, mode]);

    // schimbarea fundalului se propagă imediat dacă suntem proiectați
    useEffect(() => {
        if (mode === 'text' && projected) update(text);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bgChoice, textColor, fontFamily]);

    const stop = useCallback(() => {
        setProjected(false);
        window.electron.projection.close();
    }, []);

    // ── Prezentare (PPT convertit / șabloane) ────────────────────────────────
    const presRef = useRef<Presentation | null>(null);
    const [presName, setPresName] = useState<string | null>(null);
    const [slideCount, setSlideCount] = useState(0);
    const [curSlide, setCurSlide] = useState(0);
    const [presProjected, setPresProjected] = useState(false);
    const [templates, setTemplates] = useState<TemplateInfo[]>([]);
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
    const [saveName, setSaveName] = useState('');
    const [presStatus, setPresStatus] = useState('');
    const [importToast, setImportToast] = useState<string | null>(null);
    const [dirty, setDirty] = useState(false);          // modificări nesalvate în editor
    const [loadedFile, setLoadedFile] = useState<string | null>(null); // șablonul încărcat (null = PPT nou)
    const [rowMenu, setRowMenu] = useState<string | null>(null); // meniul „⋯" deschis pe un rând de șablon
    const [saveAsOpen, setSaveAsOpen] = useState(false); // dialogul „Salvează ca șablon nou"
    const [overlayOpen, setOverlayOpen] = useState(false);
    const [canvasFont, setCanvasFont] = useState(16);
    const [focusedShape, setFocusedShape] = useState<number | null>(null);
    const [, setShapeTick] = useState(0); // forțează re-randarea după mutații pe model
    const canvasRef = useRef<HTMLDivElement>(null);
    const presDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
    // ultima selecție din interiorul unei casete — păstrată ca să putem aplica
    // culoare/mărime după ce pickerul nativ (input color / select) fură focusul
    const savedRangeRef = useRef<Range | null>(null);

    // închiderea editorului: dacă există modificări nesalvate, cere confirmare
    const attemptCloseOverlay = useCallback(async () => {
        if (dirty && !await confirmGate.ask(t('Ai modificări nesalvate în acest șablon. Închizi fără să salvezi? (poți edita și proiecta și fără să salvezi)'))) return;
        setOverlayOpen(false);
    }, [dirty, t]);

    // Esc global: primul închide editorul mare, al doilea oprește proiecția
    useEffect(() => {
        realtimeCtl.overlayOpen = overlayOpen;
        realtimeCtl.closeOverlay = attemptCloseOverlay;
        return () => { realtimeCtl.overlayOpen = false; };
    }, [overlayOpen, attemptCloseOverlay]);
    useEffect(() => {
        realtimeCtl.projected = projected || presProjected;
        realtimeCtl.stop = () => {
            setProjected(false);
            setPresProjected(false);
            window.electron.projection.close();
            liveBus.notify();
        };
        realtimeCtl.notifyClosed = () => {
            setProjected(false);
            setPresProjected(false);
            liveBus.notify();
        };
        liveBus.notify();   // badge LIVE global reflectă anunțul pornit/oprit
        return () => { realtimeCtl.projected = false; };
    }, [projected, presProjected]);

    const refreshTemplates = useCallback(() => {
        window.electron.templates.list().then(setTemplates).catch(() => setTemplates([]));
    }, []);
    useEffect(() => { if (mode === 'pres') refreshTemplates(); }, [mode, refreshTemplates]);

    // fontul din canvas scalează cu lățimea, ca pe proiecție (3.2vw acolo)
    useEffect(() => {
        if (!overlayOpen) return;
        const el = canvasRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setCanvasFont(el.clientWidth * 0.032));
        ro.observe(el);
        setCanvasFont(el.clientWidth * 0.032);
        return () => ro.disconnect();
    }, [overlayOpen, presName, slideCount]);

    // memorăm ultima selecție din interiorul unei casete editabile
    useEffect(() => {
        if (!overlayOpen) return;
        const onSel = () => {
            const sel = window.getSelection();
            if (!sel || sel.rangeCount === 0) return;
            const node = sel.anchorNode;
            const host = (node instanceof Element ? node : node?.parentElement)?.closest('.pres-shape-inner');
            if (host) savedRangeRef.current = sel.getRangeAt(0).cloneRange();
        };
        document.addEventListener('selectionchange', onSel);
        return () => document.removeEventListener('selectionchange', onSel);
    }, [overlayOpen]);

    // reaplică selecția salvată (după ce pickerul a furat focusul), apoi rulează fn
    const withSavedSelection = (fn: () => void) => {
        const r = savedRangeRef.current;
        if (r) {
            const host = (r.startContainer instanceof Element ? r.startContainer : r.startContainer.parentElement)?.closest('.pres-shape-inner') as HTMLElement | null;
            host?.focus();
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(r);
        }
        fn();
    };

    // scurtături Office în editor (focus în overlay) — nu fură navigarea pe slide-uri
    // fiindcă handlerul global ignoră săgețile când focusul e într-un contenteditable
    const onOverlayKeyDown = (e: React.KeyboardEvent) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        const k = e.key.toLowerCase();
        const align: Record<string, string> = { l: 'justifyLeft', e: 'justifyCenter', r: 'justifyRight', j: 'justifyFull' };
        if (k === 'z') { e.preventDefault(); exec(e.shiftKey ? 'redo' : 'undo'); }
        else if (k === 'y') { e.preventDefault(); exec('redo'); }
        else if (k === 'b') { e.preventDefault(); exec('bold'); }
        else if (k === 'i') { e.preventDefault(); exec('italic'); }
        else if (k === 'u') { e.preventDefault(); exec('underline'); }
        else if (align[k]) { e.preventDefault(); exec(align[k]); }
    };

    const setPresentation = (p: Presentation | null, file: string | null = null) => {
        presRef.current = p;
        setPresName(p?.name ?? null);
        setSlideCount(p?.slides.length ?? 0);
        setCurSlide(0);
        setPresProjected(false);
        setLoadedFile(file);
        setDirty(false);
        // fundalul vine implicit DIN fișier; resetăm orice alegere manuală anterioară
        // ca să NU mascheze fundalul importat (cauza «litere albe pe alb»).
        // Excepție: „Fără fundal", salvat în șablon, rămâne ales.
        setBgChoice(p?.transparent ? { kind: 'app' } : { kind: 'preset', css: '' });
    };

    const slidePayload = useCallback((idx: number): ProjectionTextData => {
        const p = presRef.current!;
        const slide = p.slides[idx];
        return {
            shapes: slide.shapes, background: bgToPayload(bgChoice, slide), textColor,
            fontFamily: fontFamily || undefined, slideKey: `${p.name}#${idx}`,
        };
    }, [bgChoice, textColor, fontFamily]);

    const projectSlide = useCallback((idx: number, first: boolean) => {
        const payload = slidePayload(idx);
        if (first) window.electron.projection.showText(payload);
        else window.electron.projection.updateText(payload);
        setPresProjected(true);
    }, [slidePayload]);

    const schedulePresUpdate = useCallback(() => {
        if (!presProjected) return;
        if (presDebounce.current) clearTimeout(presDebounce.current);
        presDebounce.current = setTimeout(() => {
            if (presRef.current) window.electron.projection.updateText(slidePayload(curSlide));
        }, 500);
    }, [presProjected, slidePayload, curSlide]);

    // fontul schimbat cu prezentarea pe ecran se vede imediat
    useEffect(() => {
        if (mode === 'pres' && presProjected && presRef.current) {
            window.electron.projection.updateText(slidePayload(curSlide));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fontFamily]);

    const goSlide = (idx: number) => {
        if (!presRef.current) return;
        const n = presRef.current.slides.length;
        const clamped = Math.max(0, Math.min(n - 1, idx));
        setCurSlide(clamped);
        if (presProjected) projectSlide(clamped, false);
    };

    // R2: publică navigarea slide-urilor pentru handlerul global de taste din App.
    // Fără listă de dependențe: rulează la fiecare render ca să folosească mereu
    // goSlide/curSlide curente (3 atribuiri pe obiect de modul — nu re-randează).
    useEffect(() => {
        realtimeCtl.presSlides = (mode === 'pres' && presProjected) ? slideCount : 0;
        realtimeCtl.nextSlide = () => goSlide(curSlide + 1);
        realtimeCtl.prevSlide = () => goSlide(curSlide - 1);
        return () => { realtimeCtl.presSlides = 0; };
    });

    const onShapeInput = (shapeIdx: number, el: HTMLElement) => {
        const p = presRef.current;
        if (!p) return;
        p.slides[curSlide].shapes[shapeIdx].html = sanitizePresHtml(el.innerHTML);
        setDirty(true);
        schedulePresUpdate();
    };

    // comenzi de formatare pe SELECȚIE. styleWithCSS:false → produce tag-uri
    // (b/i/u/liste); true → produce stiluri inline (culoare, mărime, tăiere,
    // indentare cu margin) compatibile cu sanitizer-ul. Butoanele folosesc
    // onMouseDown+preventDefault ca selecția să rămână în casetă.
    const exec = (cmd: string) => {
        document.execCommand('styleWithCSS', false, 'false');
        document.execCommand(cmd, false);
        setDirty(true);
    };
    const execCss = (cmd: string, val?: string) => {
        document.execCommand('styleWithCSS', false, 'true');
        document.execCommand(cmd, false, val);
        setDirty(true);
    };

    // acțiuni la nivel de CASETĂ (pe cea focalizată)
    const mutateShape = (fn: (sh: PresShape) => void) => {
        const p = presRef.current;
        if (!p || focusedShape == null) return;
        const sh = p.slides[curSlide]?.shapes[focusedShape];
        if (!sh) return;
        fn(sh);
        setShapeTick(n => n + 1);
        setDirty(true);
        schedulePresUpdate();
    };
    const cycleColumns = () => mutateShape(sh => {
        sh.columns = ((sh.columns ?? 1) % 3) + 1;
        if (sh.columns === 1) delete sh.columns;
    });
    const bumpFont = (delta: number) => mutateShape(sh => {
        sh.fontScale = Math.max(0.4, Math.min(3, +( (sh.fontScale ?? 1) + delta ).toFixed(2)));
        if (sh.fontScale === 1) delete sh.fontScale;
    });
    // efectul casetei selectate; viteza „normal" și tăria „mediu" nu se scriu
    const setEffect = (fx: PresEffect | '') => mutateShape(sh => {
        if (fx) sh.effect = fx;
        else { delete sh.effect; delete sh.effectSpeed; delete sh.effectSize; }
    });
    const setEffectSpeed = (v: string) => mutateShape(sh => {
        if (v === 'slow' || v === 'fast') sh.effectSpeed = v; else delete sh.effectSpeed;
    });
    const setEffectSize = (v: string) => mutateShape(sh => {
        if (v === 'small' || v === 'large') sh.effectSize = v; else delete sh.effectSize;
    });
    const addShape = () => {
        const p = presRef.current;
        if (!p) return;
        p.slides[curSlide].shapes.push({ x: 10, y: 40, w: 80, h: 22, html: `<p>${t('Text nou')}</p>` });
        setShapeTick(n => n + 1);
        setFocusedShape(p.slides[curSlide].shapes.length - 1);
        setDirty(true);
        schedulePresUpdate();
    };
    const duplicateShape = () => {
        const p = presRef.current;
        if (!p || focusedShape == null) return;
        const src = p.slides[curSlide].shapes[focusedShape];
        if (!src) return;
        p.slides[curSlide].shapes.push({ ...src, x: Math.min(92, src.x + 3), y: Math.min(92, src.y + 3) });
        setFocusedShape(p.slides[curSlide].shapes.length - 1);
        setShapeTick(n => n + 1);
        setDirty(true);
        schedulePresUpdate();
    };
    const deleteShape = () => {
        const p = presRef.current;
        if (!p || focusedShape == null) return;
        if (p.slides[curSlide].shapes.length <= 1) return;
        p.slides[curSlide].shapes.splice(focusedShape, 1);
        setFocusedShape(null);
        setShapeTick(n => n + 1);
        setDirty(true);
        schedulePresUpdate();
    };
    // ancorarea verticală a textului în casetă (sus = implicit / mijloc / jos)
    const setAnchor = (a: 'top' | 'middle' | 'bottom') => mutateShape(sh => {
        if (a === 'top') delete sh.anchor; else sh.anchor = a;
    });
    // culoare / mărime font pe SELECȚIE (stiluri inline compatibile cu sanitizer-ul)
    const applyColor = (hex: string) => execCss('foreColor', hex);
    const applyFontSize = (level: string) => { if (level) execCss('fontSize', level); };

    // ── Salvarea șabloanelor: explicită (fără autosave); parolă la suprascriere ──
    const writeTemplate = async (name: string, file?: string) => {
        const info = await window.electron.templates.save(name, { ...presRef.current!, name: name.trim() }, file);
        setLoadedFile(info.file);
        setDirty(false);
        setSaveName('');
        refreshTemplates();
        setPresStatus(t('Șablon salvat: {name}', { name: info.name }));
    };
    // „Salvează" = suprascrie șablonul ÎNCĂRCAT (există deja → cere parola)
    const onSaveOver = () => {
        if (!presRef.current || !loadedFile) return;
        const cur = templates.find(tpl => tpl.file === loadedFile);
        const name = cur?.name ?? presName ?? t('Șablon');
        adminGate.require(
            () => writeTemplate(name, loadedFile).catch(() => setPresStatus(t('Salvarea a eșuat.'))),
            t('Salvare șablon'),
        );
    };
    // „Salvează ca…" = nume nou; dacă există deja un fișier cu acel nume → parolă
    const onSaveAs = () => {
        const name = saveName.trim();
        if (!name || !presRef.current) return;
        const safe = name.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 60) || t('Șablon');
        const collide = templates.some(tpl => tpl.file === `${safe}.json`);
        const go = () => writeTemplate(name).then(() => setSaveAsOpen(false)).catch(() => setPresStatus(t('Salvarea a eșuat.')));
        if (collide) adminGate.require(go, t('Suprascriere șablon')); else go();
    };
    // duplicare cu nume nou liber (« (copie) », « (copie 2) »…) — fără parolă
    const duplicateTemplate = async (tpl: TemplateInfo) => {
        try {
            const p = await window.electron.templates.load(tpl.file);
            const exists = (nm: string) => templates.some(x => x.name.toLowerCase() === nm.toLowerCase());
            const base = t('{name} (copie)', { name: tpl.name });
            let name = base, n = 2;
            while (exists(name)) name = `${base} ${n++}`;
            const info = await window.electron.templates.save(name, { ...p, name });
            refreshTemplates();
            setPresStatus(t('Copie creată: {name}', { name: info.name }));
        } catch { setPresStatus(t('Duplicarea a eșuat.')); }
    };
    // readucerea unui șablon IMPLICIT la varianta livrată (pierde editările → parolă)
    const resetBuiltinTpl = (tpl: TemplateInfo) => {
        adminGate.require(async () => {
            try {
                const p = await window.electron.templates.resetBuiltin(tpl.file);
                refreshTemplates();
                if (loadedFile === tpl.file || presName === tpl.name) setPresentation(p, tpl.file);
                setPresStatus(t('„{name}" a fost readus la varianta implicită.', { name: tpl.name }));
            } catch { setPresStatus(t('Resetarea a eșuat.')); }
        }, t('Resetare șablon implicit'));
    };

    // mutarea / redimensionarea casetelor cu mouse-ul (mânerele de pe casetă)
    const dragRef = useRef<{
        mode: 'move' | 'resize';
        idx: number;
        startX: number;
        startY: number;
        orig: { x: number; y: number; w: number; h: number };
    } | null>(null);

    const onGripDown = (idx: number, gripMode: 'move' | 'resize', e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const sh = presRef.current?.slides[curSlide]?.shapes[idx];
        const canvas = canvasRef.current;
        if (!sh || !canvas) return;
        setFocusedShape(idx);
        dragRef.current = {
            mode: gripMode, idx,
            startX: e.clientX, startY: e.clientY,
            orig: { x: sh.x, y: sh.y, w: sh.w, h: sh.h },
        };
        const rect = canvas.getBoundingClientRect();
        const onMove = (ev: MouseEvent) => {
            const d = dragRef.current;
            const shape = presRef.current?.slides[curSlide]?.shapes[d?.idx ?? -1];
            if (!d || !shape) return;
            const dx = ((ev.clientX - d.startX) / rect.width) * 100;
            const dy = ((ev.clientY - d.startY) / rect.height) * 100;
            if (d.mode === 'move') {
                shape.x = Math.max(0, Math.min(98 - Math.min(d.orig.w, 98), d.orig.x + dx));
                shape.y = Math.max(0, Math.min(96, d.orig.y + dy));
            } else {
                shape.w = Math.max(6, Math.min(100 - d.orig.x, d.orig.w + dx));
                shape.h = Math.max(4, Math.min(100 - d.orig.y, d.orig.h + dy));
            }
            setShapeTick(n => n + 1);
        };
        const onUp = () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            if (dragRef.current) {
                dragRef.current = null;
                setDirty(true);
                schedulePresUpdate();
            }
        };
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
    };

    const slide = presRef.current?.slides[curSlide];
    const bgPayloadToCss = (b: ProjectionTextData['background']): string | undefined => {
        if (!b) return undefined;
        return b.type === 'image' ? `url('localfile://${encodeURI(b.value)}') center / cover no-repeat` : b.value;
    };
    // fundalul global al proiecției — folosit ca fallback ca editorul/preview-ul să
    // arate EXACT ce iese pe ecran când nu există fundal per-slide/manual
    const projFallbackCss = (() => {
        if (projBg.bgType === 'image' && projBg.bgImagePath) return `url('localfile://${encodeURI(projBg.bgImagePath)}') center / cover no-repeat`;
        return projBg.bgColor || '#000000';
    })();
    const canvasBgCss = slide ? bgPayloadToCss(bgToPayload(bgChoice, slide)) : undefined;
    // previzualizarea pentru „text simplu": exact fundalul + culoarea ce vor apărea
    const textPreviewBgCss = bgPayloadToCss(bgToPayload(bgChoice)) ?? projFallbackCss;

    return (
        <div className="content-inner message-panel rt-host">
            <div className="timer-mode-switch">
                <button className={`timer-mode-btn ${mode === 'text' ? 'active' : ''}`} onClick={() => setMode('text')}>
                    {t('Text simplu')}
                </button>
                <button className={`timer-mode-btn ${mode === 'pres' ? 'active' : ''}`} onClick={() => setMode('pres')}>
                    {t('Prezentare')}
                </button>
            </div>

            {mode === 'text' && (
                <div className="rt-layout">
                    <div className="rt-left">
                        <label className="timer-label">{t('Text de proiectat')}</label>
                        <textarea
                            className="message-textarea"
                            placeholder={t('Scrie un mesaj... apare pe proiecție în timp real.')}
                            value={text}
                            onChange={e => setText(e.target.value)}
                            rows={6}
                        />
                        <label className="timer-checkbox">
                            <input type="checkbox" checked={live} onChange={e => setLive(e.target.checked)} />
                            {t('Actualizare în timp real (pe măsură ce scrii)')}
                        </label>
                        <div className="field">
                            <label className="timer-label">{t('Culoare text')}</label>
                            <div className="color-row">
                                <input
                                    type="color"
                                    className="color-input"
                                    value={/^#[0-9a-fA-F]{6}$/.test(textColor) ? textColor : '#ffffff'}
                                    onChange={e => setTextColor(e.target.value)}
                                />
                                <span className="color-hex">{textColor}</span>
                            </div>
                        </div>
                        <AnnounceFontPicker value={fontFamily} onChange={setFontFamily} />
                        <BackgroundPicker bg={bgChoice} onChange={setBgChoice} />
                        <div className="timer-actions">
                            {!projected ? (
                                <button className="btn-project timer-start" onClick={() => project(text)}>{t('Proiectează')}</button>
                            ) : (
                                <>
                                    {live && <span className="live-indicator">● LIVE</span>}
                                    {!live && (
                                        <button className="btn-project timer-start" onClick={() => update(text)}>{t('Trimite')}</button>
                                    )}
                                    <button className="btn-sm timer-stop" onClick={stop}>{t('Oprește')}</button>
                                </>
                            )}
                        </div>
                        <p className="timer-hint">{t('Bun pentru anunțuri, urări, un verset tastat manual sau „Pauză 10 min".')}</p>
                    </div>
                    <div className="rt-right">
                        <label className="timer-label">{t('Previzualizare (cum apare pe ecran)')}</label>
                        <div className="rt-preview" style={{ background: textPreviewBgCss }}>
                            <div className="rt-preview-center rt-preview-text" style={{
                                color: textColor,
                                fontFamily: fontFamily || FONT_PROIECTIE,
                                fontSize: `${Math.min(FREE_TEXT_MAX_VW, Math.max(FREE_TEXT_MIN_VW, freeTextVw(text.trim() ? text : t('Scrie un mesaj…')))) * textScale}cqi`,
                            }}>
                                {text.trim() || t('Scrie un mesaj…')}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {mode === 'pres' && (
                <div className="rt-layout">
                    <div className="rt-left">
                        <button className="btn-sm rt-import-btn" onClick={async () => {
                            const file = await window.electron.presentation.pickFile();
                            if (!file) return;
                            setPresStatus(t('Se convertește prezentarea...'));
                            const res = await window.electron.presentation.parse(file);
                            if (res.ok) {
                                setPresentation(res.data, null);
                                setPresStatus('');
                                setOverlayOpen(true);
                                const s = res.summary;
                                setImportToast(s
                                    ? t('Am adus din PPT: fundal {bg} · culori text {colors} · {imgN} {imgWord} · {tbN} casete text · {slN} slide-uri', {
                                        bg: s.background ? '✓' : '✗',
                                        colors: s.colors ? '✓' : '✗',
                                        imgN: s.images,
                                        imgWord: s.images === 1 ? t('imagine') : t('imagini'),
                                        tbN: s.textBoxes,
                                        slN: s.slides,
                                    })
                                    : null);
                            }
                            else setPresStatus(res.error);
                        }}><Upload className="icon-xs" /> {t('Importă din PowerPoint')}</button>

                        <div className="tpl-manager">
                            <label className="timer-label">{t('Șabloane')}</label>
                            {/* PPT importat, încă nesalvat — rând temporar sus, ca să-l poți redeschide */}
                            {presName !== null && loadedFile === null && (
                                <div className="tpl-row tpl-row-transient">
                                    <button className="tpl-name" title={t('Continuă editarea')} onClick={() => setOverlayOpen(true)}>
                                        <FileText className="icon-xs" /> {presName}
                                        <span className="tpl-badge tpl-badge-warn">{t('nesalvat')}</span>
                                    </button>
                                </div>
                            )}
                            {templates.length === 0 && <p className="timer-hint">{t('Niciun șablon încă — importă un PowerPoint sau salvează unul din editor.')}</p>}
                            {templates.map((tpl, i) => (
                                <div key={tpl.file}>
                                    <div className="tpl-row">
                                        <button
                                            className="tpl-name"
                                            title={t('Încarcă în previzualizare (apoi «Proiectează» sau «Editează»)')}
                                            onClick={async () => {
                                                try {
                                                    const p = await window.electron.templates.load(tpl.file);
                                                    setPresentation(p, tpl.file);
                                                    setPresStatus('');
                                                } catch { setPresStatus(t('Nu am putut încărca șablonul.')); }
                                            }}
                                        >{tpl.name}{tpl.builtin && <span className="tpl-badge">{t('implicit')}</span>}</button>
                                        <button className={`tpl-btn ${rowMenu === tpl.file ? 'active' : ''}`} title={t('Mai multe')} onClick={() => setRowMenu(rowMenu === tpl.file ? null : tpl.file)}>
                                            <MoreHorizontal className="icon-xs" />
                                        </button>
                                    </div>
                                    {rowMenu === tpl.file && (
                                        <div className="tpl-actions">
                                            <button onClick={() => { setRowMenu(null); duplicateTemplate(tpl); }}><Copy className="icon-xs" /> {t('Duplică')}</button>
                                            {tpl.builtin && <button onClick={() => { setRowMenu(null); resetBuiltinTpl(tpl); }}><RotateCcw className="icon-xs" /> {t('Resetează la implicit')}</button>}
                                            <button disabled={i === 0} onClick={async () => {
                                                const files = templates.map(x => x.file);
                                                [files[i - 1], files[i]] = [files[i], files[i - 1]];
                                                await window.electron.templates.reorder(files); refreshTemplates();
                                            }}>↑ {t('Mută sus')}</button>
                                            <button disabled={i === templates.length - 1} onClick={async () => {
                                                const files = templates.map(x => x.file);
                                                [files[i + 1], files[i]] = [files[i], files[i + 1]];
                                                await window.electron.templates.reorder(files); refreshTemplates();
                                            }}>↓ {t('Mută jos')}</button>
                                            {confirmDelete === tpl.file ? (
                                                <button className="tpl-act-danger" onClick={() => {
                                                    setConfirmDelete(null); setRowMenu(null);
                                                    adminGate.require(async () => { await window.electron.templates.delete(tpl.file); refreshTemplates(); }, t('Ștergere șablon'));
                                                }}>{t('Sigur ștergi?')}</button>
                                            ) : (
                                                <button className="tpl-act-danger" onClick={() => setConfirmDelete(tpl.file)}><Trash2 className="icon-xs" /> {t('Șterge')}</button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        {presStatus && <p className="timer-hint">{presStatus}</p>}
                        {importToast && (
                            <p className="import-toast">
                                {importToast}
                                <button className="import-toast-x" onClick={() => setImportToast(null)} title={t('Închide')}>✕</button>
                            </p>
                        )}
                    </div>

                    <div className="rt-right">
                        <label className="timer-label">{t('Previzualizare')}</label>
                        {presRef.current && slide ? (<>
                            <div className="rt-preview" style={{ background: canvasBgCss ?? projFallbackCss, color: textColor, fontFamily: fontFamily || undefined }}>
                                <div className="rt-pv-slide">
                                {slide.shapes.map((sh, i) => sh.imageSrc ? (
                                    <div key={`${presName}-${curSlide}-${i}`} className="rt-pv-shape" style={{ left: `${sh.x}%`, top: `${sh.y}%`, width: `${sh.w}%`, height: `${sh.h}%`, ...presEffectStyle(sh) }}>
                                        <img src={`localfile://${encodeURI(sh.imageSrc)}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                    </div>
                                ) : (
                                    <div key={`${presName}-${curSlide}-${i}`} className="rt-pv-shape" style={{
                                        ...presEffectStyle(sh),
                                        left: `${sh.x}%`, top: `${sh.y}%`, width: `${sh.w}%`, minHeight: `${sh.h}%`,
                                        ...(sh.fontScale ? { fontSize: `${sh.fontScale}em` } : {}),
                                        ...(sh.columns && sh.columns > 1 ? { columnCount: sh.columns, columnGap: '1.2em' } : {}),
                                        ...(sh.anchor ? { height: `${sh.h}%`, display: 'flex', flexDirection: 'column', justifyContent: sh.anchor === 'middle' ? 'center' : 'flex-end' } : {}),
                                    }} dangerouslySetInnerHTML={{ __html: sh.html }} />
                                ))}
                                </div>
                            </div>
                            <div className="rt-preview-nav">
                                <button className="btn-sm" disabled={curSlide === 0} onClick={() => goSlide(curSlide - 1)}>‹</button>
                                <span className="text-fg/60 text-xs">{t('slide {cur} / {total}', { cur: curSlide + 1, total: slideCount })}</span>
                                <button className="btn-sm" disabled={curSlide >= slideCount - 1} onClick={() => goSlide(curSlide + 1)}>›</button>
                            </div>
                            <div className="timer-actions">
                                <button className="btn-project timer-start" onClick={() => setOverlayOpen(true)}><Edit3 className="icon-xs" /> {t('Editează')}</button>
                                {!presProjected ? (
                                    <button className="btn-project" onClick={() => projectSlide(curSlide, true)}>{t('Proiectează')}</button>
                                ) : (<>
                                    <span className="live-indicator">● LIVE</span>
                                    <button className="btn-sm timer-stop" onClick={() => { setPresProjected(false); window.electron.projection.close(); }}>{t('Oprește')}</button>
                                </>)}
                            </div>
                        </>) : (
                            <div className="rt-preview rt-preview-empty">
                                <div className="rt-preview-center rt-preview-hint">
                                    {t('Alege un șablon din stânga sau importă un PowerPoint ca să vezi previzualizarea aici.')}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {overlayOpen && presRef.current && (
                <div className="pres-overlay" onKeyDown={onOverlayKeyDown}>
                    <div className="pres-overlay-header">
                        <span className="pres-overlay-title">
                            {presName}{dirty && <span className="pres-dirty"> • {t('nesalvat')}</span>}
                        </span>
                        <div className="pres-toolbar">
                            {/* istoric */}
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('undo'); }} title={t('Anulează (Ctrl+Z)')}><Undo2 className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('redo'); }} title={t('Refă (Ctrl+Y)')}><Redo2 className="icon-xs" /></button>
                            <span className="pres-toolbar-sep" />
                            {/* mărime + culoare text (pe selecție) */}
                            <select className="pres-tb-select" title={t('Mărime text (selecție)')} value="" onMouseDown={() => { /* selecția e deja memorată */ }}
                                onChange={e => { const v = e.target.value; if (v) withSavedSelection(() => applyFontSize(v)); }}>
                                <option value="" disabled>{t('Mărime')}</option>
                                <option value="1">{t('Foarte mic')}</option>
                                <option value="2">{t('Mic')}</option>
                                <option value="3">{t('Normal')}</option>
                                <option value="4">{t('Mediu')}</option>
                                <option value="5">{t('Mare')}</option>
                                <option value="6">{t('Foarte mare')}</option>
                                <option value="7">{t('Uriaș')}</option>
                            </select>
                            <label className="pres-tb-btn pres-tb-color" title={t('Culoare text (selecție)')}>
                                <Baseline className="icon-xs" />
                                <input type="color" onChange={e => withSavedSelection(() => applyColor(e.target.value))} />
                            </label>
                            <span className="pres-toolbar-sep" />
                            {/* stil text */}
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('bold'); }} title={t('Îngroșat (Ctrl+B)')}><Bold className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('italic'); }} title={t('Înclinat (Ctrl+I)')}><Italic className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('underline'); }} title={t('Subliniat (Ctrl+U)')}><Underline className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); execCss('strikeThrough'); }} title={t('Tăiat')}><Strikethrough className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('removeFormat'); }} title={t('Șterge formatarea')}><Eraser className="icon-xs" /></button>
                            <span className="pres-toolbar-sep" />
                            {/* paragraf */}
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('justifyLeft'); }} title={t('Aliniere stânga (Ctrl+L)')}><AlignLeft className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('justifyCenter'); }} title={t('Centrat (Ctrl+E)')}><AlignCenter className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('justifyRight'); }} title={t('Aliniere dreapta (Ctrl+R)')}><AlignRight className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('justifyFull'); }} title={t('Aliniere stânga-dreapta')}><AlignJustify className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('insertUnorderedList'); }} title={t('Listă cu buline')}><List className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); exec('insertOrderedList'); }} title={t('Listă numerotată')}><ListOrdered className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); execCss('outdent'); }} title={t('Micșorează indentarea')}><IndentDecrease className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); execCss('indent'); }} title={t('Mărește indentarea')}><IndentIncrease className="icon-xs" /></button>
                            <span className="pres-toolbar-sep" />
                            {/* casetă (pe cea selectată) */}
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); setAnchor('top'); }} disabled={focusedShape == null} title={t('Text sus în casetă')}><AlignVerticalJustifyStart className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); setAnchor('middle'); }} disabled={focusedShape == null} title={t('Text la mijloc')}><AlignVerticalJustifyCenter className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); setAnchor('bottom'); }} disabled={focusedShape == null} title={t('Text jos în casetă')}><AlignVerticalJustifyEnd className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); cycleColumns(); }} disabled={focusedShape == null} title={t('Coloane (1 → 2 → 3)')}><Columns3 className="icon-xs" />{focusedShape != null && (slide?.shapes[focusedShape]?.columns ?? 1) > 1 ? slide?.shapes[focusedShape]?.columns : ''}</button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); bumpFont(0.15); }} disabled={focusedShape == null} title={t('Casetă: text mai mare')}>A+</button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); bumpFont(-0.15); }} disabled={focusedShape == null} title={t('Casetă: text mai mic')}>A−</button>
                            <span className="pres-toolbar-sep" />
                            {/* efectul casetei selectate (text sau imagine) */}
                            {(() => {
                                const cur = focusedShape != null ? slide?.shapes[focusedShape] : undefined;
                                return (<>
                                    <select className="pres-tb-select" title={t('Efectul casetei selectate')} disabled={!cur}
                                        value={cur?.effect ?? ''} onChange={e => setEffect(e.target.value as PresEffect | '')}>
                                        <option value="">{t('Fără efect')}</option>
                                        {PRES_EFFECTS.map(fx => <option key={fx.id} value={fx.id}>{t(fx.label)}</option>)}
                                    </select>
                                    {cur?.effect && (<>
                                        <select className="pres-tb-select" title={t('Viteza efectului')}
                                            value={cur.effectSpeed ?? ''} onChange={e => setEffectSpeed(e.target.value)}>
                                            <option value="slow">{t('Lent')}</option>
                                            <option value="">{t('Normal')}</option>
                                            <option value="fast">{t('Rapid')}</option>
                                        </select>
                                        <select className="pres-tb-select" title={t('Cât de tare se vede efectul')}
                                            value={cur.effectSize ?? ''} onChange={e => setEffectSize(e.target.value)}>
                                            <option value="small">{t('Puțin')}</option>
                                            <option value="">{t('Mediu')}</option>
                                            <option value="large">{t('Mult')}</option>
                                        </select>
                                    </>)}
                                </>);
                            })()}
                            <span className="pres-toolbar-sep" />
                            {/* casete */}
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); addShape(); }} title={t('Casetă de text nouă')}><Plus className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); duplicateShape(); }} disabled={focusedShape == null} title={t('Duplică caseta')}><Copy className="icon-xs" /></button>
                            <button className="pres-tb-btn" onMouseDown={e => { e.preventDefault(); deleteShape(); }} disabled={focusedShape == null || (slide?.shapes.length ?? 0) <= 1} title={t('Șterge caseta')}><Trash2 className="icon-xs" /></button>
                        </div>
                        <div className="pres-overlay-actions">
                            {!presProjected ? (
                                <button className="btn-project timer-start" onClick={() => projectSlide(curSlide, true)}>{t('Proiectează')}</button>
                            ) : (
                                <>
                                    <span className="live-indicator">● LIVE</span>
                                    <button className="btn-sm timer-stop" onClick={() => { setPresProjected(false); window.electron.projection.close(); }}>{t('Oprește')}</button>
                                </>
                            )}
                            <button className="btn-sm" onClick={attemptCloseOverlay} title={t('Închide editorul (Esc)')}>
                                {t('Închide')}
                            </button>
                        </div>
                    </div>

                    <div className="pres-overlay-body">
                        <button
                            className="pres-arrow pres-arrow-left"
                            disabled={curSlide === 0}
                            onClick={() => goSlide(curSlide - 1)}
                            title={t('Slide anterior')}
                        >‹</button>
                        <button
                            className="pres-arrow pres-arrow-right"
                            disabled={curSlide >= slideCount - 1}
                            onClick={() => goSlide(curSlide + 1)}
                            title={t('Slide următor')}
                        >›</button>
                        <div
                            className="pres-canvas pres-canvas-big"
                            ref={canvasRef}
                            style={{ fontSize: canvasFont, background: canvasBgCss ?? projFallbackCss, color: textColor, fontFamily: fontFamily || undefined }}
                            onMouseDown={e => { if (e.target === e.currentTarget) setFocusedShape(null); }}
                        >
                            {slide?.shapes.map((sh, i) => (
                                <div
                                    key={`${presName}-${curSlide}-${i}`}
                                    className={`pres-shape ${focusedShape === i ? 'pres-shape-focused' : ''}`}
                                    style={{ left: `${sh.x}%`, top: `${sh.y}%`, width: `${sh.w}%`, minHeight: `${sh.h}%` }}
                                    onFocus={() => setFocusedShape(i)}
                                    onMouseDown={() => setFocusedShape(i)}
                                >
                                    {/* mânerele NU sunt în interiorul zonei editabile */}
                                    <div
                                        className="pres-grip pres-grip-move"
                                        title={t('Trage pentru a muta caseta')}
                                        onMouseDown={e => onGripDown(i, 'move', e)}
                                    >⠿</div>
                                    <div
                                        className="pres-grip pres-grip-resize"
                                        title={t('Trage pentru a redimensiona')}
                                        onMouseDown={e => onGripDown(i, 'resize', e)}
                                    />
                                    {sh.imageSrc ? (
                                        <img
                                            className="pres-shape-img"
                                            src={`localfile://${encodeURI(sh.imageSrc)}`}
                                            alt=""
                                            draggable={false}
                                            style={presEffectStyle(sh)}
                                        />
                                    ) : (
                                        <div
                                            className="pres-shape-inner"
                                            contentEditable
                                            suppressContentEditableWarning
                                            style={{
                                                ...presEffectStyle(sh),
                                                ...(sh.fontScale ? { fontSize: `${sh.fontScale}em` } : {}),
                                                ...(sh.columns && sh.columns > 1 ? { columnCount: sh.columns, columnGap: '1.2em' } : {}),
                                                ...(sh.anchor ? { display: 'flex', flexDirection: 'column', justifyContent: sh.anchor === 'middle' ? 'center' : 'flex-end', height: '100%' } : {}),
                                            }}
                                            onInput={e => onShapeInput(i, e.currentTarget)}
                                            dangerouslySetInnerHTML={{ __html: sh.html }}
                                        />
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="pres-overlay-footer">
                        <div className="pres-nav">
                            <button className="btn-sm" disabled={curSlide === 0} onClick={() => goSlide(curSlide - 1)}>‹</button>
                            <span className="text-fg/60 text-xs">{t('slide {cur} / {total}', { cur: curSlide + 1, total: slideCount })}</span>
                            <button className="btn-sm" disabled={curSlide >= slideCount - 1} onClick={() => goSlide(curSlide + 1)}>›</button>
                            <button className="btn-sm" onClick={() => {
                                const p = presRef.current!;
                                p.slides.splice(curSlide + 1, 0, { shapes: [{ x: 8, y: 12, w: 84, h: 76, html: `<p style="text-align:center">${t('Text nou')}</p>` }] });
                                setSlideCount(p.slides.length);
                                setDirty(true);
                                goSlide(curSlide + 1);
                            }}>+ {t('Slide')}</button>
                            <button className="btn-sm" disabled={slideCount <= 1} onClick={() => {
                                const p = presRef.current!;
                                p.slides.splice(curSlide, 1);
                                setSlideCount(p.slides.length);
                                setDirty(true);
                                const next = Math.min(curSlide, p.slides.length - 1);
                                goSlide(next);
                                if (presProjected) projectSlide(next, false);
                            }}>{t('Șterge slide')}</button>
                        </div>

                        {/* fundal + culoare text (afectează ce iese pe ecran) */}
                        <div className="pres-settings">
                            <BackgroundPicker
                                bg={bgChoice}
                                existingLabel={t('Existent')}
                                appBgCss={projFallbackCss}
                                onChange={b => {
                                    setBgChoice(b);
                                    // „Fără fundal" se ține minte în șablon; celelalte fundaluri nu
                                    const p = presRef.current;
                                    if (p && (b.kind === 'app') !== !!p.transparent) {
                                        if (b.kind === 'app') p.transparent = true; else delete p.transparent;
                                        setDirty(true);
                                    }
                                    if (presProjected) setTimeout(() => projectSlide(curSlide, false), 0);
                                }}
                            />
                            <div className="field">
                                <label className="timer-label">{t('Culoare text')}</label>
                                <div className="color-row">
                                    <input
                                        type="color"
                                        className="color-input"
                                        value={/^#[0-9a-fA-F]{6}$/.test(textColor) ? textColor : '#ffffff'}
                                        onChange={e => { setTextColor(e.target.value); if (presProjected) setTimeout(() => projectSlide(curSlide, false), 0); }}
                                    />
                                    <span className="color-hex">{textColor}</span>
                                </div>
                                <span className="timer-hint">{t('Se aplică textului fără culoare proprie (cele colorate din PPT rămân).')}</span>
                            </div>
                            <AnnounceFontPicker
                                value={fontFamily}
                                onChange={setFontFamily}
                            />
                        </div>

                        <div className="pres-save">
                            {loadedFile && (
                                <button className="btn-project" disabled={!dirty} title={t('Salvează peste șablonul curent (cere parola)')} onClick={onSaveOver}>
                                    {t('Salvează')}
                                </button>
                            )}
                            <button className="btn-sm" title={t('Salvează o copie cu un nume nou')} onClick={() => { setSaveName(loadedFile ? '' : (presName ?? '')); setSaveAsOpen(true); }}>
                                {t('Salvează ca șablon nou…')}
                            </button>
                        </div>
                    </div>

                    {saveAsOpen && (
                        <div className="pres-saveas" onMouseDown={e => { if (e.target === e.currentTarget) setSaveAsOpen(false); }}>
                            <div className="pres-saveas-box">
                                <label className="timer-label">{t('Nume pentru noul șablon')}</label>
                                <input
                                    className="timer-text-input"
                                    autoFocus
                                    type="text"
                                    placeholder={t('ex: Anunțuri duminică')}
                                    value={saveName}
                                    onChange={e => setSaveName(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') onSaveAs(); if (e.key === 'Escape') setSaveAsOpen(false); }}
                                />
                                <div className="editor-actions" style={{ marginTop: 10 }}>
                                    <button className="btn-project" disabled={!saveName.trim()} onClick={onSaveAs}>{t('Salvează')}</button>
                                    <button className="btn-clear" onClick={() => setSaveAsOpen(false)}>{t('Anulează')}</button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function UpdateChecker() {
    const t = useT();
    const [checking, setChecking] = useState(false)
    const [downloading, setDownloading] = useState(false)
    const [progress, setProgress] = useState(0)
    const [result, setResult] = useState<{ available: boolean; version?: string } | null>(null)
    const [ready, setReady] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        const onProg = (data: { percent: number }) => setProgress(data.percent)
        const onDone = () => { setDownloading(false); setReady(true) }
        const onErr = (msg: string) => { setDownloading(false); setError(msg) }
        const offProg = window.electron.update.onProgress(onProg)
        const offDone = window.electron.update.onDownloaded(onDone)
        const offErr = window.electron.update.onError(onErr)
        return () => { offProg(); offDone(); offErr() }
    }, [])

    const doCheck = async () => {
        setChecking(true)
        setResult(null)
        setError(null)
        setReady(false)
        try {
            const info = await window.electron.update.check()
            setResult(info)
        } catch {
            setError(t('Nu s-a putut verifica. Verifică conexiunea la internet.'))
        }
        setChecking(false)
    }

    const doDownloadAndInstall = async () => {
        setDownloading(true)
        setProgress(0)
        setError(null)
        try {
            await window.electron.update.download()
        } catch {
            setDownloading(false)
            setError(t('Descărcarea a eșuat.'))
        }
    }

    const [amanat, setAmanat] = useState(false)
    const doInstall = async () => {
        const r = await window.electron.update.install()
        setAmanat(!!r?.amanat)
    }

    return (
        <div className="supdate">
                {!result && !checking && !downloading && !ready && (
                    <button className="sbtn" onClick={doCheck}>
                        {t('Verifică actualizări')}
                    </button>
                )}

                {checking && (
                    <p className="text-fg/40 text-xs">{t('Se verifică...')}</p>
                )}

                {result && !result.available && !downloading && !ready && (
                    <p className="text-green-400 text-xs">✓ {t('Ai cea mai recentă versiune.')}</p>
                )}

                {result && result.available && !downloading && !ready && (
                    <>
                        <p className="text-yellow-400 text-xs">
                            {t('Versiune nouă disponibilă:')} <strong>{result.version}</strong>
                        </p>
                        <button className="sbtn sbtn-primary" onClick={doDownloadAndInstall}>
                            {t('Descarcă și instalează')}
                        </button>
                    </>
                )}

                {downloading && (
                    <div className="flex flex-col items-end gap-2 w-56">
                        <p className="text-fg/40 text-xs">{t('Se descarcă... {pct}%', { pct: progress.toFixed(0) })}</p>
                        <div className="w-full bg-fg/10 rounded-full h-2">
                            <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${progress}%` }} />
                        </div>
                    </div>
                )}

                {ready && (
                    <>
                        <p className="text-green-400 text-xs">{t('Actualizare descărcată! Aplicația va reporni.')}</p>
                        <button className="sbtn sbtn-primary" onClick={doInstall}>
                            {t('Instalează și repornește')}
                        </button>
                        {amanat && (
                            <p className="text-fg/60 text-xs">{t('Proiecția e pornită. Actualizarea se instalează după ce o oprești.')}</p>
                        )}
                    </>
                )}

                {error && (
                    <p className="text-red-400 text-xs">{error}</p>
                )}
        </div>
    )
}

function YtDlpSettings() {
    const t = useT();
    const [installed, setInstalled] = useState<boolean | null>(null);
    const [version, setVersion] = useState('');
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState('');

    useEffect(() => {
        (async () => {
            const inst = await window.electron.ytdlp.isInstalled();
            setInstalled(inst);
            if (inst) {
                const v = await window.electron.ytdlp.version();
                setVersion(v);
            }
        })();
    }, []);

    const install = async () => {
        setLoading(true);
        setStatus(t('Se descarcă yt-dlp...'));
        try {
            await window.electron.ytdlp.install();
            setInstalled(true);
            const v = await window.electron.ytdlp.version();
            setVersion(v);
            setStatus(t('yt-dlp instalat cu succes!'));
        } catch (err) {
            setStatus(t('Eroare: {msg}', { msg: (err as Error)?.message ?? t('necunoscută') }));
        }
        setLoading(false);
    };

    const update = async () => {
        setLoading(true);
        setStatus(t('Se actualizează yt-dlp...'));
        try {
            await window.electron.ytdlp.update();
            const v = await window.electron.ytdlp.version();
            setVersion(v);
            setStatus(t('yt-dlp actualizat!'));
        } catch (err) {
            setStatus(t('Eroare: {msg}', { msg: (err as Error)?.message ?? t('necunoscută') }));
        }
        setLoading(false);
    };

    return (
        <div className="srow">
            <div className="srow-text">
                <div className="srow-label">{t('Unealta de descărcare (yt-dlp)')}</div>
                <div className="srow-hint">
                    {installed === null && t('Se verifică...')}
                    {installed === false && t('Nu e instalată — fără ea nu se poate descărca de pe YouTube.')}
                    {installed === true && t('Instalată, versiunea {v}', { v: version || t('se verifică…') })}
                </div>
                {status && <div className="srow-hint">{status}</div>}
            </div>
            <div className="srow-control">
                {installed === false && (
                    <button className="sbtn" onClick={install} disabled={loading}>
                        {loading ? t('Se instalează...') : t('Instalează yt-dlp')}
                    </button>
                )}
                {installed === true && (
                    <button className="sbtn" onClick={update} disabled={loading}>
                        {loading ? t('Se actualizează...') : t('Actualizează yt-dlp')}
                    </button>
                )}
            </div>
        </div>
    );
}

function AudioOutputPicker({ settings, onSave }: {
    settings: AppSettings;
    onSave: (p: Partial<AppSettings>) => void;
}) {
    const t = useT();
    const [devices, setDevices] = useState<{ deviceId: string; label: string }[] | null>(null);

    const loadDevices = useCallback(async () => {
        try {
            const allDevices = await navigator.mediaDevices.enumerateDevices();
            setDevices(allDevices
                .filter(d => d.kind === 'audiooutput' && d.deviceId !== 'default')
                .map(d => ({ deviceId: d.deviceId, label: d.label || t('Dispozitiv {id}', { id: d.deviceId.slice(0, 8) }) })));
        } catch {
            setDevices([]);
        }
    }, [t]);
    useEffect(() => { void loadDevices(); }, [loadDevices]);

    const ales = settings.audioOutputDeviceId ?? '';
    return (
        <div className="soptions">
            {[{ deviceId: '', label: t('Implicit (sistem)') }, ...(devices ?? [])].map(d => (
                <button key={d.deviceId || 'implicit'} className={`soption ${ales === d.deviceId ? 'on' : ''}`}
                    onClick={() => onSave({ audioOutputDeviceId: d.deviceId })}>
                    <Volume2 className="icon-xs" /><span>{d.label}</span>
                    {ales === d.deviceId && <Check className="icon-xs soption-check" />}
                </button>
            ))}
            <button className="sbtn-link" onClick={() => { void loadDevices(); }}>{t('Detectează din nou')}</button>
        </div>
    );
}

function AccompanimentSettings({ settings, onSave }: {
    settings: AppSettings;
    onSave: (p: Partial<AppSettings>) => void;
}) {
    const t = useT();
    const [stats, setStats] = useState<AccompanimentStats | null>(null);
    const [bulk, setBulk] = useState<{ facute: number; total: number } | null>(null);
    const [mesaj, setMesaj] = useState('');

    const reincarca = useCallback(() => {
        window.electron.accompaniment.stats().then(setStats).catch(() => setStats(null));
    }, []);

    useEffect(() => {
        reincarca();
        window.electron.accompaniment.onBulk((facute, total) => setBulk({ facute, total }));
        window.electron.accompaniment.onBulkDone(r => {
            setBulk(null);
            reincarca();
            setMesaj(r.discPlin
                ? t('Discul e plin — descărcarea s-a oprit după {n} fișiere. Eliberează spațiu pe disc și încearcă din nou.', { n: r.ok })
                : r.oprit
                    ? t('Oprit. {n} descărcate până acum.', { n: r.ok })
                    : r.esuate
                        ? t('{ok} descărcate, {esuate} n-au putut fi aduse. Încearcă din nou mai târziu.', { ok: r.ok, esuate: r.esuate })
                        : t('Gata — toate acompaniamentele sunt pe calculator.'));
        });
        return () => {
            window.electron.accompaniment.offBulk();
            window.electron.accompaniment.offBulkDone();
        };
    }, [reincarca, t]);

    const gb = (o: number) => (o / 1_000_000_000).toFixed(2).replace('.', ',');
    const lipsa = stats ? stats.total - stats.have : 0;

    return (
        <>
            <div className="srow">
                <div className="srow-text">
                    <div className="srow-label">{t('Volum')}</div>
                </div>
                <div className="srow-control srow-range">
                    <input type="range" min="0" max="100" step="5"
                        value={Math.round((settings.accompanimentVolume ?? 0.85) * 100)}
                        onChange={e => onSave({ accompanimentVolume: parseInt(e.target.value, 10) / 100 })} />
                    <span className="srow-value">{Math.round((settings.accompanimentVolume ?? 0.85) * 100)}%</span>
                </div>
            </div>
            <div className="srow">
                <div className="srow-text">
                    <div className="srow-label">{t('Pe calculator')}</div>
                    <div className="srow-hint">
                        {!stats || stats.total === 0
                            ? t('Lista de acompaniamente n-a putut fi adusă. Verifică internetul — se reîncearcă singură mai târziu.')
                            : <>
                                {t('{have} din {total} descărcate', { have: stats.have, total: stats.total })}
                                {stats.have > 0 && <> ({gb(stats.bytes)} GB)</>}.
                                {lipsa > 0 && <> {t('Restul ocupă încă {gb} GB.', { gb: gb(stats.totalBytes - stats.bytes) })}</>}
                            </>}
                    </div>
                    {bulk && <div className="srow-hint">{t('Se descarcă… {facute} din {total}', { facute: bulk.facute, total: bulk.total })}</div>}
                    {mesaj && <div className="srow-hint">{mesaj}</div>}
                </div>
                <div className="srow-control">
                    {bulk ? (
                        <button className="sbtn" onClick={() => window.electron.accompaniment.stopAll()}>{t('Oprește')}</button>
                    ) : (
                        <>
                            {stats && stats.have > 0 && (
                                <button className="sbtn-link" onClick={async () => {
                                    const r = await window.electron.accompaniment.removeAll();
                                    setStats(r.stats);
                                    setMesaj(t('Șterse {n} fișiere.', { n: r.sterse }));
                                }}>{t('Șterge tot')}</button>
                            )}
                            <button className="sbtn" disabled={!stats || lipsa === 0}
                                onClick={() => { setMesaj(''); window.electron.accompaniment.downloadAll(); }}>
                                {stats && lipsa > 0 && <CloudDownload className="icon-xs" />}
                                {stats && lipsa > 0 ? t('Descarcă tot') : t('Toate sunt descărcate')}
                            </button>
                        </>
                    )}
                </div>
            </div>
            <p className="scard-foot">
                {t('Descărcarea se oprește singură cât timp proiecția e pe ecran, ca să nu-ți încarce internetul în timpul serviciului.')}
            </p>
        </>
    );
}

function DownloadFolderPicker({ settings, onSave }: {
    settings: AppSettings;
    onSave: (p: Partial<AppSettings>) => void;
}) {
    const t = useT();
    const [defaultFolder, setDefaultFolder] = useState('');

    useEffect(() => {
        window.electron.playlist.getDownloadFolder().then(f => setDefaultFolder(f));
    }, []);

    const currentFolder = settings.downloadFolder || defaultFolder;

    return (
        <div className="srow">
            <div className="srow-text">
                <div className="srow-label">{t('Folderul videoclipurilor')}</div>
                <div className="srow-hint srow-path" title={currentFolder}>{currentFolder || t('Se detectează...')}</div>
            </div>
            <div className="srow-control">
                {settings.downloadFolder && (
                    <button className="sbtn-link" onClick={() => onSave({ downloadFolder: undefined })}>{t('Resetează')}</button>
                )}
                <button className="sbtn" onClick={async () => {
                    const p = await window.electron.dialog.selectFolder();
                    if (p) onSave({ downloadFolder: p });
                }}>{t('Schimbă...')}</button>
            </div>
        </div>
    );
}

/**
 * Ecranele conectate, recunoscute după ele însele (nume de la monitor + rezoluție),
 * nu după numărul dat de sistem: Windows îl schimbă când reface ordinea ecranelor.
 * Fiecare primește eticheta bisericii („Proiector sala”), păstrată pe ecran, nu pe număr.
 * Avertismentul despre monitoarele identice stă doar lângă ele și doar cât sunt conectate.
 */
function DisplayPicker() {
    const t = useT();
    const [lista, setLista] = useState<DisplayList | null>(null);
    const incarca = useCallback(() => { void window.electron.screen.getDisplays().then(setLista); }, []);
    useEffect(() => { incarca(); }, [incarca]);
    if (!lista) return null;
    const sistem = navigator.platform.includes('Mac') ? 'macOS' : navigator.platform.includes('Linux') ? 'Linux' : 'Windows';

    return (
        <div className="display-picker">
            <div className="display-rows">
                {lista.alesLipsa !== null && (
                    <div className="display-row active lipsa">
                        <div className="display-choose" aria-disabled>
                            <MonitorOff className="icon-sm" />
                            <span className="display-name">{lista.alesLipsa || t('Ecranul ales')}</span>
                            <span className="display-meta">{t('nu e conectat acum; proiecția îl așteaptă')}</span>
                        </div>
                    </div>
                )}
                {lista.ecrane.map(d => (
                    <div key={d.id} className={`display-row ${d.ales ? 'active' : ''}`}>
                        <button className="display-choose" aria-pressed={d.ales}
                            title={t('Proiectează pe acest ecran')}
                            onClick={() => { void window.electron.screen.choose(d.id).then(setLista); }}>
                            <Monitor className="icon-sm" />
                            <span className="display-name">{d.eticheta || d.nume || t('Ecran fără nume')}</span>
                            {d.ales && <span className="display-badge">{t('Proiecția')}</span>}
                            <span className="display-meta">
                                {[d.eticheta ? d.nume : '', `${d.width}×${d.height}`,
                                    d.internal ? t('ecranul laptopului') : d.isPrimary ? t('ecranul principal') : '']
                                    .filter(Boolean).join(' · ')}
                            </span>
                        </button>
                        <input key={`${d.id}:${d.eticheta}`} className="editor-input display-label"
                            defaultValue={d.eticheta} maxLength={40}
                            placeholder={t('Etichetă, ex. Proiector sala')}
                            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                            onBlur={e => {
                                const v = e.currentTarget.value.trim();
                                if (v !== d.eticheta) void window.electron.screen.setLabel(d.id, v).then(setLista);
                            }} />
                        {d.geaman && (
                            <p className="display-geaman">
                                <AlertCircle className="icon-xs" />
                                <span>{t('Identic cu alt ecran conectat: același model, aceeași rezoluție. AdventShow nu le poate deosebi, așa că le ia în ordinea dată de {sistem}, iar {sistem} o poate schimba. Dacă proiecția apare pe celălalt, apasă „Arată etichetele” și alege din nou.', { sistem })}</span>
                            </p>
                        )}
                    </div>
                ))}
            </div>
            <div className="display-actions">
                <button className="sbtn" onClick={() => { void window.electron.screen.identify(); }}>
                    {t('Arată etichetele')}
                </button>
                <button className="sbtn-link" onClick={incarca}>{t('Detectează din nou')}</button>
            </div>
        </div>
    );
}

type BgFields = {
    bgType?: 'color' | 'image' | 'video';
    bgColor?: string;
    bgImagePath?: string;
    bgVideoPath?: string;
    bgOpacity?: number;
};

/** Blocul complet tip/culoare/imagine/video/opacitate — folosit atât pentru
 * fundalul general cât și pentru un override per tab. */
function BgFieldsEditor({ value, onChange }: {
    value: BgFields;
    onChange: (patch: Partial<BgFields>) => void;
}) {
    const t = useT();
    const tip = value.bgType ?? 'color';
    const fisier = (k: 'image' | 'video') => {
        const cale = k === 'image' ? value.bgImagePath : value.bgVideoPath;
        return (
            <div className="srow">
                <div className="srow-text">
                    <div className="srow-label">{k === 'image' ? t('Imaginea de fundal') : t('Videoul de fundal')}</div>
                    <div className="srow-hint srow-path" title={cale || ''}>
                        {cale || (k === 'image' ? t('Niciuna aleasă') : t('Niciunul ales'))}
                    </div>
                </div>
                <div className="srow-control">
                    <button className="sbtn" onClick={async () => {
                        const p = await window.electron.dialog.pickMedia(k);
                        if (p) onChange(k === 'image' ? { bgImagePath: p } : { bgVideoPath: p });
                    }}>{t('Alege...')}</button>
                </div>
            </div>
        );
    };
    return (
        <>
            <div className="srow">
                <div className="srow-text"><div className="srow-label">{t('Tip fundal')}</div></div>
                <div className="srow-control">
                    <div className="sseg">
                        {(['color', 'image', 'video'] as const).map(k => (
                            <button key={k} className={tip === k ? 'on' : ''} onClick={() => onChange({ bgType: k })}>
                                {k === 'color' ? t('Culoare') : k === 'image' ? t('Imagine') : t('Video')}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
            {tip === 'color' && (
                <div className="srow">
                    <div className="srow-text"><div className="srow-label">{t('Culoarea fundalului')}</div></div>
                    <div className="srow-control">
                        <input type="color" className="scolor" value={value.bgColor ?? '#000000'}
                            onChange={e => onChange({ bgColor: e.target.value })} />
                    </div>
                </div>
            )}
            {tip === 'image' && fisier('image')}
            {tip === 'video' && fisier('video')}
            {(tip === 'image' || tip === 'video') && (
                <div className="srow">
                    <div className="srow-text"><div className="srow-label">{t('Cât de vizibil e fundalul')}</div></div>
                    <div className="srow-control srow-range">
                        <input type="range" min="0" max="1" step="0.05" value={value.bgOpacity ?? 1}
                            onChange={e => onChange({ bgOpacity: parseFloat(e.target.value) })} />
                        <span className="srow-value">{((value.bgOpacity ?? 1) * 100).toFixed(0)}%</span>
                    </div>
                </div>
            )}
        </>
    );
}

export default App;
