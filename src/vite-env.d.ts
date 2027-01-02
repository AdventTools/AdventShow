/// <reference types="vite/client" />

export interface HymnSection {
  id: number;
  hymn_id: number;
  order_index: number;
  type: 'strofa' | 'refren';
  text: string;
  /** Pe proiecție: a doua parte a unei strofe tăiate cu „---" (același număr de strofă). */
  continuare?: boolean;
}

export interface Category {
  id: number;
  name: string;
  is_builtin: number;
  hymn_count?: number;
}

export interface Hymn {
  id: number;
  number: string;
  title: string;
  search_text?: string;
  category_id?: number | null;
  section_count?: number;
  snippet?: string;
  created_at?: string;
  /** 1 = adus dintr-un PowerPoint și încă necitit de om. */
  needs_review?: number;
}

export interface BibleBook {
  id: number;
  name: string;
  abbreviation: string;
  testament: 'VT' | 'NT';
  book_order: number;
  chapter_count: number;
  translation?: string;
}

export interface BibleTranslationInfo {
  id: string;        // 'cornilescu' | 'web'
  verseCount: number;
}

export interface BibleVerse {
  verse: number;
  text: string;
  book_id?: number;
  chapter?: number;
  book_name?: string;
  abbreviation?: string;
}

export interface HymnWithSections extends Hymn {
  sections: HymnSection[];
}

export interface ImportResult {
  success: number;
  failed: number;
  errors: string[];
  /** Id-urile imnurilor scrise — la un singur fișier, editorul se deschide pe el. */
  ids: number[];
  /** Imnuri lăsate deoparte fiindcă erau deja în colecțiile oficiale. */
  skipped: { title: string; official: string }[];
}

/** Imn adus dintr-un PowerPoint și încă necitit de om. */
export interface HymnToReview {
  id: number;
  number: string;
  title: string;
  category: string;
  sectionCount: number;
}

export interface HymnSectionInput {
  type: 'strofa' | 'refren';
  text: string;
}

export interface CreateHymnInput {
  number: string;
  title: string;
  categoryId?: number;
  sections: HymnSectionInput[];
}

export interface BackupSummary {
  categories: number;
  hymns: number;
  sections: number;
}

/**
 * Mărimea textului pe proiecție. `baza` = cea din Setări (1.2 = mărimea obișnuită),
 * permanentă; `ajustare` = ce s-a apăsat cu + − / A± acum, nesalvată: la Imnuri ține
 * până la imnul următor, la Biblie până la închiderea proiecției.
 */
export interface MarimeProiectie {
  tab: 'imnuri' | 'biblia';
  baza: number;
  ajustare: number;
  /** Ultimele trei imnuri au fost ajustate la fel: bara propune păstrarea ca bază. */
  propune: boolean;
}

/**
 * zoom-in / zoom-out = ajustarea de acum; zoom-reset = fără ajustare; zoom-keep = mărimea
 * de acum devine baza din Setări; zoom-default = baza revine la mărimea obișnuită.
 */
export type ActiuneMarime = 'zoom-in' | 'zoom-out' | 'zoom-reset' | 'zoom-keep' | 'zoom-default';

export interface ProjectionSlideData {
  sections: HymnSection[];
  currentIndex: number;
  hymnTitle: string;
  hymnNumber: string;
  contentType?: 'hymn' | 'bible';
  bibleRef?: string;  // e.g. "Deuteronomul 12:5"
}

// ── Special projection modes (countdown / stopwatch / free text) ──────────────
// These render full-screen over the configured background, independent of the
// hymn/bible slide pipeline. The projection window computes elapsed/remaining
// time itself from these fields, so the main process doesn't tick every second.
export interface ProjectionTimerData {
  mode: 'countdown' | 'stopwatch' | 'clock';
  // Wall-clock anchor (ms since epoch) the projection uses to compute the display:
  //   countdown  → remaining = targetEpochMs - now
  //   stopwatch  → elapsed   = now - startEpochMs
  //   clock      → shows current local time (no anchor needed)
  targetEpochMs?: number;   // countdown: when it hits zero
  startEpochMs?: number;    // stopwatch: when it started
  running: boolean;         // false = frozen (paused); ignored for clock
  frozenValueMs?: number;   // when paused, the exact ms to display
  title?: string;           // optional heading, e.g. "Serviciul începe în"
  zeroMessage?: string;     // countdown: shown when it reaches 0, e.g. "Bine ați venit!"
  hideTitleAtZero?: boolean; // countdown: la final rămâne doar mesajul (sau imaginea), fără titlu
  zeroImage?: string;        // countdown: imagine (cale pe disc) arătată la final în locul mesajului
  afterZero?: 'stay' | 'black' | 'stop'; // countdown: ce se întâmplă la 0 (implicit: rămâne mesajul)
  afterZeroSeconds?: number;             // countdown afterZero='stop': secunde până la închiderea proiecției
  clock24h?: boolean;       // clock: 24h (default) vs 12h
  clockShowSeconds?: boolean; // clock: afișează secundele (implicit DEZACTIVATE — economie de CPU)
  clockAnalog?: boolean;    // clock: cadran analogic în loc de digital
  background?: { type: 'color' | 'gradient' | 'image'; value: string } | null; // fundal per-proiecție (ca la Realtime)
}

