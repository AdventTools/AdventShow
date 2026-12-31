import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// ═════════════════════════════════════════════════════════════════════════════
// Hangar — singurul drum prin care aplicația vorbește cu serverul nostru.
//
// Înlocuiește complet cele două formulare Google de până acum (registrul
// instalărilor + contribuțiile la imnuri) și adaugă ce nu se putea face prin
// formulare: heartbeat, rapoarte de eroare, feed-uri de conținut, update
// obligatoriu.
//
// Trei endpointuri publice, fără autentificare — o aplicație desktop nu poate
// ține un secret, iar cheia de proiect ajunge oricum în `app-update.yml` din
// fiecare installer. Ce protejează serverul sunt plafoanele lui, nu un token.
//
// REGULA modulului: nimic de aici nu blochează pornirea, proiecția sau
// închiderea aplicației. Fără internet totul tace și se reia mai târziu.
// ═════════════════════════════════════════════════════════════════════════════

export const HANGAR_BASE = 'https://hangar.it4all.ro';
/** Cheia publică a proiectului. Nu e un secret — e doar segmentul din URL. */
export const HANGAR_KEY = 'ba3166b608233a30';

export const HANGAR_FEED_URL = `${HANGAR_BASE}/d/${HANGAR_KEY}/`;
export const HANGAR_DOWNLOAD_URL = `${HANGAR_BASE}/get/${HANGAR_KEY}/`;
/** Corecturile publicate de autori, citite de aplicație (vezi contrib.ts). */
export const HANGAR_CORRECTIONS_URL = `${HANGAR_FEED_URL}corrections.json`;
const TRACK_URL = `${HANGAR_BASE}/hub/track.php`;
const REPORT_URL = `${HANGAR_BASE}/hub/report.php`;
const CONTENT_URL = `${HANGAR_BASE}/hub/content.php`;

const TIMEOUT_MS = 8000;
/** La pornire, apoi din 6 în 6 ore — cadența din contractul hangar. */
export const HEARTBEAT_INTERVAL_MS = 6 * 3600 * 1000;
/** Coada de retrimitere: câte rapoarte reținem cât timp nu e internet. */
const QUEUE_MAX = 25;
const QUEUE_FILE = 'hangar-queue.json';
const MESSAGES_FILE = 'hangar-mesaje.json';

export type UpdateChannel = 'stable' | 'beta';

export interface HangarSettings {
  contribInstallId?: string;
  contribName?: string;
  churchName?: string;
  churchCity?: string;
  updateChannel?: UpdateChannel;
  /** Limba interfeței; hangarul o primește ca să știm câte instalări sunt în engleză. */
  uiLanguage?: 'ro' | 'en';
  /** Cheia de marcator primită pe parola comună; legată de instalare, expiră singură. */
  syncKey?: string;
  /** Secunde Unix. */
  syncKeyExpires?: number;
}

/**
 * Ce fel de calculator e: sistemul, procesorul, memoria, ecranele. Fără nume de
 * utilizator, de calculator sau numere de serie — doar cât să știm pe ce rulează
 * aplicația înainte să cerem un sistem mai nou (Electron mută pragul de macOS la
 * câteva versiuni).
 */
export interface SystemInfo {
  os: string;
  os_version: string;
  cpu: string;
  cores: number;
  ram_gb: number;
  /** Aplicația de Intel pornită pe un Mac cu procesor Apple, prin Rosetta. */
  translated: boolean;
  displays: string[];
  gpu?: string;
  model?: string;
}

export interface HangarDeps {
  appVersion: string;
  /** Lipsește la apelurile care nu raportează nimic despre calculator. */
  system?: () => Promise<SystemInfo>;
  userDataDir: string;
  getSettings: () => HangarSettings;
  patchSettings: (patch: Partial<HangarSettings>) => void;
  log: (...args: unknown[]) => void;
}

export type TrackEvent = 'launch' | 'heartbeat' | 'check' | 'install' | 'update' | 'error';

/** Ce răspunde hub-ul la fiecare ping — destul cât să știm dacă update-ul e obligatoriu. */
export interface TrackReply {
  ok: boolean;
  latest: string | null;
  mandatory: boolean;
  minSupported: string;
  rollout: number;
  notes: string;
  download: string;
}

/** O propunere de modificare a unui imn, trimisă spre verificarea autorilor. */
export interface ContentProposal {
  action: 'modificat' | 'adaugat';
  category: string | null;
  number: string;
  title: string;
  sections: { type: 'strofa' | 'refren'; text: string }[];
  before: { title: string; sections: { type: string; text: string }[] } | null;
  /** sha256 al conținutului — cheia de idempotență, calculată în contrib.ts. */
  hash: string;
}