export interface PresShape {
  x: number; y: number; w: number; h: number;  // procente din slide (0–100)
  html: string;                                 // subset restrâns (p/ul/ol/li/b/i/u/s/br/span)
  anchor?: 'middle' | 'bottom';                 // ancorarea verticală a textului
  columns?: number;   // împărțirea textului pe coloane (1–3)
  fontScale?: number; // multiplicator de mărime per casetă (1 = normal)
  imageSrc?: string;  // dacă e setat, caseta e o IMAGINE (cale absolută în cache), nu text
  effect?: PresEffect;              // efectul casetei pe ecran (lipsă = fără efect)
  effectSpeed?: 'slow' | 'fast';    // lipsă = normal
  effectSize?: 'small' | 'large';   // cât de tare; lipsă = mediu
}

export type PresEffect = 'pulse' | 'fadeIn' | 'float' | 'blink';

// ce a reușit importul de PPT să aducă — pentru un toast informativ
export interface ImportSummary {
  slides: number;
  textBoxes: number;
  images: number;
  background: boolean;
  colors: boolean;
}

export interface PresSlide {
  bgColor?: string;
  bgGradient?: string;
  bgImage?: string;
  shapes: PresShape[];
}

export interface Presentation {
  name: string;
  slides: PresSlide[];
  transparent?: boolean;  // fără fundalul din fișier: totul apare peste fundalul aplicației
}

export interface TemplateInfo { file: string; name: string; builtin?: boolean }

export interface ProjectionTextData {
  text?: string;            // free-text message, rendered centered + auto-fit
  shapes?: PresShape[];     // slide de prezentare (forme poziționate procentual)
  background?: { type: 'color' | 'gradient' | 'image'; value: string } | null;
  textColor?: string;       // culoarea textului (override peste contentTextColor global)
  fontFamily?: string;      // fontul anunțului (gol = fontul implicit al proiecției)
  slideKey?: string;        // se schimbă odată cu slide-ul: efectele de intrare pornesc din nou
}

/** O problemă sau o sugestie trimisă autorilor, cu starea și răspunsul lor. */
/** Anunț general de la autori; `shown` = secundele în care a stat deja pe ecran. */
export interface Announcement {
  id: number;
  title: string;
  body: string;
  important: boolean;
  min_seconds: number;
  until: string | null;
  created_at: string;
  shown: number;
}

export interface SentMessage {
  id: number;
  kind: 'bug' | 'suggestion';
  subject: string;
  body: string;
  status: 'new' | 'triaged' | 'open' | 'resolved' | 'rejected';
  reply: string;
  replied_at: string | null;
  created_at: string;
  unread: boolean;          // are un răspuns pe care omul nu l-a citit încă
}

export interface DisplayInfo {
  id: number;
  /** numele spus de monitor (ex. „EPSON PJ”); poate fi gol */
  nume: string;
  /** eticheta pusă de biserică („Proiector sala”); gol = nepusă */
  eticheta: string;
  isPrimary: boolean;
  /** ecranul laptopului */
  internal: boolean;
  /** rezoluția nativă, în pixeli reali */
  width: number;
  height: number;
  /** ecranul ales pentru proiecție */
  ales: boolean;
  /** mai e conectat un monitor identic (același nume și rezoluție) */
  geaman: boolean;
}

export interface DisplayList {
  ecrane: DisplayInfo[];
  /** ecranul ales pentru proiecție nu e conectat acum: numele lui */
  alesLipsa: string | null;
}

export type BgType = 'color' | 'image' | 'video';

/** Cât s-a descărcat din acompaniamente și cât ar fi în total. */
export interface AccompanimentStats {
  have: number;
  total: number;
  bytes: number;
  totalBytes: number;
  folder: string;
  revision: number | null;
}

export interface AccompanimentInfo {
  n: number;
  /** Durata, în milisecunde. */
  ms: number;
  bytes: number;
  local: boolean;
  path: string | null;
}

/** Înregistrarea nu se potrivește cu textul: pianul cântă mai puțin (`short`) sau mai mult (`long`). */
export interface SyncWarning {
  kind: 'short' | 'long';
  /** Câte tururi cântă înregistrarea. */
  audio: number;
  /** Câte strofe are textul. */
  text: number;
}

export interface HymnSync {
  /** `[slide, sfarsit_ms, reintrare_ms]`; `slide = -1` e preludiul. */
  marks: [number, number, number][];
  /** O literă pe slide (`S` / `R`), forma textului pentru care s-au făcut marcajele. */
  form: string | null;
  warn: SyncWarning | null;
  source: 'local' | 'hangar';
}

export interface SyncMarkerStatus {
  loggedIn: boolean;
  /** Secunde Unix; 0 dacă nu e cunoscut. */
  expires: number;
  /** Imnuri salvate aici și încă neplecate în hangar. */
  pending: number[];
  sent: number[];
  /** Trimiteri refuzate definitiv de hangar, cu motivul. */
  refused: { n: number; error: string }[];
}

export interface SyncWorkItem {
  n: number;
  variant: string;
  priority: 'calibrare' | 'nesigur' | string;
  submissions: number;
  installs: number;
  mine: number;
  /** Marcajele calculate, punct de plecare pentru om; nu se publică. */
  hint?: [number, number, number][];
}

/** Ce a pus peste setări fișierul încărcat (`electron/settingsTransfer.ts`). */
export type SettingsImportResult =
  | { eroare: 'nu-e-fisier-setari' | 'versiune-noua' }
  | {
      fisier: string;
      grupe: ('culori' | 'fundal' | 'fundalImnuri' | 'fundalBiblia' | 'interfata' | 'acompaniament' | 'biserica')[];
      lipsa: { fisier: string; unde: 'fundal' | 'fundalImnuri' | 'fundalBiblia' }[];
      setari: AppSettings;
    };