export interface ReportPayload {
  kind: string;                     // bug | suggestion | crash | unlock | contribution
  subject?: string;
  body?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  area?: string;
  contact?: string;
  dedup?: string;
  fields?: Record<string, string>;
  log?: string;
  log_name?: string;
}

export type ReportResult =
  | { ok: true; id?: number; created?: boolean }
  | { ok: false; reason: 'rate-limit' | 'refused' | 'offline'; queued: boolean; message: string };

// ── Utilitare ────────────────────────────────────────────────────────────────

export function hangarPlatform(): 'win' | 'mac' | 'linux' {
  return process.platform === 'win32' ? 'win' : process.platform === 'darwin' ? 'mac' : 'linux';
}

/**
 * ID-ul anonim al instalării. Refolosim `contribInstallId`, cel generat de
 * versiunile vechi pentru formularele Google: așa instalările existente rămân
 * aceleași rânduri în hangar în loc să apară ca instalări noi.
 */
export function installId(deps: HangarDeps): string {
  const s = deps.getSettings();
  if (s.contribInstallId) return s.contribInstallId;
  const id = crypto.randomUUID();
  deps.patchSettings({ contribInstallId: id });
  return id;
}

export function updateChannel(deps: HangarDeps): UpdateChannel {
  return deps.getSettings().updateChannel === 'beta' ? 'beta' : 'stable';
}

function limbaInterfetei(deps: HangarDeps): 'ro' | 'en' {
  return deps.getSettings().uiLanguage === 'en' ? 'en' : 'ro';
}

/**
 * Codul real de stare. nginx înlocuiește corpul răspunsurilor 400/401/403/404/500
 * cu pagina lui de eroare, așa că hub-ul le remapează pe sârmă; adevărul e în
 * headerul `X-Hub-Status`.
 */
function hubStatus(res: Response): number {
  const raw = Number(res.headers.get('x-hub-status'));
  return Number.isFinite(raw) && raw > 0 ? raw : res.status;
}

async function postJson(url: string, body: unknown, timeoutMs = TIMEOUT_MS,
  headers: Record<string, string> = {}, method: 'POST' | 'GET' = 'POST'):
  Promise<{ res: Response; json: Record<string, unknown> } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json', ...headers } : headers,
      body: method === 'POST' ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    let json: Record<string, unknown> = {};
    try { json = await res.json() as Record<string, unknown>; } catch { /* corp non-JSON */ }
    return { res, json };
  } catch {
    return null; // offline / timeout — apelantul decide dacă reîncearcă
  } finally {
    clearTimeout(timer);
  }
}

// ── Telemetrie și heartbeat ──────────────────────────────────────────────────

/**
 * Un ping. `profile` (biserica + localitatea) se trimite la fiecare apel: pe
 * server se SUPRASCRIE, nu se acumulează, deci nu trebuie să ținem evidența a ce
 * am trimis deja — exact ce lipsea la varianta cu formular Google, unde fiecare
 * retrimitere producea un rând nou.
 */
export async function track(
  deps: HangarDeps, event: TrackEvent, extra: { from?: string } = {},
): Promise<TrackReply | null> {
  const s = deps.getSettings();
  const profile: Record<string, string> = {};
  if ((s.churchName || '').trim()) profile.biserica = s.churchName!.trim();
  if ((s.churchCity || '').trim()) profile.localitatea = s.churchCity!.trim();
  if ((s.contribName || '').trim()) profile.persoana_contact = s.contribName!.trim();

  const system = deps.system ? await deps.system().catch(() => undefined) : undefined;
  const out = await postJson(TRACK_URL, {
    project: HANGAR_KEY,
    install: installId(deps),
    event,
    version: deps.appVersion,
    from: extra.from,
    channel: updateChannel(deps),
    platform: hangarPlatform(),
    arch: process.arch,
    lang: limbaInterfetei(deps),
    ...(system ? { system } : {}),
    ...(Object.keys(profile).length ? { profile } : {}),
  }, 6000);

  if (!out || hubStatus(out.res) !== 200) return null;
  return out.json as unknown as TrackReply;
}

/**
 * Pornește heartbeat-ul. Timer-ul e `unref`-uit: dacă tot restul aplicației s-a
 * închis, procesul nu mai are motiv să rămână viu pentru un ping.
 *
 * `alsoDo` rulează la fiecare bătaie, după ping: acolo intră verificarea de
 * corecturi și verdictele propunerilor. Altfel un calculator lăsat pornit o
 * săptămână în biserică n-ar afla nimic nou până la o repornire.
 */