export interface AppSettings {
  projectionDisplayId?: number;
  bgType?: BgType;
  bgColor?: string;        // hex, e.g. '#0a0a1a'
  bgImagePath?: string;    // absolute path on disk
  bgVideoPath?: string;    // absolute path on disk
  bgOpacity?: number;      // 0–1, opacity of the media layer (default 1)
  hymnNumberColor?: string; // hex, e.g. '#9fb3ff'
  contentTextColor?: string; // hex, e.g. '#ffffff'
  bibleRefScale?: number;    // mărimea trimiterii de sub verset (1 = normal)
  announceFont?: string;     // fontul ales ultima oară la Anunțuri
  hymnFont?: string;         // fontul strofelor pe proiecție (gol = implicit)
  bibleFont?: string;        // fontul versetelor pe proiecție (gol = implicit)
  adminPasswordHash?: string; // bcrypt-like hash or empty
  projectionFontSize?: number; // font size multiplier, default 1.2
  /** Mărime separată per tab; lipsă pentru un tab → se folosește `projectionFontSize`. */
  projectionFontSizeByTab?: { imnuri?: number; biblia?: number };
  /** Fundal separat per tab, PESTE fundalul general de mai sus. Fără override → moștenește. */
  bgByTab?: {
    imnuri?: { bgType?: BgType; bgColor?: string; bgImagePath?: string; bgVideoPath?: string; bgOpacity?: number };
    biblia?: { bgType?: BgType; bgColor?: string; bgImagePath?: string; bgVideoPath?: string; bgOpacity?: number };
  };
  /** Tema interfeței PROPRII a aplicației (nu a proiecției); implicit 'dark'. */
  appTheme?: 'dark' | 'light';
  /** Limba interfeței proprii a aplicației. */
  uiLanguage?: 'ro' | 'en';
  /** Versiunea pornită ultima dată — după o actualizare, de aici știm ce e nou. */
  lastRunVersion?: string;
  /** Traducerea Bibliei; implicit 'cornilescu'. */
  bibleTranslation?: string;
  audioOutputDeviceId?: string; // unde iese sunetul: video proiectat + acompaniament
  // ── Acompaniament instrumental ──
  accompanimentFolder?: string; // unde se salvează MP3-urile; implicit userData/acompaniament
  accompanimentVolume?: number; // 0..1, reținut între sesiuni
  /** Avansul la play sincronizat; 3000 e doar implicitul, alegerea se păstrează. */
  syncTitleDelayMs?: number;
  syncLeadMs?: number;
  /** Bara cu taste de jos din fereastra principală; implicit vizibilă. */
  showKeyBar?: boolean;
  debugLog?: boolean; // enable detailed debug logging to file
  windowBounds?: { x: number; y: number; width: number; height: number };
  windowMaximized?: boolean; // true = fereastra era maximizată la ultima închidere
  downloadFolder?: string; // custom download folder for YouTube videos
  sidebarWidth?: number; // pixels, default 200 (deprecated — use layoutWidths)
  previewWidth?: number; // pixels, default 640 (deprecated — use layoutWidths)
  layoutWidths?: {
    imnuri?: { sidebarWidth: number; previewWidth: number };
    biblia?: { sidebarWidth: number; previewWidth: number };
    video?: { sidebarWidth: number; previewWidth: number };
  };
  // ── Contribuții + corecturi OTA ──
  contribName?: string;       // nume/biserică, opțional, atașat contribuțiilor
  contribInstallId?: string;  // ID anonim al instalării (generat la prima trimitere)
  contribLastCheckAt?: string; // ISO — ultima verificare de trimitere (max 1/zi)
  contribSentHashes?: Record<string, string>; // cheie imn -> hash ultima trimitere (dedup)
  correctionsLastSeq?: number; // ultimul seq aplicat din feed-ul OTA
  correctionsLastCheckAt?: string; // ISO — ultima verificare a feed-ului (max 1/zi)
  // ── Registrul instalărilor + recuperare parolă ──
  churchName?: string;        // numele bisericii (obligatoriu la configurare)
  churchCity?: string;        // localitatea
  registrySentKey?: string;   // nefolosit din v1.4.0 (profilul se suprascrie pe server)
  updateChannel?: 'stable' | 'beta';  // canalul de actualizare ales de utilizator
  pendingDowngrade?: boolean; // adevărat doar între ieșirea din beta și primul update reușit
  unlockCodeHash?: string;    // sha256 al codului de deblocare activ (parolă uitată)
  unlockCodeExpiry?: string;  // ISO — expirarea codului (7 zile)
  uiZoom?: number;            // marime text interfata fereastra principala (setZoomFactor), default 1
}

export interface YouTubeEntry {
  id: string;
  url: string;
  title: string;
  fileName: string;
  status: 'downloading' | 'ready' | 'error';
  error?: string;
  addedAt: string;
  audioOnly?: boolean; // descărcat fără imagine (.m4a)
  localUrl?: string; // present for local file entries in unified playlist
  durationSec?: number;
  thumbUrl?: string; // imagine din clip, ca adresă data:
}

export interface IElectronAPI {
  db: {
    getAllHymns: (categoryId?: number) => Promise<Hymn[]>;
    getAllHymnsWithSnippets: (categoryId?: number) => Promise<Hymn[]>;
    getHymn: (number: string) => Promise<Hymn | undefined>;
    searchHymns: (query: string, categoryId?: number) => Promise<Hymn[]>;
    searchHymnsContent: (query: string, categoryId?: number) => Promise<Hymn[]>;
    getHymnWithSections: (id: number) => Promise<HymnWithSections | null>;
    createHymnWithSections: (payload: CreateHymnInput) => Promise<number>;
    nextHymnNumber: () => Promise<string>;
    hymnOnNumber: (number: string, categoryId: number | null, excludeId?: number) => Promise<{ id: number; title: string } | null>;
    updateHymnWithSections: (id: number, payload: { number: string; title: string; sections: { type: 'strofa' | 'refren'; text: string }[] }) => Promise<void>;
    importPresentations: (dirPath: string, categoryId?: number) => Promise<ImportResult>;
    importPresentationFiles: (filePaths: string[], categoryId?: number) => Promise<ImportResult>;
    hymnsToReview: () => Promise<HymnToReview[]>;
    countToReview: () => Promise<number>;
    markReviewed: (id: number) => Promise<void>;
    clearAll: () => Promise<void>;
    getCategories: () => Promise<Category[]>;
    createCategory: (name: string) => Promise<Category>;
    updateCategory: (id: number, name: string) => Promise<void>;
    deleteCategory: (id: number) => Promise<void>;
    exportDb: (destPath: string) => Promise<void>;
    exportJsonBackup: (destPath: string) => Promise<BackupSummary>;
    importJsonBackup: (filePath: string) => Promise<BackupSummary>;
  };
  hymn: {
    update: (id: number, number: string, title: string) => Promise<void>;
    setCategory: (id: number, categoryId?: number) => Promise<void>;
    delete: (id: number) => Promise<void>;
  };
  section: {
    add: (hymnId: number, type: 'strofa' | 'refren', text: string) => Promise<void>;
    update: (id: number, type: 'strofa' | 'refren', text: string) => Promise<void>;
    delete: (id: number) => Promise<void>;
    reorder: (sections: { id: number; order_index: number }[]) => Promise<void>;
  };
  bible: {
    getBooks: (translation?: string) => Promise<BibleBook[]>;
    getChapters: (bookId: number) => Promise<number[]>;
    getVerses: (bookId: number, chapter: number) => Promise<BibleVerse[]>;
    search: (query: string, bookId?: number, chapter?: number, translation?: string) => Promise<BibleVerse[]>;
    getVerseRange: (bookId: number, chapter: number, startVerse: number, endVerse: number) => Promise<BibleVerse[]>;
    hasData: () => Promise<boolean>;
    getTranslations: () => Promise<BibleTranslationInfo[]>;
  };
  dialog: {
    selectFolder: () => Promise<string | undefined>;
    selectPresentationFiles: () => Promise<string[] | undefined>;
    saveFile: (defaultName: string) => Promise<string | undefined>;
    saveJsonFile: (defaultName: string) => Promise<string | undefined>;
    selectJsonFile: () => Promise<string | undefined>;
    pickMedia: (mediaType: 'image' | 'video') => Promise<string | undefined>;
  };
  settings: {
    get: () => Promise<AppSettings>;
    set: (patch: Partial<AppSettings>) => Promise<void>;
    setUiZoom: (factor: number) => Promise<void>;
    /** Salvează setările care se pot muta pe alt calculator; null = renunțat. */
    exportToFile: () => Promise<{ fisier: string; imagini: number; imaginiLipsa: string[] } | null>;
    /** Încarcă setările dintr-un fișier; null = renunțat. */
    importFromFile: () => Promise<SettingsImportResult | null>;
    /** Doar în fereastra de proiecție: setările salvate, după fiecare schimbare. */
    onChanged: (cb: (settings: AppSettings) => void) => void;
    offChanged: () => void;
  };
  accompaniment: {
    stats: () => Promise<AccompanimentStats>;
    refresh: () => Promise<AccompanimentStats>;
    /**
     * Ce există pe server, ce e pe disc și ce are marcaje de sincronizare (numere de imn),
     * plus imnurile la care înregistrarea nu se potrivește cu textul.
     */
    states: () => Promise<{
      available: number[]; present: number[]; synced: number[]; warn: Record<number, SyncWarning>;
    }>;
    onChanged: (cb: () => void) => void;
    offChanged: () => void;
    info: (numar: number) => Promise<AccompanimentInfo | null>;
    /** Descarcă dacă lipsește; null când nu există fișier sau nu e internet. */
    ensure: (numar: number) => Promise<{ path: string; ms: number; bytes: number } | null>;
    downloadAll: () => Promise<{ ok: number; esuate: number; oprit: boolean; discPlin?: boolean }>;
    stopAll: () => Promise<void>;
    removeAll: () => Promise<{ sterse: number; stats: AccompanimentStats }>;
    folder: () => Promise<string>;
    /** Octetii fisierului, pentru un Blob in renderer. null daca lipseste. */
    bytes: (numar: number) => Promise<Uint8Array | null>;
    /** `[index_slide, sfarsit_ms, reintrare_ms]`; null daca imnul nu e aprobat. */
    marks: (numar: number) => Promise<[number, number, number][] | null>;
    /** Marcajele folosite la redare, cu forma pentru care s-au făcut și problema înregistrării. */
    sync: (numar: number) => Promise<HymnSync | null>;
    refreshMarks: () => Promise<number>;
    /**
     * Marcaje făcute cu mâna în panoul de administrare. `null` le șterge. `form` și
     * `raw` (apăsările dinainte de lipire) pleacă în hangar cu trimiterea.
     */
    setMarks: (numar: number, marks: [number, number, number][] | null,
      extra?: { form?: string | null; raw?: number[] }) => Promise<number>;
    exportMarks: (catre: string) => Promise<number>;
    onProgress: (cb: (numar: number, procent: number) => void) => void;
    offProgress: () => void;
    onBulk: (cb: (facute: number, total: number, numar: number, procent: number) => void) => void;
    offBulk: () => void;
    onBulkDone: (cb: (r: { ok: number; esuate: number; oprit: boolean; discPlin?: boolean }) => void) => void;
    offBulkDone: () => void;
  };
  syncMarker: {
    login: (password: string) => Promise<
      { ok: true; expires: number } | { ok: false; reason: 'parola' | 'limita' | 'offline' | 'refuz' }>;
    logout: () => Promise<void>;
    status: () => Promise<SyncMarkerStatus>;
    flush: () => Promise<{ sent: number; pending: number; needLogin: boolean }>;
    /** null = n-am putut aduce lista (fără internet sau fără cheie). */
    work: () => Promise<SyncWorkItem[] | null>;
    takeover: (numar: number, ms: number) => Promise<void>;
  };
  registry: {
    submit: () => Promise<boolean>;
    unlockRequest: (phone: string) => Promise<{ ok: boolean; requestCode?: string; error?: string }>;
    unlockVerify: (code: string) => Promise<boolean>;
    /** Cererea de deblocare încă valabilă (fereastra o regăsește la redeschidere). */
    unlockPending: () => Promise<{ requestCode: string } | null>;
    /** Au aprobat autorii deblocarea în hangar? true = parola veche e ștearsă. */
    unlockCheck: () => Promise<boolean>;
  };
  adminPassword: {
    /** Salvează parola nouă (hash scrypt) și întoarce hash-ul scris în setări. */
    set: (pw: string) => Promise<string>;
    /** Parola se potrivește cu cea salvată? Un hash vechi se rescrie pe loc. */
    check: (pw: string) => Promise<boolean>;
  };
  contrib: {
    status: () => Promise<{ pending: number; sent: number }>;
    decisions: () => Promise<PendingDecision[]>;
    notices: () => Promise<{
      kind: 'acceptat' | 'respins'; title: string; category: string; number: string; moved: boolean; note: string;
    }[]>;
    refreshDecisions: () => Promise<number>;
    /** „Am înțeles" la o decizie de citit. */
    resolveDecision: (hash: string) => Promise<{ ok: boolean; error?: string }>;
    hymnStates: () => Promise<HymnState[]>;
    applyHymnState: (key: string, alegere: 'adopta-oficial' | 'pastreaza-al-meu' | 'pune-la-loc-al-meu')
      => Promise<{ ok: boolean; error?: string }>;
    onDecisions: (cb: (n: number) => void) => void;
    offDecisions: () => void;
  };
  presentation: {
    pickFile: () => Promise<string | undefined>;
    parse: (filePath: string) => Promise<{ ok: true; data: Presentation; summary?: ImportSummary } | { ok: false; error: string }>;
    parseHymn: (filePath: string) => Promise<{ ok: true; data: { number: string; title: string; sections: { type: 'strofa' | 'refren'; text: string }[] } } | { ok: false; error: string }>;
  };
  templates: {
    list: () => Promise<TemplateInfo[]>;
    load: (file: string) => Promise<Presentation>;
    save: (name: string, data: Presentation, file?: string) => Promise<TemplateInfo>;
    delete: (file: string) => Promise<void>;
    reorder: (files: string[]) => Promise<void>;
    resetBuiltin: (file: string) => Promise<Presentation>;
  };
  screen: {
    getDisplays: () => Promise<DisplayList>;
    choose: (id: number) => Promise<DisplayList>;
    setLabel: (id: number, eticheta: string) => Promise<DisplayList>;
    /** 3 secunde, pe fiecare monitor, eticheta lui. */
    identify: () => Promise<void>;
  };
  openExternal: (url: string) => Promise<void>;
  projection: {
    open: (sections: HymnSection[], hymnTitle: string, hymnNumber: string, startIndex?: number, contentType?: 'hymn' | 'bible', bibleRef?: string) => Promise<void>;
    navigate: (sections: HymnSection[], index: number, hymnTitle: string, hymnNumber: string, contentType?: 'hymn' | 'bible', bibleRef?: string) => Promise<void>;
    updateHymn: (sections: HymnSection[], hymnTitle: string, hymnNumber: string, startIndex?: number, contentType?: 'hymn' | 'bible', bibleRef?: string) => Promise<void>;
    close: () => Promise<void>;
    sendKeyRequest: (action: 'prev' | 'next' | 'close' | ActiuneMarime) => Promise<void>;
    onSlide: (cb: (data: ProjectionSlideData) => void) => void;
    offSlide: () => void;
    onControllerSync: (cb: (data: { currentIndex: number }) => void) => void;
    offControllerSync: () => void;
    /** Operatorul a navigat din fereastra de proiecție (tastele apăsate acolo). */
    onOperatorNav: (cb: (data: { currentIndex: number }) => void) => void;
    offOperatorNav: () => void;
    onClosed: (cb: () => void) => void;
    offClosed: () => void;
    /** `nume` = ecranul de proiecție ales, când lipsește. */
    onScreen: (cb: (data: { conectat: boolean; nume?: string }) => void) => () => void;
    onZoom: (cb: (action: ActiuneMarime) => void) => void;
    offZoom: () => void;
    reportZoom: (stare: MarimeProiectie) => Promise<void>;
    onZoomLevel: (cb: (stare: MarimeProiectie) => void) => void;
    offZoomLevel: () => void;
    signalReady: () => void;
    // Special full-screen modes (timer/clock/free text). Sending any of these
    // takes over the projection; sendSlide/hymn/bible returns to normal content.
    showTimer: (data: ProjectionTimerData) => Promise<void>;
    showText: (data: ProjectionTextData) => Promise<void>;
    updateText: (data: ProjectionTextData) => Promise<void>;
    updateTimer: (data: ProjectionTimerData) => Promise<void>;
    onTimer: (cb: (data: ProjectionTimerData) => void) => void;
    offTimer: () => void;
    onText: (cb: (data: ProjectionTextData) => void) => void;
    offText: () => void;
  };
  update: {
    /** `notes` = nota publică din hangar a versiunii noi (doar a ei, nu și a celor sărite). */
    check: () => Promise<{ available: boolean; version?: string; notes?: string }>;
    download: () => Promise<void>;
    install: () => Promise<{ amanat: boolean }>;
    openLogFile: () => void;
    onProgress: (cb: (data: { percent: number; bytesPerSecond: number; transferred: number; total: number }) => void) => () => void;
    offProgress: () => void;
    onDownloaded: (cb: (data: { version: string }) => void) => () => void;
    offDownloaded: () => void;
    onError: (cb: (msg: string) => void) => () => void;
    offError: () => void;
    getChannel: () => Promise<'stable' | 'beta'>;
    setChannel: (channel: 'stable' | 'beta') => Promise<'stable' | 'beta'>;
    forcedState: () => Promise<{ required: boolean; version: string | null; reason: string }>;
    downloadPage: () => Promise<string>;
    onForced: (cb: (data: { version: string | null; reason: string; notes: string }) => void) => void;
    offForced: () => void;
    onForcedWaiting: (cb: (data: { version: string | null }) => void) => void;
    offForcedWaiting: () => void;
  };
  feedback: {
    send: (payload: {
      kind: 'bug' | 'suggestion';
      subject: string;
      body: string;
      severity?: 'low' | 'medium' | 'high' | 'critical';
      contact?: string;
      attachLog?: boolean;
    }) => Promise<{ ok: true } | { ok: false; reason: 'rate-limit' | 'refused' | 'offline'; message: string }>;
    pending: () => Promise<number>;
    retryPending: () => Promise<number>;
    logPreview: () => Promise<string>;
    messages: () => Promise<SentMessage[]>;
    unreadReplies: () => Promise<number>;
    markRead: (ids: number[]) => Promise<void>;
    /** Anunțurile generale necitite și încă valabile, cu cât au stat deja pe ecran. */
    /** Identitatea instalării, aceeași ca în hangar. */
    installId: () => Promise<string>;
    announcements: () => Promise<Announcement[]>;
    announcementShown: (id: number, seconds: number) => Promise<void>;
    announcementRead: (id: number) => Promise<void>;
  };
  video: {
    pickFile: () => Promise<string | undefined>;
    prepare: (filePath: string) => Promise<{ url?: string; name?: string; converted?: boolean; error?: string }>;
    startPlayback: (url: string, name: string) => Promise<void>;
    load: (filePath: string) => Promise<{ url?: string; name?: string; converted?: boolean; error?: string }>;
    play: () => Promise<void>;
    pause: () => Promise<void>;
    stop: () => Promise<void>;
    seek: (time: number) => Promise<void>;
    volume: (vol: number) => Promise<void>;
    loadUrl: (url: string) => Promise<{ url: string; name: string }>;
    onStatus: (cb: (data: { currentTime: number; duration: number; paused: boolean }) => void) => void;
    offStatus: () => void;
    onLoad: (cb: (url: string, name: string) => void) => void;
    offLoad: () => void;
    onPlay: (cb: () => void) => void;
    offPlay: () => void;
    onPause: (cb: () => void) => void;
    offPause: () => void;
    onStop: (cb: () => void) => void;
    offStop: () => void;
    onSeek: (cb: (time: number) => void) => void;
    offSeek: () => void;
    onVolume: (cb: (vol: number) => void) => void;
    offVolume: () => void;
    onConverting: (cb: (converting: boolean) => void) => void;
    offConverting: () => void;
    onConvertProgress: (cb: (line: string) => void) => void;
    offConvertProgress: () => void;
    sendStatus: (data: { currentTime: number; duration: number; paused: boolean }) => void;
    sendError: (msg: string) => void;
    onError: (cb: (msg: string) => void) => void;
    offError: () => void;
  };
  ytdlp: {
    isInstalled: () => Promise<boolean>;
    install: () => Promise<{ success: boolean; error?: string }>;
    version: () => Promise<string>;
    health: () => Promise<{ installed: boolean; version: string; staleDays: number }>;
    update: () => Promise<{ success: boolean; version?: string; error?: string }>;
    getStreamUrl: (videoUrl: string) => Promise<{ url: string; error?: string }>;
  };
  youtube: {
    getPlaylist: () => Promise<YouTubeEntry[]>;
    add: (url: string, title?: string, audioOnly?: boolean) => Promise<{ entry?: YouTubeEntry; error?: string }>;
    updateTitle: (id: string, title: string) => Promise<void>;
    remove: (id: string) => Promise<void>;
    delete: (id: string) => Promise<void>;
    reorder: (orderedIds: string[]) => Promise<void>;
    retryDownload: (id: string) => Promise<void>;
    getFileUrl: (id: string) => Promise<{ url?: string; name?: string; error?: string }>;
    onProgress: (cb: (id: string, percent: number, line: string) => void) => void;
    offProgress: () => void;
    onStatus: (cb: (id: string, status: string, error: string) => void) => void;
    offStatus: () => void;
    onInfo: (cb: (id: string, durationSec: number | undefined, thumbUrl: string | undefined) => void) => void;
    offInfo: () => void;
  };
  playlist: {
    addLocal: (url: string, name: string) => Promise<{ entry?: YouTubeEntry; error?: string }>;
    getFileUrl: (id: string) => Promise<{ url?: string; name?: string; error?: string }>;
    getFilePath: (id: string) => Promise<string | null>;
    revealInFolder: (filePath: string) => Promise<void>;
    getDownloadFolder: () => Promise<string>;
  };
}

declare global {
  interface Window {
    electron: IElectronAPI;
  }
}

/**
 * O decizie a autorilor care așteaptă un răspuns de la utilizator: fie o corectură
 * de-a lui care nu a fost preluată, fie un imn propriu care a intrat în colecția
 * oficială și acum are un duplicat local.
 */
export interface PendingDecision {
  hash: string;
  key: string;
  category: string;
  number: string;
  title: string;
  status: 'accepted' | 'rejected';
  note: string;
  publishedAs?: { category: string; number: string };
  fel: 'corectura' | 'imn';
  /** Imnul oficial e pe disc, iar copia din „Imnurile mele" a fost ștearsă (oricare ar fi fost textul ei). */
  autoCleaned?: boolean;
}

/**
 * Un imn despre care aplicația are ceva de spus: fie am publicat o variantă oficială
 * mai nouă pe care n-am pus-o peste a bisericii, fie i-am înlocuit varianta pentru că
 * textul oficial era greșit.
 */
export interface HymnState {
  key: string;
  category: string;
  number: string;
  fel: 'oficial-nou' | 'inlocuit';
  titlu: string;
  cand: string;
}