export function startHeartbeat(deps: HangarDeps, alsoDo?: () => void | Promise<void>): NodeJS.Timeout {
  const timer = setInterval(() => {
    track(deps, 'heartbeat')
      .then(() => alsoDo?.())
      .catch(() => { /* tăcere */ });
  }, HEARTBEAT_INTERVAL_MS);
  timer.unref?.();
  return timer;
}

// ── Propuneri de conținut (contribuțiile utilizatorilor) ─────────────────────

/**
 * Trimite propunerile de modificare a imnurilor. Autorii le văd în hangar ca
 * diferență înainte/după și publică ce merită păstrat.
 *
 * `hash` face dedup-ul PE SERVER: aceeași corectură retrimisă nu creează un rând
 * nou, iar venită de la altă biserică devine un al doilea vot pe același rând —
 * așa ies în față corecturile pe care le-au făcut mai mulți, independent.
 *
 * Întoarce null dacă nu s-a putut trimite (offline, refuz, limită): apelantul NU
 * marchează nimic ca trimis și reîncearcă la următoarea verificare.
 */
export async function sendProposals(
  deps: HangarDeps, kind: string, items: ContentProposal[],
): Promise<{ stored: number; duplicates: number } | null> {
  if (items.length === 0) return { stored: 0, duplicates: 0 };
  const out = await postJson(CONTENT_URL, {
    project: HANGAR_KEY,
    kind,
    install: installId(deps),
    name: (deps.getSettings().contribName || '').trim(),
    version: deps.appVersion,
    items,
  }, 20000);

  if (!out) return null;
  const status = hubStatus(out.res);
  if (status !== 200 || !out.json.ok) {
    deps.log(`[Hangar] propuneri refuzate (${status}):`, String(out.json.error ?? ''));
    return null;
  }
  return {
    stored: Number(out.json.stored ?? 0),
    duplicates: Number(out.json.duplicates ?? 0),
  };
}

/**
 * Compară două versiuni semver-ish. Întoarce <0 dacă a < b.
 * Suficient pentru „versiunea mea e sub minimul acceptat?" — nu tratează
 * prereleases, pentru că `minSupported` e mereu o versiune întreagă.
 */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => String(v || '0').replace(/^v/i, '').split('-')[0]
    .split('.').map(n => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

// ── Rapoarte (bug, sugestie, crash, formulare proprii) ───────────────────────

interface QueuedReport { payload: Record<string, unknown>; queuedAt: string; tries: number }

function queuePath(deps: HangarDeps): string {
  return path.join(deps.userDataDir, QUEUE_FILE);
}

function readQueue(deps: HangarDeps): QueuedReport[] {
  try {
    const raw = JSON.parse(fs.readFileSync(queuePath(deps), 'utf-8')) as QueuedReport[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeQueue(deps: HangarDeps, items: QueuedReport[]): void {
  try {
    // Cele mai vechi pleacă primele: un mesaj de acum trei luni nu mai ajută pe nimeni.
    fs.writeFileSync(queuePath(deps), JSON.stringify(items.slice(-QUEUE_MAX), null, 2), 'utf-8');
  } catch (err) {
    deps.log('[Hangar] nu pot scrie coada de rapoarte:', String(err));
  }
}

function reportBody(deps: HangarDeps, r: ReportPayload): Record<string, unknown> {
  return {
    project: HANGAR_KEY,
    kind: r.kind,
    subject: r.subject,
    body: r.body,
    severity: r.severity,
    area: r.area,
    contact: r.contact,
    dedup: r.dedup,
    fields: r.fields,
    log: r.log,
    log_name: r.log_name,
    install: installId(deps),
    version: deps.appVersion,
    channel: updateChannel(deps),
    platform: hangarPlatform(),
    arch: process.arch,
  };
}

/**
 * Trimite un raport. `queueOnFailure` decide ce se întâmplă când nu merge:
 *
 * • true  — pentru ce pleacă automat (crash, contribuții, înregistrare): se pune
 *           în coadă și se reîncearcă la următoarea pornire. Un raport pierdut
 *           pentru că omul era offline e un raport care nu mai vine niciodată.
 * • false — pentru ce a scris utilizatorul chiar acum: apelantul primește
 *           motivul și îi spune pe loc, fără să-i piardă textul.
 */
export async function sendReport(
  deps: HangarDeps, r: ReportPayload, queueOnFailure = false,
): Promise<ReportResult> {
  const payload = reportBody(deps, r);
  const out = await postJson(REPORT_URL, payload, 15000);

  if (out) {
    const status = hubStatus(out.res);
    if (status === 200 && out.json.ok) {
      deps.log(`[Hangar] raport ${r.kind} trimis (#${out.json.id})`);
      return { ok: true, id: Number(out.json.id), created: Boolean(out.json.created) };
    }
    if (status === 429) {
      if (queueOnFailure) enqueue(deps, payload);
      return {
        ok: false, reason: 'rate-limit', queued: queueOnFailure,
        message: 'Ați trimis prea multe mesaje recent. Încercați peste o oră.',
      };
    }
    // 4xx care nu e limitare = ceva din datele noastre e greșit; reîncercarea nu
    // ajută, deci nu punem în coadă indiferent de ce a cerut apelantul.
    deps.log(`[Hangar] raport ${r.kind} refuzat (${status}):`, String(out.json.error ?? ''));
    return {
      ok: false, reason: 'refused', queued: false,
      message: String(out.json.error ?? 'Serverul a refuzat mesajul.'),
    };
  }

  if (queueOnFailure) enqueue(deps, payload);
  return {
    ok: false, reason: 'offline', queued: queueOnFailure,
    message: queueOnFailure
      ? 'Nu există conexiune — mesajul a fost păstrat și se trimite automat mai târziu.'
      : 'Nu există conexiune la internet. Încercați din nou mai târziu.',
  };
}

function enqueue(deps: HangarDeps, payload: Record<string, unknown>): void {
  const q = readQueue(deps);
  // Cheia de dedup e și cheia cozii: două crash-uri identice nu ocupă două locuri.
  const key = payload.dedup;
  const without = key ? q.filter(i => i.payload.dedup !== key) : q;
  without.push({ payload, queuedAt: new Date().toISOString(), tries: 0 });
  writeQueue(deps, without);
  deps.log(`[Hangar] raport pus în coadă (${without.length} în așteptare)`);
}

/**
 * Golește coada. Se cheamă la pornire, amânat, după ce fereastra e afișată.
 * Un eșec lasă totul la loc și mai încearcă data viitoare; după 10 încercări
 * eșuate un raport e abandonat, altfel coada ar căra la nesfârșit ceva ce
 * serverul refuză.
 */
export async function flushReportQueue(deps: HangarDeps): Promise<void> {
  const q = readQueue(deps);
  if (q.length === 0) return;

  const remaining: QueuedReport[] = [];
  for (const item of q) {
    const out = await postJson(REPORT_URL, item.payload, 15000);
    const status = out ? hubStatus(out.res) : 0;
    if (out && status === 200) continue;              // trimis, iese din coadă
    if (out && status >= 400 && status !== 429) continue; // refuzat definitiv, nu insistăm
    item.tries += 1;
    if (item.tries < 10) remaining.push(item);
    if (status === 429) {
      // Am atins plafonul; restul cozii rămâne pentru altă dată.
      remaining.push(...q.slice(q.indexOf(item) + 1));
      break;
    }
  }
  writeQueue(deps, remaining);
  deps.log(`[Hangar] coadă: ${q.length - remaining.length} trimise, ${remaining.length} rămase`);
}

export function pendingReportCount(deps: HangarDeps): number {
  return readQueue(deps).length;
}

// ── Mesajele trimise și răspunsurile autorilor ───────────────────────────────

export interface SentMessage {
  id: number;
  kind: 'bug' | 'suggestion';
  subject: string;
  body: string;
  status: 'new' | 'triaged' | 'open' | 'resolved' | 'rejected';
  reply: string;
  replied_at: string | null;
  created_at: string;
}

/**
 * Anunț general de la autori, pentru toate instalările (cerut hangarului pe 2026-11-07:
 * vine în același răspuns cu `do=replies`, ca `announcements`). `min_seconds` = cât
 * trebuie să stea pe ecran un anunț important înainte să poată fi închis.
 */
export interface Announcement {
  id: number;
  title: string;
  body: string;
  important: boolean;
  min_seconds: number;
  until: string | null;
  created_at: string;
}

interface MessagesFile {
  items: SentMessage[];
  seen: Record<string, string>;
  announcements?: Announcement[];
  /** Anunțurile închise cu „Am citit”. */
  annRead?: Record<string, true>;
  /** Cât a stat fiecare anunț pe ecran, în secunde — numărătoarea continuă după repornire. */
  annShown?: Record<string, number>;
  /** Când a apărut prima oară pe ecran fiecare anunț (ms), pentru expirarea celor cu numărătoare. */
  annFirstShown?: Record<string, number>;
  /** „Am citit” a cărui confirmare n-a ajuns încă în hangar (fără internet); pleacă la următoarea verificare. */
  annReadPending?: Record<string, true>;
  /** Codul de deblocare aprobat de autori în hangar („Deblochează”), încă nefolosit. */
  unlockGrant?: string;
}

function messagesPath(deps: HangarDeps): string {
  return path.join(deps.userDataDir, MESSAGES_FILE);
}

function readMessages(deps: HangarDeps): MessagesFile {
  try {
    const raw = JSON.parse(fs.readFileSync(messagesPath(deps), 'utf-8')) as MessagesFile;
    return {
      items: Array.isArray(raw.items) ? raw.items : [],
      seen: raw.seen ?? {},
      announcements: Array.isArray(raw.announcements) ? raw.announcements : [],
      annRead: raw.annRead ?? {},
      annShown: raw.annShown ?? {},
      annFirstShown: raw.annFirstShown ?? {},
      annReadPending: raw.annReadPending ?? {},
      unlockGrant: typeof raw.unlockGrant === 'string' ? raw.unlockGrant : undefined,
    };
  } catch {
    return { items: [], seen: {} };
  }
}

function writeMessages(deps: HangarDeps, m: MessagesFile): void {
  try {
    fs.writeFileSync(messagesPath(deps), JSON.stringify(m, null, 2), 'utf-8');
  } catch (err) {
    deps.log('[Hangar] nu pot scrie mesajele:', String(err));
  }
}

/**
 * Aduce de la hub tot ce a trimis instalarea asta (probleme și sugestii), cu starea și
 * răspunsul autorilor. Hub-ul e sursa: așa ajung și răspunsurile la mesaje trimise
 * înainte ca aplicația să le țină minte. Copia locală e doar ca lista să se vadă și
 * fără internet. Offline = rămâne ce era.
 */
export async function refreshMessages(deps: HangarDeps): Promise<boolean> {
  // `version`, `platform` și `lang`: hangarul alege după ele ce anunțuri primește instalarea.
  const out = await postJson(`${REPORT_URL}?do=replies`, {
    project: HANGAR_KEY,
    install: installId(deps),
    version: deps.appVersion,
    platform: hangarPlatform(),
    lang: limbaInterfetei(deps),
  }, 10000);
  if (!out || hubStatus(out.res) !== 200 || !out.json.ok || !Array.isArray(out.json.items)) return false;
  const m = readMessages(deps);
  m.items = out.json.items as SentMessage[];
  // Anunțurile, dacă hangarul le trimite. Lipsa listei nu le șterge pe cele știute:
  // un hangar fără anunțuri și unul vechi, care nu le cunoaște, arată la fel.
  if (Array.isArray(out.json.announcements)) {
    m.announcements = (out.json.announcements as Record<string, unknown>[])
      .filter(a => Number.isInteger(a.id) && typeof a.body === 'string')
      .map(a => ({
        id: Number(a.id),
        title: String(a.title ?? ''),
        body: String(a.body),
        important: a.important === true || a.important === 1,
        // Fără plafon: cât cere autorul în hangar, atât (decizia ownerului, 2026-12-27).
        min_seconds: Math.max(0, Number.isFinite(Number(a.min_seconds)) ? Number(a.min_seconds) : 0),
        until: typeof a.until === 'string' ? a.until : null,
        created_at: String(a.created_at ?? ''),
      }));
  }
  // Deblocare aprobată de autori în hangar: codul vine aici, iar aplicația îl
  // verifică singură, fără să-l mai dicteze cineva la telefon.
  if (typeof out.json.unlock === 'string' && out.json.unlock) m.unlockGrant = out.json.unlock;
  writeMessages(deps, m);
  await sendPendingAnnouncementReads(deps);
  return true;
}

/** Codul de deblocare primit din hangar, o singură dată: după citire se șterge. */
export function takeUnlockGrant(deps: HangarDeps): string | null {
  const m = readMessages(deps);
  if (!m.unlockGrant) return null;
  const cod = m.unlockGrant;
  m.unlockGrant = undefined;
  writeMessages(deps, m);
  return cod;
}

/** Deblocarea aprobată a fost folosită: hangarul poate închide singur cererea. */
export async function trackUnlockDone(deps: HangarDeps): Promise<void> {
  await postJson(TRACK_URL, {
    project: HANGAR_KEY,
    install: installId(deps),
    event: 'unlock_done',
    version: deps.appVersion,
  }, 6000);
}

/**
 * Un anunț cu numărătoare dispare la 14 zile după ce a apărut prima oară pe ecran, chiar
 * dacă timpul cerut nu s-a împlinit (decizia ownerului, 2026-12-31): un calculator folosit
 * doar duminica nu trebuie să-l poarte luni de zile.
 */
const ANUNT_CU_NUMARATOARE_EXPIRA_MS = 14 * 24 * 3600 * 1000;

/** Anunțurile de arătat: necitite și încă valabile, cu cât au stat deja pe ecran. */
export function listAnnouncements(deps: HangarDeps): (Announcement & { shown: number })[] {
  const m = readMessages(deps);
  const acum = Date.now();
  return (m.announcements ?? [])
    .filter(a => !m.annRead?.[String(a.id)])
    .filter(a => !a.until || !Number.isFinite(Date.parse(a.until)) || Date.parse(a.until) > acum)
    .filter(a => {
      const prima = m.annFirstShown?.[String(a.id)];
      const cuNumaratoare = a.important && a.min_seconds > 0;
      return !cuNumaratoare || !prima || acum - prima < ANUNT_CU_NUMARATOARE_EXPIRA_MS;
    })
    .map(a => ({ ...a, shown: m.annShown?.[String(a.id)] ?? 0 }));
}

/** Timpul pe ecran al unui anunț, adunat de fereastră cât e chiar vizibil. */
export function addAnnouncementShown(deps: HangarDeps, id: number, seconds: number): void {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  const m = readMessages(deps);
  m.annShown = { ...(m.annShown ?? {}), [String(id)]: (m.annShown?.[String(id)] ?? 0) + Math.min(seconds, 120) };
  if (!m.annFirstShown?.[String(id)]) {
    // Prima oară pe ecran = primele secunde numărate. Cele văzute înainte de versiunea asta
    // n-au dată: încep cele 14 zile de acum.
    m.annFirstShown = { ...(m.annFirstShown ?? {}), [String(id)]: Date.now() };
  }
  writeMessages(deps, m);
}

/** „Am citit” la un anunț: nu mai apare, iar hangarul numără cine l-a citit. */
export async function markAnnouncementRead(deps: HangarDeps, id: number): Promise<void> {
  const m = readMessages(deps);
  m.annRead = { ...(m.annRead ?? {}), [String(id)]: true };
  m.annReadPending = { ...(m.annReadPending ?? {}), [String(id)]: true };
  writeMessages(deps, m);
  await sendPendingAnnouncementReads(deps);
}

/**
 * Trimite confirmările de citire rămase. Una care nu ajunge (fără internet) rămâne
 * notată și pleacă la următoarea verificare reușită: altfel hangarul număra mai
 * puține citiri decât au fost.
 */
async function sendPendingAnnouncementReads(deps: HangarDeps): Promise<void> {
  const ids = Object.keys(readMessages(deps).annReadPending ?? {});
  for (const id of ids) {
    const shown = readMessages(deps).annShown?.[id] ?? 0;
    const out = await postJson(TRACK_URL, {
      project: HANGAR_KEY,
      install: installId(deps),
      event: 'announcement_read',
      version: deps.appVersion,
      announcement: { id: Number(id), shown_seconds: Math.round(shown) },
    }, 6000);
    if (!out || hubStatus(out.res) !== 200) return;
    const m = readMessages(deps);
    delete m.annReadPending?.[id];
    writeMessages(deps, m);
  }
}

/** Răspunsurile încă necitite: un răspuns schimbat de autori contează iar ca nou. */
function isUnread(m: MessagesFile, i: SentMessage): boolean {
  return i.reply !== '' && !!i.replied_at && m.seen[String(i.id)] !== i.replied_at;
}

export function listMessages(deps: HangarDeps): (SentMessage & { unread: boolean })[] {
  const m = readMessages(deps);
  return m.items.map(i => ({ ...i, unread: isUnread(m, i) }));
}

export function unreadReplyCount(deps: HangarDeps): number {
  const m = readMessages(deps);
  return m.items.filter(i => isUnread(m, i)).length;
}

export function markRepliesRead(deps: HangarDeps, ids: number[]): void {
  const m = readMessages(deps);
  for (const i of m.items) {
    if (ids.includes(i.id) && i.replied_at) m.seen[String(i.id)] = i.replied_at;
  }
  writeMessages(deps, m);
}

// ── Ce s-a decis cu propunerile lui ──────────────────────────────────────────

export interface ProposalVerdict {
  hash: string;
  status: 'new' | 'accepted' | 'rejected';
  note: string;
  category?: string;   // doar la accepted
  number?: string;     // doar la accepted
  decided_at?: string;
}

/**
 * Întreabă hub-ul ce s-a hotărât cu propunerile pe care le-am trimis. Cheia e
 * `hash`-ul, pe care îl știm deja — nu ținem id-uri și nu cerem lista instalării,
 * ca nimeni să nu poată enumera ce a trimis altcineva.
 *
 * Un hash necunoscut lipsește din răspuns; o propunere încă neanalizată vine cu
 * `new`. Null înseamnă „n-am putut întreba" — se reîncearcă mai târziu.
 */
export async function fetchProposalVerdicts(
  deps: HangarDeps, hashes: string[],
): Promise<ProposalVerdict[] | null> {
  if (hashes.length === 0) return [];
  const out = await postJson(`${CONTENT_URL}?do=status`, {
    project: HANGAR_KEY,
    install: installId(deps),
    // Trimitem în tranșe rezonabile; restul se află la verificarea următoare.
    hashes: hashes.slice(0, 200),
  }, 10000);
  if (!out || hubStatus(out.res) !== 200 || !out.json.ok) return null;
  const items = Array.isArray(out.json.items) ? out.json.items : [];
  return items as ProposalVerdict[];
}

/** Un imn din colecția proprie a instalării, așa cum îl vede inventarul din hub. */
export interface LocalInventoryItem {
  number: string;
  title: string;
  hash: string;
}

/**
 * Lista COMPLETĂ a colecției proprii („Imnurile mele"). Propunerile spun doar ce
 * s-a adăugat; lista întreagă e singurul drum pe care o ștergere locală ajunge la
 * autori — hub-ul marchează ca dispărut ce lipsește față de data trecută. De aceea
 * nu se trimite niciodată trunchiată: o listă tăiată ar raporta ștergeri care nu
 * s-au întâmplat. Doar număr, titlu și amprentă — cererea nu e autentificată.
 */
export async function sendLocalInventory(
  deps: HangarDeps, category: string, items: LocalInventoryItem[],
): Promise<boolean> {
  const out = await postJson(`${CONTENT_URL}?do=inventory`, {
    project: HANGAR_KEY,
    install: installId(deps),
    kind: 'hymn',
    category,
    items,
  }, 15000);
  if (!out) return false;
  if (hubStatus(out.res) !== 200 || !out.json.ok) {
    deps.log(`[Hangar] inventar refuzat (${hubStatus(out.res)}):`, String(out.json.error ?? ''));
    return false;
  }
  return true;
}

// ── Marcatorii de sincronizare ───────────────────────────────────────────────
//
// Câțiva oameni de încredere marchează acompaniamentul din aplicație, cu o parolă
// comună dată de owner. Parola se schimbă o singură dată pe o cheie legată de
// instalare (30 de zile) și nu se păstrează nicăieri; repo-ul e public, deci nici
// amprenta ei nu stă în aplicație. Contractul: `docs/ops/raspuns-hangar-moderare.md`.

const SYNC_HUB_URL = `${HANGAR_BASE}/hub/sync.php`;

export type SyncLoginResult =
  | { ok: true; expires: number }
  | { ok: false; reason: 'parola' | 'limita' | 'offline' | 'refuz' };

export async function syncLogin(deps: HangarDeps, password: string): Promise<SyncLoginResult> {
  const out = await postJson(`${SYNC_HUB_URL}?do=login`, {
    project: HANGAR_KEY, install: installId(deps), password,
  }, 10000);
  if (!out) return { ok: false, reason: 'offline' };
  const status = hubStatus(out.res);
  const key = typeof out.json.key === 'string' ? out.json.key : '';
  const expires = Number(out.json.expires) || 0;
  if (status === 200 && out.json.ok && key) {
    deps.patchSettings({ syncKey: key, syncKeyExpires: expires });
    return { ok: true, expires };
  }
  deps.log(`[Hangar] marcator: intrare refuzată (${status}):`, String(out.json.error ?? ''));
  if (status === 403) return { ok: false, reason: 'parola' };
  if (status === 429) return { ok: false, reason: 'limita' };
  return { ok: false, reason: 'refuz' };
}

/** Cheia, dacă există și n-a expirat. */
export function syncKeyValid(deps: HangarDeps): { key: string; expires: number } | null {
  const s = deps.getSettings();
  if (!s.syncKey) return null;
  const expires = Number(s.syncKeyExpires) || 0;
  if (expires && expires * 1000 <= Date.now()) return null;
  return { key: s.syncKey, expires };
}

export function syncLogout(deps: HangarDeps): void {
  deps.patchSettings({ syncKey: undefined, syncKeyExpires: undefined });
}

export interface SyncSubmission {
  n: number;
  variant: string;
  form: string | null;
  marks: [number, number, number][];
  raw: number[];
  at: number;
}

/**
 * Rezultatul unei trimiteri. `retry` = să încerce din nou mai târziu (fără
 * internet, limită, eroare de server); `login` = cheia a căzut, se cere parola.
 * Restul refuzurilor sunt definitive: aceeași trimitere ar fi refuzată la fel.
 */
export type SyncSubmitResult =
  | { ok: true; submissions: number; installs: number }
  | { ok: false; retry: boolean; login: boolean; error: string };

export async function syncSubmit(deps: HangarDeps, s: SyncSubmission): Promise<SyncSubmitResult> {
  const cheie = syncKeyValid(deps);
  if (!cheie) return { ok: false, retry: true, login: true, error: 'cheie' };
  const out = await postJson(`${SYNC_HUB_URL}?do=submit`, {
    install: installId(deps),
    n: s.n, variant: s.variant, form: s.form ?? '', marks: s.marks, raw: s.raw, at: s.at,
  }, 15000, { Authorization: `Bearer ${cheie.key}` });
  if (!out) return { ok: false, retry: true, login: false, error: 'offline' };
  const status = hubStatus(out.res);
  if (status === 200 && out.json.ok) {
    return {
      ok: true,
      submissions: Number(out.json.submissions) || 0,
      installs: Number(out.json.installs) || 0,
    };
  }
  const error = `${status} ${String(out.json.error ?? '')}`.trim();
  deps.log(`[Hangar] marcaje pentru ${s.n} refuzate:`, error);
  if (status === 401) {
    syncLogout(deps);
    return { ok: false, retry: true, login: true, error };
  }
  return { ok: false, retry: status === 429 || status >= 500, login: false, error };
}

export interface SyncWorkItem {
  n: number;
  variant: string;
  priority: 'calibrare' | 'nesigur' | string;
  submissions: number;
  installs: number;
  mine: number;
  /**
   * Marcajele calculate, doar ca punct de plecare pentru om (cerut hangarului pe
   * 2026-11-07, `hint` în `do=work`): nu sunt propuse, aprobate sau publicate.
   */
  hint?: [number, number, number][];
}

/** Un `hint` venit din hangar, păstrat doar dacă are forma marcajelor: [slide, sfârșit, reintrare]. */
function marcajeValide(x: unknown): [number, number, number][] | undefined {
  if (!Array.isArray(x) || x.length === 0) return undefined
  const ok = x.every(m => Array.isArray(m) && m.length === 3 && m.every(v => Number.isInteger(v)))
  return ok ? (x as [number, number, number][]).map(m => [m[0], m[1], m[2]]) : undefined
}

/** Lista de imnuri cerute marcatorilor, în ordinea de lucru. null = n-am putut-o aduce. */
export async function syncWork(deps: HangarDeps): Promise<SyncWorkItem[] | null> {
  const cheie = syncKeyValid(deps);
  if (!cheie) return null;
  const out = await postJson(`${SYNC_HUB_URL}?do=work`, null, 10000,
    { Authorization: `Bearer ${cheie.key}` }, 'GET');
  if (!out) return null;
  const status = hubStatus(out.res);
  if (status === 401) { syncLogout(deps); return null; }
  if (status !== 200 || !Array.isArray(out.json.items)) return null;
  return (out.json.items as Record<string, unknown>[]).map(i => ({
    n: Number(i.n),
    variant: String(i.variant ?? ''),
    priority: String(i.priority ?? ''),
    submissions: Number(i.submissions) || 0,
    installs: Number(i.installs) || 0,
    mine: Number(i.mine) || 0,
    hint: marcajeValide(i.hint),
  })).filter(i => Number.isFinite(i.n));
}

/**
 * Operatorul a luat comanda în timpul redării sincronizate. Nu e o greșeală:
 * hangarul numără doar, ca să vadă imnurile preluate mult mai des decât altele.
 * Fără coadă: un semnal pierdut offline nu schimbă nimic.
 */
export async function trackTakeover(deps: HangarDeps, n: number, ms: number): Promise<void> {
  await postJson(TRACK_URL, {
    project: HANGAR_KEY,
    install: installId(deps),
    event: 'takeover',
    version: deps.appVersion,
    sync: { n, variant: '', ms: Math.max(0, Math.round(ms)) },
  }, 6000);
}
