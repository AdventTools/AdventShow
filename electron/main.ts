import { app, BrowserWindow, dialog, ipcMain, net, powerSaveBlocker, protocol, screen, shell } from 'electron'
import { execFile, spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  addSection,
  clearAllData,
  createCategory,
  createHymnWithSections,
  nextHymnNumber,
  hymnOnNumber,
  deleteCategory,
  deleteHymn,
  deleteSection,
  exportJsonBackup,
  getAllHymns,
  getAllHymnsWithSnippets,
  getCategories,
  getHymnByNumber,
  getHymnWithSections,
  importJsonBackup,
  tidyCollectionsAfterRestore,
  listHymnsToReview,
  countHymnsToReview,
  markHymnReviewed,
  initDB,
  reorderSections,
  searchHymns,
  searchHymnsContent,
  updateCategory,
  updateHymn,
  updateHymnCategory,
  updateHymnWithSections,
  updateSection,
  getBibleBooks,
  getBibleChapters,
  getBibleVerses,
  searchBible,
  getBibleVerseRange,
  hasBibleData,
  getBibleTranslations,
  seedBibleFromJson,
  refreshBibleSearch,
} from './db'
import {
  syncSeedFromBundle,
  applyOtaCorrections, applyHymnState, maybeSendContributions, getContributionStatus,
  listHymnStates, listPendingDecisions, refreshProposalDecisions, resolveDecision, ContribDeps,
  maybeSendInventory, takeDecisionNotices,
} from './contrib'
import { checkAdminPassword, hashAdminPassword } from './adminPassword'
import { areGeaman, descrie, EcranSalvat, gaseste } from './displays'
import { aplicaImport, construiesteExport, IMAGINE_MAXIMA } from './settingsTransfer'
import { maybeSendRegistration, pendingUnlock, sendUnlockRequest, verifyUnlockCode, RegistryDeps } from './registry'
import {
  AccompanimentDeps, AccompanimentManifest, accompanimentDir, cachedManifest,
  downloadMissing, downloadOne, findItem, localPath, presentNumbers, refreshManifest,
  removeAll as removeAllAccompaniment, stats as accompanimentStats,
  SyncFile, SyncMark, SyncWarning, cachedSync, refreshSync, syncFor, syncChangedAt, localMarks,
  setLocalMarks, markLocalSent, pendingLocal,
} from './accompaniment'
import {
  HangarDeps, HANGAR_DOWNLOAD_URL, ReportPayload, SystemInfo, compareVersions, flushReportQueue,
  hangarPlatform, listMessages, markRepliesRead, pendingReportCount, refreshMessages, sendReport,
  listAnnouncements, addAnnouncementShown, markAnnouncementRead, takeUnlockGrant, trackUnlockDone, installId,
  startHeartbeat, track, unreadReplyCount, updateChannel,
  syncLogin, syncLogout, syncKeyValid, syncSubmit, syncWork, trackTakeover,
} from './hangar'
import {
  parsePresentationFile, seedTemplatesIfNeeded, listTemplates, loadTemplate,
  saveTemplate, deleteTemplate, reorderTemplates, resetBuiltinTemplate, Presentation,
} from './presentation'
import { parsePresentationToHymn } from './import'
import { findOldCert, removeFromMachine, removeFromUser } from './oldCert'
import { importPresentationDirectory, importPresentationFiles } from './import'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

process.env.APP_ROOT = path.join(__dirname, '..')

export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, 'public')
  : RENDERER_DIST

let win: BrowserWindow | null
let projectionWin: BrowserWindow | null = null

/** Mesajul unei erori prinse, oricare ar fi tipul ei (în catch vine `unknown`). */
function errMsg(err: unknown): string | undefined {
  return err instanceof Error ? err.message : err == null ? undefined : String(err)
}
// true cât rulează auto-update-ul: ferestrele se distrug intenționat, deci
// închiderea ferestrei principale NU trebuie să declanșeze app.quit() concurent
let isInstalling = false

// Promise that resolves when the projection renderer signals it's ready
let projectionReadyResolve: (() => void) | null = null
let projectionReadyPromise: Promise<void> | null = null

function resetProjectionReady() {
  projectionReadyPromise = new Promise<void>((resolve) => {
    projectionReadyResolve = resolve
  })
}

function waitForProjectionReady(timeoutMs = 7000): Promise<void> {
  if (!projectionReadyPromise) resetProjectionReady()
  // dacă renderer-ul proiecției crapă înainte să semnaleze „ready", promisiunea
  // nu s-ar rezolva niciodată și handlerele ar rămâne agățate — limităm așteptarea
  return Promise.race([
    projectionReadyPromise!,
    new Promise<void>(resolve => setTimeout(resolve, timeoutMs)),
  ])
}

// ── App settings ──────────────────────────────────────────────────────────────

interface AppSettings {
  /** Numărul dat de sistem ecranului ales; doar pentru setările dinainte de 1.8.3. */
  projectionDisplayId?: number
  /** Ecranul de proiecție ales, recunoscut după el însuși (`displays.ts`). */
  projectionDisplay?: EcranSalvat
  /** Ecranul pe care stă fereastra operatorului. */
  operatorDisplay?: EcranSalvat
  /** Etichetele puse de biserică ecranelor („Proiector sala”). */
  displayLabels?: { ecran: EcranSalvat; eticheta: string }[]
  bgType?: 'color' | 'image' | 'video'
  bgColor?: string
  bgImagePath?: string
  bgVideoPath?: string
  bgOpacity?: number
  hymnNumberColor?: string
  contentTextColor?: string
  bibleRefScale?: number
  announceFont?: string
  hymnFont?: string
  bibleFont?: string
  // certificatul vechi de semnare a fost scos sau nu a existat (vezi oldCert.ts)
  oldCertDone?: boolean
  // după o încercare care nu l-a scos, următoarea abia de la data asta (ISO)
  oldCertNextTry?: string
  adminPasswordHash?: string
  projectionFontSize?: number
  // Mărime separată per tab — dacă lipsește pentru un tab, se folosește
  // `projectionFontSize` de mai sus (compatibilitate cu instalări vechi)
  projectionFontSizeByTab?: { imnuri?: number; biblia?: number }
  // Fundal separat per tab, PESTE fundalul general (bgType/bgColor/... de mai
  // sus). Dacă un tab n-are override aici, moștenește fundalul general.
  bgByTab?: {
    imnuri?: { bgType?: 'color' | 'image' | 'video'; bgColor?: string; bgImagePath?: string; bgVideoPath?: string; bgOpacity?: number }
    biblia?: { bgType?: 'color' | 'image' | 'video'; bgColor?: string; bgImagePath?: string; bgVideoPath?: string; bgOpacity?: number }
  }
  // Tema interfeței PROPRII a aplicației (nu a proiecției) — 'night' rămâne implicit
  appTheme?: 'dark' | 'light'
  // Limba interfeței proprii a aplicației
  uiLanguage?: 'ro' | 'en'
  // Versiunea pornită ultima dată (fereastra „Ce e nou" după o actualizare)
  lastRunVersion?: string
  // Traducerea Bibliei afișate/proiectate — 'cornilescu' rămâne implicit
  bibleTranslation?: string
  audioOutputDeviceId?: string
  debugLog?: boolean
  downloadFolder?: string  // custom folder for YouTube downloads
  windowBounds?: { x: number; y: number; width: number; height: number }
  windowMaximized?: boolean // true = fereastra era maximizată la ultima închidere
  sidebarWidth?: number // deprecated — use layoutWidths
  previewWidth?: number // deprecated — use layoutWidths
  layoutWidths?: {
    imnuri?: { sidebarWidth: number; previewWidth: number }
    biblia?: { sidebarWidth: number; previewWidth: number }
    video?: { sidebarWidth: number; previewWidth: number }
  }
  // ── Contribuții + corecturi OTA ──
  contribName?: string
  contribInstallId?: string
  contribLastCheckAt?: string
  contribSentHashes?: Record<string, string>
  correctionsLastSeq?: number
  correctionsLastCheckAt?: string
  // ── Registrul instalărilor + recuperare parolă ──
  churchName?: string
  churchCity?: string
  registrySentKey?: string      // nefolosit din v1.4.0 (profilul se suprascrie pe server)
  unlockCodeHash?: string
  unlockRequestCode?: string
  unlockCodeExpiry?: string
  // ── Canal de actualizare ──
  updateChannel?: 'stable' | 'beta'
  // adevărat doar între ieșirea din beta și prima actualizare reușită
  pendingDowngrade?: boolean
  uiZoom?: number             // marime text interfata fereastra principala (setZoomFactor), default 1
  // ── Acompaniament instrumental ──
  accompanimentFolder?: string   // unde se salvează MP3-urile; implicit userData/acompaniament
  accompanimentVolume?: number   // 0..1, reținut între sesiuni
  // Avansul proiecției la play sincronizat. 3000 e DOAR implicitul: ce alege
  // administratorul se păstrează aici și nu se resetează niciodată singur.
  syncTitleDelayMs?: number      // cât mai stă titlul după ce pornește introducerea
  syncLeadMs?: number            // cu cât înainte de sfârșitul secțiunii apare următoarea
  showKeyBar?: boolean           // bara cu taste de jos din fereastra principală; implicit vizibilă
}

/**
 * Etichetele dialogurilor native (selectoare de fișiere) — SINGURUL loc din
 * procesul main unde apare text pentru utilizator, deci nu justifică un
 * sistem separat de traducere: doar alege engleză/română după setarea din
 * interfață. Restul aplicației (renderer) are propriul `t()` din src/i18n.ts.
 */
function dlgLabel(ro: string, en: string): string {
  return readSettings().uiLanguage === 'en' ? en : ro
}

// ── Debug Logger ──────────────────────────────────────────────────────────────

function getLogPath() {
  return path.join(app.getPath('userData'), 'adventshow-debug.log')
}

function debugLog(...args: unknown[]) {
  if (!readSettings().debugLog) return
  writeLogLine(args)
}

/**
 * Rânduri scrise ÎNTOTDEAUNA, și cu jurnalul de depanare oprit: pornirea și pașii
 * actualizării. Puține, dar fără ele un „nu a repornit după update" vine fără nicio
 * urmă — jurnalul complet e oprit la aproape toate bisericile.
 */
function updateLog(...args: unknown[]) {
  writeLogLine(args)
}

function writeLogLine(args: unknown[]) {
  const timestamp = new Date().toISOString()
  const message = args.map(a => typeof a === 'string' ? a : JSON.stringify(a, null, 2)).join(' ')
  const line = `[${timestamp}] ${message}\n`
  try {
    const logPath = getLogPath()
    const logDir = path.dirname(logPath)
    if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true })
    fs.appendFileSync(logPath, line, 'utf-8')
  } catch (err) {
    console.error('[debugLog] Failed to write log:', err)
  }
  console.log('[DEBUG]', ...args)
}

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'settings.json')
}

function readSettings(): AppSettings {
  try { return JSON.parse(fs.readFileSync(getSettingsPath(), 'utf-8')) as AppSettings }
  catch { return {} }
}

// Scriere prin fișier temporar + redenumire: o pană de curent în timpul scrierii
// lăsa settings.json gol, iar cu el dispăreau parola, ecranul ales și fundalurile.
function writeSettings(settings: AppSettings) {
  const tinta = getSettingsPath()
  const text = JSON.stringify(settings, null, 2)
  const tmp = `${tinta}.tmp`
  try {
    fs.writeFileSync(tmp, text, 'utf-8')
    fs.renameSync(tmp, tinta)
  } catch {
    // redenumirea poate fi refuzată pe Windows (antivirus, fișier ținut deschis)
    fs.writeFileSync(tinta, text, 'utf-8')
  }
}

// dependențele pentru tot ce vorbește cu hangar — main.ts rămâne singurul
// proprietar al settings.json (citire-modificare-scriere aici, nu în module)
/** Placa video și modelul nu se schimbă cât rulează aplicația; ecranele da. */
let gpuInfo: Promise<{ gpu?: string; model?: string }> | null = null

function readGpuInfo(): Promise<{ gpu?: string; model?: string }> {
  gpuInfo ??= app.getGPUInfo('basic').then((raw) => {
    const info = raw as {
      gpuDevice?: { active?: boolean; vendorId?: number; deviceId?: number; driverVersion?: string }[]
      machineModelName?: string
      machineModelVersion?: string
    }
    const dev = info.gpuDevice?.find(d => d.active) ?? info.gpuDevice?.[0]
    const hex = (n?: number) => (n ?? 0).toString(16).padStart(4, '0')
    return {
      gpu: dev ? `${hex(dev.vendorId)}:${hex(dev.deviceId)}${dev.driverVersion ? ` ${dev.driverVersion}` : ''}` : undefined,
      model: info.machineModelName
        ? `${info.machineModelName} ${info.machineModelVersion ?? ''}`.trim()
        : undefined,
    }
  }).catch(() => ({}))
  return gpuInfo
}

/** Numele sistemului așa cum îl știe omul: Windows 10/11 se deosebesc doar prin build. */
function osName(): string {
  if (process.platform === 'win32') {
    const build = Number(os.release().split('.')[2] ?? 0)
    return build >= 22000 ? 'Windows 11' : 'Windows 10'
  }
  if (process.platform === 'darwin') return 'macOS'
  try {
    const rel = fs.readFileSync('/etc/os-release', 'utf8').match(/^PRETTY_NAME="?([^"\n]+)/m)
    if (rel) return rel[1]
  } catch { /* distribuție fără /etc/os-release */ }
  return 'Linux'
}

async function systemInfo(): Promise<SystemInfo> {
  const cpus = os.cpus()
  const { gpu, model } = await readGpuInfo()
  return {
    os: osName(),
    os_version: process.platform === 'linux' ? os.release() : process.getSystemVersion(),
    cpu: (cpus[0]?.model ?? '').replace(/\s+/g, ' ').trim(),
    cores: cpus.length,
    ram_gb: Math.round(os.totalmem() / 1024 ** 3),
    translated: app.runningUnderARM64Translation,
    displays: screen.getAllDisplays().map(d =>
      `${d.size.width}x${d.size.height}@${d.scaleFactor}${d.internal ? ' intern' : ''}`),
    ...(gpu ? { gpu } : {}),
    ...(model ? { model } : {}),
  }
}

function hangarDeps(): HangarDeps {
  return {
    appVersion: app.getVersion(),
    system: systemInfo,
    userDataDir: app.getPath('userData'),
    getSettings: () => readSettings(),
    patchSettings: (patch) => writeSettings({ ...readSettings(), ...patch }),
    log: debugLog,
  }
}

function contribDeps(seedDbPath: string): ContribDeps {
  return { ...hangarDeps(), seedDbPath }
}

function registryDeps(): RegistryDeps {
  return hangarDeps()
}

// ── Crash-uri necaptate ───────────────────────────────────────────────────────
// Le raportăm în hangar, grupate după semnătură (`dedup`), ca o buclă de crash să
// rămână un rând cu contor în loc de o mie de rapoarte.
//
// Aplicația NU se închide: pe un ecran de proiecție, în mijlocul serviciului, o
// eroare într-un colț e mai puțin gravă decât dispariția imnului de pe perete.
// Erorile ajung oricum în log și în hangar, deci nu se pierd.
/**
 * Rutina de conținut (corecturi, propuneri, verdicte, coada de rapoarte). Se
 * construiește o dată, la pornire, când știm calea bazei livrate cu aplicația, și
 * se reia la fiecare heartbeat.
 */
let contentRoutine: (() => Promise<void>) | null = null
// Rutina a trecut măcar o dată: abia atunci vestea despre o decizie („imnul tău a
// fost acceptat") știe și dacă imnul s-a mutat deja în colecția oficială.
let contentRoutineDone = false
/** Trimite în hangar marcajele salvate și încă neplecate. Se reia la fiecare heartbeat. */
let syncFlush: (() => Promise<unknown>) | null = null

/**
 * Îi spunem interfeței câte lucruri îl așteaptă, ca să apară butonul din antet.
 *
 * Se trimite ȘI când numărul a ajuns la zero. Cât timp trimiteam doar `n > 0`,
 * scăderea la zero nu ajungea niciodată în interfață: rutina de conținut putea
 * consuma singură ultima intrare — de pildă când varianta oficială ținută deoparte
 * chiar ajunge la om — iar butonul rămânea aprins până la următoarea pornire. Omul
 * îl apăsa și găsea fereastra goală.
 */
function notifyDecisions(deps: ContribDeps) {
  const n = listPendingDecisions(deps).length + listHymnStates(deps).length + unreadReplyCount(deps)
  if (isWinAlive(win)) win.webContents.send('contrib:decisions', n)
}

/**
 * Scoate certificatul vechi de semnare (vezi `oldCert.ts`). Rulează la pornire, cât
 * timp nu s-a terminat; niciodată peste o proiecție. Rezultatul pleacă în hangar ca
 * raport automat cu cheie fixă, deci acolo se strâng apariții, nu rânduri noi.
 */
async function cleanupOldCert() {
  if (readSettings().oldCertDone) return
  const urmatoarea = readSettings().oldCertNextTry
  if (urmatoarea && Date.parse(urmatoarea) > Date.now()) return
  if (projectionWin && !projectionWin.isDestroyed()) return
  // Ce n-a mers acum se reîncearcă peste o lună, nu la fiecare pornire: omul nu
  // trebuie întrebat zilnic, iar hangarul nu trebuie să strângă același raport.
  const amana = () => writeSettings({
    ...readSettings(),
    oldCertNextTry: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
  })
  const raporteaza = (rezultat: 'scos' | 'refuzat' | 'esuat', detaliu: string) => {
    sendReport(hangarDeps(), {
      kind: 'crash',
      subject: `Certificat vechi AdventShow: ${rezultat}`,
      body: detaliu,
      severity: 'low',
      dedup: `certificat-vechi-${rezultat}`,
      fields: { tip: 'certificat-vechi', platforma: hangarPlatform() },
    }, true).catch(() => { /* raportarea nu blochează nimic */ })
  }
  try {
    let gasit = await findOldCert()
    if (gasit.length === 0) {
      writeSettings({ ...readSettings(), oldCertDone: true })
      return
    }
    debugLog('[certificat-vechi] găsit în:', gasit.join(', '))
    // Pus de un installer cu drepturi de administrator, certificatul stă la nivelul
    // calculatorului, dar Windows îl arată și în lista utilizatorului; de acolo
    // ștergerea e refuzată („Access is denied"). Refuzul nu oprește curățenia — se
    // trece la drumul cu acordul administratorului de mai jos (13 rapoarte „eșuat”).
    await removeFromUser(gasit.filter(s => s === 'CurrentUser\\TrustedPublisher'))
      .catch(err => debugLog('[certificat-vechi] fără drepturi de administrator:', String(err)))
    gasit = await findOldCert()
    if (gasit.length > 0) {
      const opts = {
        type: 'warning' as const,
        title: 'Curățenie de siguranță',
        message: 'Un certificat vechi AdventShow a rămas pe acest calculator',
        detail: 'Versiunile AdventShow din primăvară au pus în Windows un certificat care nu mai e folosit și care, între timp, nu mai e sigur. '
          + 'Îl scoatem acum; aplicația merge la fel și după. Windows vă va cere confirmarea.',
        buttons: ['Scoate-l acum', 'Mai târziu'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      }
      const { response } = win && !win.isDestroyed()
        ? await dialog.showMessageBox(win, opts)
        : await dialog.showMessageBox(opts)
      if (response !== 0) {
        amana()
        raporteaza('refuzat', `Rămas în: ${gasit.join(', ')}`)
        return
      }
      await removeFromUser(gasit).catch(err => debugLog('[certificat-vechi] utilizator:', String(err)))
      await removeFromMachine(gasit).catch(err => debugLog('[certificat-vechi] calculator:', String(err)))
      gasit = await findOldCert()
    }
    if (gasit.length === 0) {
      writeSettings({ ...readSettings(), oldCertDone: true })
      raporteaza('scos', 'Certificatul vechi a fost scos de pe calculator.')
    } else {
      amana()
      raporteaza('refuzat', `Rămas în: ${gasit.join(', ')}`)
    }
  } catch (err) {
    debugLog('[certificat-vechi] eroare:', String(err))
    amana()
    raporteaza('esuat', String(err).slice(0, 500))
  }
}

let crashHandlersWired = false

function wireCrashReporting() {
  if (crashHandlersWired) return
  crashHandlersWired = true

  const report = (kind: string, err: unknown) => {
    const e = err instanceof Error ? err : new Error(String(err))
    const stack = String(e.stack || e.message || err)
    debugLog(`[crash] ${kind}:`, stack)
    try {
      const tail = readLogTail(200)
      sendReport(hangarDeps(), {
        kind: 'crash',
        subject: `${kind}: ${String(e.message || err).slice(0, 160)}`,
        body: stack.slice(0, 8000),
        severity: 'high',
        // Semnătura NU include mesajul complet (poate conține căi cu nume de
        // utilizator sau numere care diferă la fiecare apariție) — doar tipul și
        // primele cadre din stivă, adică locul.
        dedup: crypto.createHash('sha256')
          .update(`${e.name}|${stack.split('\n').slice(0, 4).join('|')}`)
          .digest('hex').slice(0, 24),
        fields: { tip: kind, platforma: hangarPlatform() },
        ...(tail ? { log: tail, log_name: 'adventshow-debug.log' } : {}),
      }, true).catch(() => { /* niciodată nu blocăm pe raportare */ })
    } catch { /* raportarea unui crash nu are voie să producă un crash */ }
  }

  process.on('uncaughtException', err => report('uncaughtException', err))
  process.on('unhandledRejection', err => report('unhandledRejection', err))
}

/** Ultimele N linii din logul de depanare, pentru atașat la un raport. */
function readLogTail(lines: number): string {
  try {
    const p = getLogPath()
    if (!fs.existsSync(p)) return ''
    // Doar ultimele 24 de ore: cu jurnalul complet oprit din Setări, fișierul are
    // întâmplări de acum luni de zile, care nu au legătură cu problema de azi.
    const all = fs.readFileSync(p, 'utf-8').split('\n')
    const prag = Date.now() - 24 * 60 * 60 * 1000
    const start = all.findIndex(l => {
      const m = l.match(/^\[(\d{4}-\d\d-\d\dT[\d:.]+Z)\]/)
      return m !== null && Date.parse(m[1]) >= prag
    })
    if (start === -1) return ''
    return all.slice(Math.max(start, all.length - lines)).join('\n').slice(-200000)
  } catch {
    return ''
  }
}

// ── Auto-update (electron-updater) ────────────────────────────────────────────
// Native, battle-tested updater. Reads latest.yml / latest-mac.yml from hangar
// (configured via `publish` in electron-builder.json5), downloads the signed
// artifact, verifies it, and installs:
//   • Windows: runs the one-click NSIS installer silently — it closes the running
//     app, installs, and relaunches automatically (no cmd window, no manual steps).
//   • macOS: Squirrel.Mac swaps the .app in place from the signed+notarized zip
//     and relaunches.
// No custom scripts, no half-finished sequences for the user to clean up.
import electronUpdater from 'electron-updater'
const { autoUpdater } = electronUpdater

let updaterWired = false

/**
 * Update obligatoriu: starea curentă, aflată din răspunsul hub-ului la ping.
 * `mandatory` = versiunea publicată e marcată „forced"; `minSupported` = orice
 * versiune sub ea nu mai e acceptată. Amândouă sunt decizii luate în hangar, nu
 * în cod, ca să nu fie nevoie de un release ca să forțezi un release.
 */
let forcedUpdate: { required: boolean; version: string | null; reason: string } =
  { required: false, version: null, reason: '' }

/** Canalul cerut de utilizator, tradus în numele feed-ului din hangar. */
function applyUpdateChannel() {
  const channel = updateChannel(hangarDeps())
  // Mac-urile Intel au feed-ul lor (`latest-x64-mac.yml`): pachetul de Intel nu se
  // construiește la fiecare versiune, iar hangar le dă cea mai nouă care îl are.
  const intel = process.platform === 'darwin' && process.arch === 'x64' ? '-x64' : ''
  autoUpdater.channel = (channel === 'beta' ? 'beta' : 'latest') + intel
  // Coborârea de versiune se permite DOAR imediat după ce omul a ieșit din beta:
  // altfel rămâne blocat pe o versiune de test mai nouă decât cea stabilă. În rest
  // e periculoasă — dacă feed-ul stabil e (temporar) în urma versiunii instalate,
  // aplicația s-ar oferi să se „actualizeze" înapoi.
  autoUpdater.allowDowngrade = channel === 'stable' && readSettings().pendingDowngrade === true
  debugLog(`[Update] canal: ${channel} (feed ${autoUpdater.channel}, downgrade ${autoUpdater.allowDowngrade})`)
}

/**
 * Merită oferită versiunea din feed?
 *
 * Numai dacă e strict mai nouă. „Diferită de cea instalată" nu e destul: cât timp o
 * versiune stă în staging, feed-ul rămâne în urma celor care au instalat-o deja
 * manual, iar aplicația le-ar anunța vesel „versiune nouă: cea veche".
 */
function isWorthOffering(latest: string | null | undefined): boolean {
  if (!latest) return false
  const diff = compareVersions(latest, app.getVersion())
  if (diff > 0) return true
  return diff < 0 && readSettings().pendingDowngrade === true
}

function wireAutoUpdater() {
  if (updaterWired) return
  updaterWired = true

  applyUpdateChannel()
  // We drive download/install from the UI, so don't auto-download on check.
  autoUpdater.autoDownload = false
  // If an update was downloaded but the user didn't click install, apply on quit.
  autoUpdater.autoInstallOnAppQuit = true
  // Always download the FULL installer. Differential download assembles the
  // installer from the old one + blockmap diffs — one corrupt block and NSIS
  // dies mid-install (v1.2.7→v1.3.0 a lăsat aplicația dezinstalată, fără iconiță,
  // fără relansare). 113MB întregi sunt mai robuști decât un patch fragil.
  autoUpdater.disableDifferentialDownload = true
  autoUpdater.logger = {
    info: (m: unknown) => debugLog('[autoUpdater]', String(m)),
    warn: (m: unknown) => debugLog('[autoUpdater][warn]', String(m)),
    error: (m: unknown) => debugLog('[autoUpdater][error]', String(m)),
    debug: (m: unknown) => debugLog('[autoUpdater][debug]', String(m)),
  }

  autoUpdater.on('download-progress', (p) => {
    if (isWinAlive(win)) win.webContents.send('update:download-progress', {
      percent: Math.round(p.percent),
      bytesPerSecond: p.bytesPerSecond,
      transferred: p.transferred,
      total: p.total,
    })
  })
  autoUpdater.on('update-downloaded', (info) => {
    updateLog('[Update] descărcată', info.version)
    // Coborârea permisă la ieșirea din beta s-a consumat.
    if (readSettings().pendingDowngrade) {
      const s = readSettings()
      delete s.pendingDowngrade
      writeSettings(s)
    }
    if (isWinAlive(win)) win.webContents.send('update:downloaded', { version: info.version })
    if (forcedUpdate.required) installWhenNotProjecting()
  })
  autoUpdater.on('error', (err) => {
    updateLog('[Update] eroare', err == null ? 'unknown' : (err.stack || err.message || String(err)))
    if (isWinAlive(win)) win.webContents.send('update:error',
      err == null ? 'Eroare necunoscută la actualizare' : (err.message || String(err)))
  })
}

// In dev (not packaged) there is no app-update.yml, so updates are unavailable.
function updatesSupported(): boolean {
  return app.isPackaged
}

/**
 * Instalează un update OBLIGATORIU, dar niciodată peste o proiecție în curs.
 *
 * Un update forțat înseamnă „aplicația se închide singură și repornește". Sâmbătă
 * la ora 10, cu imnul pe ecran în fața bisericii, asta e mai rău decât orice bug
 * pe care l-ar repara. Așa că așteptăm să se închidă fereastra de proiecție;
 * dacă nu se închide niciodată, update-ul se aplică oricum la ieșirea din
 * aplicație (autoInstallOnAppQuit e pornit).
 */
let waitingForProjectionToClose = false
/** „Instalează" apăsat cât proiecția era pe ecran: instalarea pornește după oprire. */
let installAfterProjection = false

function installWhenNotProjecting() {
  if (isWinAlive(projectionWin)) {
    if (waitingForProjectionToClose) return
    waitingForProjectionToClose = true
    debugLog('[Update] obligatoriu, dar proiecția e activă — aștept închiderea ei')
    if (isWinAlive(win)) win.webContents.send('update:forced-waiting', { version: forcedUpdate.version })
    projectionWin!.once('closed', () => {
      waitingForProjectionToClose = false
      // Lăsăm interfața să respire o clipă înainte să dispară tot.
      setTimeout(() => { if (forcedUpdate.required) installWhenNotProjecting() }, 3000)
    })
    return
  }
  updateLog('[Update] aplic update-ul obligatoriu', forcedUpdate.version)
  performQuitAndInstall()
}

/**
 * Închide tot și pornește installerul.
 *
 * Închidere FORȚATĂ și completă înainte de quitAndInstall: dacă vreo fereastră
 * (ex. proiecția) sau vreun listener amână quit-ul, installerul NSIS pornește
 * peste un proces încă viu și moare la jumătate (v1.2.7→v1.3.0: aplicație
 * dezinstalată, iconiță ștearsă, fără relansare). Rețeta canonică:
 */
function performQuitAndInstall() {
  if (!updatesSupported()) return
  try {
    updateLog('[Update] închid ferestrele și pornesc installerul', app.getVersion())
    isInstalling = true // ca win.on('closed') să nu cheme app.quit() în paralel
    app.removeAllListeners('window-all-closed')
    for (const w of BrowserWindow.getAllWindows()) {
      try {
        w.removeAllListeners('close')
        w.destroy()
      } catch { /* fereastra poate fi deja distrusă */ }
    }
    setImmediate(() => {
      // isSilent=false: installerul one-click arată o singură fereastră cu bara de
      // progres, fără întrebări. Silențios nu se vedea nimic minute întregi pe un
      // calculator lent, omul pornea aplicația de mână peste instalarea în curs și
      // primea o pagină albă. isForceRunAfter=true: pornește singură la final.
      autoUpdater.quitAndInstall(false, true)
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    updateLog('[Update] instalarea a eșuat:', msg)
    if (isWinAlive(win)) win.webContents.send('update:error', msg || 'Instalarea a eșuat')
  }
}

/**
 * Verifică la hub dacă versiunea curentă mai e acceptată. Tot aici pleacă și
 * ping-ul de telemetrie — o singură cerere face ambele treburi.
 */
/** Baza livrată cu aplicația: în installer stă în resources, în dev în public/. */
function seedDbPathOrNull(): string | null {
  const cai = [
    path.join(process.resourcesPath ?? '', 'hymns.db'),
    path.join(process.env.APP_ROOT!, 'public', 'hymns.db'),
  ]
  return cai.find(p => fs.existsSync(p)) ?? null
}

async function checkForcedUpdate(event: 'launch' | 'heartbeat' = 'launch') {
  const reply = await track(hangarDeps(), event)
  if (!reply) return
  const current = app.getVersion()
  const tooOld = !!reply.minSupported && compareVersions(current, reply.minSupported) < 0
  const newerExists = !!reply.latest && compareVersions(current, reply.latest) < 0
  const required = (reply.mandatory || tooOld) && newerExists

  forcedUpdate = {
    required,
    version: reply.latest,
    reason: tooOld
      ? `Versiunea minimă acceptată este ${reply.minSupported}.`
      : 'Actualizarea a fost marcată ca obligatorie.',
  }
  if (!required) return

  debugLog(`[Update] OBLIGATORIU: ${current} -> ${reply.latest} (${forcedUpdate.reason})`)
  if (isWinAlive(win)) {
    win.webContents.send('update:forced', {
      version: reply.latest, reason: forcedUpdate.reason, notes: reply.notes,
    })
  }
  if (!updatesSupported()) return
  try {
    wireAutoUpdater()
    await autoUpdater.checkForUpdates()
    await autoUpdater.downloadUpdate()
  } catch (err) {
    debugLog('[Update] descărcarea obligatorie a eșuat:',
      err instanceof Error ? err.message : String(err))
  }
}

// ── Video conversion (FFmpeg) ─────────────────────────────────────────────────

function getFFmpegPath(): string {
  const binaryName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'

  // 1) Try ffmpeg-static module. NOT trusted blindly: in packaged Electron its index.js
  //    asserts the binary exists at app.asar/.../ffmpeg, but our binary lives in
  //    app.asar.unpacked/.../ffmpeg (per electron-builder.json5 asarUnpack). The assertion
  //    throws and require returns nothing, falling into our catch.
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const p = require('ffmpeg-static') as string
    if (p && fs.existsSync(p)) return p
    // require returned but path doesn't exist on disk — try asar.unpacked rewrite
    if (p) {
      const unpacked = p.replace(/app\.asar(?!\.)/g, 'app.asar.unpacked')
      if (fs.existsSync(unpacked)) return unpacked
    }
  } catch { /* fall through */ }

  // 2) Packaged app: compute the canonical unpacked path from process.resourcesPath.
  //    This works even when ffmpeg-static's existence check threw at module-load time.
  if (app.isPackaged) {
    const guess = path.join(
      process.resourcesPath,
      'app.asar.unpacked', 'node_modules', 'ffmpeg-static', binaryName,
    )
    if (fs.existsSync(guess)) return guess
  }

  // 3) Last resort — system ffmpeg from PATH. Usually missing on Windows.
  return binaryName
}

// ── Universal local-video playback ──────────────────────────────────────────
//
// Chromium (so the projection <video>) can only decode a limited set of
// codec+container combos. Deciding "needs conversion" purely by file extension
// is wrong in both directions:
//   • an .mp4 with AC-3/DTS audio plays with NO SOUND
//   • a .mov/.mp4 with HEVC (e.g. iPhone recordings) plays with NO PICTURE
//   • an .mkv/.avi that is really H.264+AAC gets a slow, pointless full re-encode
// So instead we probe the real streams with ffmpeg and only re-encode the
// stream(s) Chromium can't handle, copying everything else (instant remux).

// Codecs Chromium plays. (HEVC/H.265 is intentionally excluded — support is
// platform-dependent and unreliable, so we always transcode it to H.264.)
const PLAYABLE_VIDEO_CODECS = new Set(['h264', 'vp8', 'vp9', 'av1', 'theora'])
const PLAYABLE_AUDIO_CODECS = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac'])
// In an .mp4/.mov container Chromium only reliably plays AAC or MP3 audio.
const MP4_AUDIO_CODECS = new Set(['aac', 'mp3'])
// Containers a browser can open directly (when the inner codecs are also fine).
const PLAYABLE_CONTAINERS = new Set(['.mp4', '.m4v', '.mov', '.webm', '.ogg', '.ogv'])

interface MediaInfo {
  vcodec: string | null
  acodec: string | null
  hasAudio: boolean
  probed: boolean
}

// Probe a media file's codecs by parsing `ffmpeg -i` stderr (ffmpeg-static does
// not ship ffprobe). Best-effort: returns { probed:false } if ffmpeg is missing
// or the output can't be parsed, so callers fall back to extension heuristics.
function probeMedia(filePath: string): Promise<MediaInfo> {
  return new Promise((resolve) => {
    const ffmpeg = getFFmpegPath()
    execFile(ffmpeg, ['-hide_banner', '-i', filePath], { timeout: 30000 }, (_err, _stdout, stderr) => {
      const text = stderr || ''
      const vMatch = text.match(/Stream #\d+:\d+(?:\[[^\]]*\])?(?:\([^)]*\))?: Video:\s*([a-zA-Z0-9_]+)/)
      const aMatch = text.match(/Stream #\d+:\d+(?:\[[^\]]*\])?(?:\([^)]*\))?: Audio:\s*([a-zA-Z0-9_]+)/)
      if (!vMatch && !aMatch) {
        resolve({ vcodec: null, acodec: null, hasAudio: false, probed: false })
        return
      }
      resolve({
        vcodec: vMatch ? vMatch[1].toLowerCase() : null,
        acodec: aMatch ? aMatch[1].toLowerCase() : null,
        hasAudio: !!aMatch,
        probed: true,
      })
    })
  })
}

// Stable cache path so re-playing the same file doesn't re-convert every time.
function preparedCachePath(filePath: string): string {
  let key = filePath
  try {
    const st = fs.statSync(filePath)
    key = `${filePath}|${st.size}|${Math.round(st.mtimeMs)}`
  } catch { /* use path only */ }
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0
  return path.join(app.getPath('temp'), `adventshow-prep-${(hash >>> 0).toString(36)}.mp4`)
}

function runFFmpeg(args: string[]): Promise<void> {
  const ffmpeg = getFFmpegPath()
  // Show the "preparing" overlay only while ffmpeg actually runs (a quick remux or
  // a full transcode) — never during the codec probe, so compatible files that need
  // no work play instantly without a flashing spinner.
  if (isWinAlive(win)) win.webContents.send('video:converting', true)
  return new Promise((resolve, reject) => {
    const proc = trackChild(execFile(ffmpeg, args, { timeout: 600000, maxBuffer: 1024 * 1024 * 64 }, (err) => {
      if (isWinAlive(win)) win.webContents.send('video:converting', false)
      if (err) {
        console.error('[FFmpeg] failed:', err)
        reject(new Error('Conversia video a eșuat'))
      } else {
        resolve()
      }
    }))
    proc.stderr?.on('data', (d: Buffer) => {
      const line = d.toString()
      if (line.includes('time=') && isWinAlive(win)) {
        win.webContents.send('video:convert-progress', line.trim())
      }
    })
  })
}

// Decide whether a file can be played as-is, fast-remuxed, or must be
// transcoded — and return a Chromium-friendly path to feed the <video> element.
async function prepareVideoForPlayback(filePath: string): Promise<{ servePath: string; converted: boolean }> {
  const ext = path.extname(filePath).toLowerCase()
  const info = await probeMedia(filePath)

  // Fallback when probing isn't possible: trust the container extension.
  if (!info.probed) {
    if (PLAYABLE_CONTAINERS.has(ext)) return { servePath: filePath, converted: false }
    const out = preparedCachePath(filePath)
    if (!fileIsUsable(out)) {
      await runFFmpeg(['-i', filePath, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-y', out])
    }
    return { servePath: out, converted: true }
  }

  const videoOk = !info.vcodec || PLAYABLE_VIDEO_CODECS.has(info.vcodec)
  const isMp4Like = ext === '.mp4' || ext === '.m4v' || ext === '.mov'
  // Inside a browser-friendly container with playable codecs → play directly.
  if (PLAYABLE_CONTAINERS.has(ext) && videoOk) {
    const audioFineHere = !info.hasAudio
      || (isMp4Like ? MP4_AUDIO_CODECS.has(info.acodec!) : PLAYABLE_AUDIO_CODECS.has(info.acodec!))
    if (audioFineHere) return { servePath: filePath, converted: false }
  }

  // Otherwise produce an .mp4, copying any stream that's already compatible.
  const out = preparedCachePath(filePath)
  if (fileIsUsable(out)) return { servePath: out, converted: true }

  const args = ['-i', filePath]
  // video: keep H.264 as-is, otherwise transcode (covers HEVC, MPEG-4, WMV, VC-1…)
  args.push('-map', '0:v:0?', '-c:v', info.vcodec === 'h264' ? 'copy' : 'libx264')
  if (info.vcodec !== 'h264') args.push('-preset', 'veryfast', '-crf', '23')
  // audio: keep AAC/MP3 as-is, otherwise transcode to AAC (covers AC-3, DTS, Opus, FLAC…)
  if (info.hasAudio) {
    const audioCopy = info.acodec ? MP4_AUDIO_CODECS.has(info.acodec) : false
    args.push('-map', '0:a:0?', '-c:a', audioCopy ? 'copy' : 'aac')
    if (!audioCopy) args.push('-b:a', '192k')
  }
  args.push('-movflags', '+faststart', '-y', out)
  await runFFmpeg(args)
  return { servePath: out, converted: true }
}

function fileIsUsable(p: string): boolean {
  try { return fs.statSync(p).size > 10000 } catch { return false }
}

// ── yt-dlp (YouTube streaming) ────────────────────────────────────────────────

function getYtDlpDir(): string {
  return path.join(app.getPath('userData'), 'yt-dlp')
}

function getYtDlpBinaryName(): string {
  return process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'
}

function getYtDlpPath(): string {
  return path.join(getYtDlpDir(), getYtDlpBinaryName())
}

function getYtDlpDownloadUrl(): string {
  const base = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download'
  switch (process.platform) {
    case 'win32': return `${base}/yt-dlp.exe`
    case 'darwin': return `${base}/yt-dlp_macos`
    default: return `${base}/yt-dlp_linux`
  }
}

function isYtDlpInstalled(): boolean {
  return fs.existsSync(getYtDlpPath())
}

async function downloadYtDlp(): Promise<{ success: boolean; error?: string }> {
  try {
    const dir = getYtDlpDir()
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

    const url = getYtDlpDownloadUrl()
    console.log('[yt-dlp] Downloading from:', url)
    const response = await net.fetch(url, { headers: { 'User-Agent': 'AdventShow' } })
    if (!response.ok) return { success: false, error: `HTTP ${response.status}` }

    const buffer = Buffer.from(await response.arrayBuffer())
    const dest = getYtDlpPath()
    fs.writeFileSync(dest, buffer)

    // Make executable on Unix
    if (process.platform !== 'win32') {
      fs.chmodSync(dest, 0o755)
    }
    console.log('[yt-dlp] Downloaded to:', dest)
    return { success: true }
  } catch (err) {
    console.error('[yt-dlp] Download failed:', err)
    return { success: false, error: errMsg(err) ?? 'Descărcarea a eșuat' }
  }
}

// Binarul yt-dlp_macos e împachetat PyInstaller și se dezarhivează la FIECARE
// rulare (~15-20s pe macOS) → un timeout de 10s expira mereu și versiunea apărea
// „Necunoscut". Timeout generos + cache: prima citire reușită se reține pe sesiune.
let cachedYtDlpVersion: string | null = null
function getYtDlpVersion(): Promise<string> {
  return new Promise((resolve) => {
    if (!isYtDlpInstalled()) { resolve('Nu este instalat'); return }
    if (cachedYtDlpVersion) { resolve(cachedYtDlpVersion); return }
    execFile(getYtDlpPath(), ['--version'], { timeout: 60000 }, (err, stdout) => {
      if (err) { resolve('Necunoscut'); return }
      cachedYtDlpVersion = stdout.trim()
      resolve(cachedYtDlpVersion)
    })
  })
}

async function updateYtDlp(): Promise<{ success: boolean; version?: string; error?: string }> {
  if (!isYtDlpInstalled()) {
    const dl = await downloadYtDlp()
    if (!dl.success) return { success: false, error: dl.error }
  }
  return new Promise((resolve) => {
    execFile(getYtDlpPath(), ['--update'], { timeout: 60000 }, async (err) => {
      if (err) {
        // If --update fails, try re-downloading
        const dl = await downloadYtDlp()
        if (!dl.success) {
          resolve({ success: false, error: 'Actualizarea a eșuat' })
          return
        }
      }
      cachedYtDlpVersion = null // forțează re-citirea versiunii noi
      const ver = await getYtDlpVersion()
      resolve({ success: true, version: ver })
    })
  })
}

function getYouTubeStreamUrl(videoUrl: string): Promise<{ url: string; error?: string }> {
  return new Promise((resolve) => {
    if (!isYtDlpInstalled()) {
      resolve({ url: '', error: 'yt-dlp nu este instalat. Apasă butonul „Instalează yt-dlp" de mai jos.' })
      return
    }
    const ytdlpBin = getYtDlpPath()
    const args = [
      '--get-url',
      '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
      '--no-playlist',
      videoUrl,
    ]
    debugLog('[yt-dlp] Running:', ytdlpBin, args.join(' '))
    execFile(ytdlpBin, args, { timeout: 30000 }, (err, stdout, stderr) => {
      if (err) {
        const errorDetail = stderr?.trim() || err.message || 'Unknown error'
        debugLog('[yt-dlp] Stream URL failed. stderr:', stderr, 'err:', err.message)
        console.error('[yt-dlp] Stream URL failed:', errorDetail)
        resolve({
          url: '',
          error: `Eroare yt-dlp: ${errorDetail.length > 200 ? errorDetail.substring(0, 200) + '...' : errorDetail}`,
        })
        return
      }
      // yt-dlp may return multiple URLs (video + audio) on separate lines; take the first
      const urls = stdout.trim().split('\n').filter(Boolean)
      debugLog('[yt-dlp] Got', urls.length, 'URL(s), first:', urls[0]?.substring(0, 80))
      resolve({ url: urls[0] ?? '' })
    })
  })
}

// ── YouTube Playlist ──────────────────────────────────────────────────────────

interface YouTubeEntry {
  id: string
  url: string
  title: string
  fileName: string
  status: 'downloading' | 'ready' | 'error'
  error?: string
  addedAt: string
  audioOnly?: boolean
  localUrl?: string // fișier de pe calculator: se redă direct de la adresa asta
  durationSec?: number
  thumbFile?: string // numele imaginii din userData/video-thumbs
  infoDone?: boolean // s-a încercat deja citirea duratei și a imaginii
}

function getYouTubeDir(): string {
  const settings = readSettings()
  if (settings.downloadFolder) {
    debugLog('[YouTube] Custom download folder:', settings.downloadFolder, 'exists:', fs.existsSync(settings.downloadFolder))
    if (fs.existsSync(settings.downloadFolder)) {
      return settings.downloadFolder
    }
  }
  return path.join(app.getPath('userData'), 'youtube-videos')
}

function getYouTubePlaylistPath(): string {
  return path.join(app.getPath('userData'), 'youtube-playlist.json')
}

function ensureYouTubeDir() {
  const dir = getYouTubeDir()
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

function readYouTubePlaylist(): YouTubeEntry[] {
  try {
    return JSON.parse(fs.readFileSync(getYouTubePlaylistPath(), 'utf-8'))
  } catch { return [] }
}

function writeYouTubePlaylist(playlist: YouTubeEntry[]) {
  fs.writeFileSync(getYouTubePlaylistPath(), JSON.stringify(playlist, null, 2), 'utf-8')
}

function getYouTubeTitle(videoUrl: string): Promise<string> {
  return new Promise((resolve) => {
    if (!isYtDlpInstalled()) { resolve('YouTube video'); return }
    // Pe Windows, yt-dlp scrie în codarea veche a consolei când ieșirea e un pipe, iar
    // noi citim UTF-8: ă/â/î ieșeau stricate, ș/ț dispăreau. Îi cerem UTF-8 explicit.
    execFile(getYtDlpPath(), ['--encoding', 'utf-8', '--get-title', '--no-playlist', videoUrl], {
      timeout: 15000,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    }, (err, stdout) => {
      if (err) { resolve('YouTube video'); return }
      resolve(stdout.trim() || 'YouTube video')
    })
  })
}

// Serialize downloads: adding several links at once shouldn't spawn many
// concurrent yt-dlp + ffmpeg processes (memory spikes, throttling, flaky muxes).
let ytDownloadChain: Promise<void> = Promise.resolve()

function startYouTubeDownload(entry: YouTubeEntry) {
  ytDownloadChain = ytDownloadChain.then(() => runYouTubeDownload(entry)).catch(() => { /* keep queue alive */ })
}

function runYouTubeDownload(entry: YouTubeEntry): Promise<void> {
  ensureYouTubeDir()
  const ytdlpBin = getYtDlpPath()
  const ffmpegBin = getFFmpegPath()
  const youtubeDir = getYouTubeDir()
  const tmpDir = path.join(youtubeDir, `_tmp_${entry.id}`)
  // „Doar audio": fără pasul video; sunetul se descarcă pe 0–90% și iese .m4a.
  const audioOnly = entry.audioOnly === true
  const finalFile = `${entry.id}.${audioOnly ? 'm4a' : 'mp4'}`
  const finalPath = path.join(youtubeDir, finalFile)

  // Stage tracking: progress is scaled across 3 phases
  //   video download:  0–45%
  //   audio download: 45–90%  (0–90% la „doar audio")
  //   ffmpeg mux:     90–99%  (din time= raportat la Duration)
  let stage: 'video' | 'audio' | 'mux' = 'video'

  const updateStatus = (status: YouTubeEntry['status'], error?: string, fileName?: string) => {
    const pl = readYouTubePlaylist()
    const idx = pl.findIndex(e => e.id === entry.id)
    if (idx === -1) return
    pl[idx].status = status
    pl[idx].error = error
    if (fileName !== undefined) pl[idx].fileName = fileName
    writeYouTubePlaylist(pl)
    win?.webContents.send('youtube:status', entry.id, status, error ?? '')
  }

  // Progresul pleacă spre interfață cel mult de 4 ori pe secundă: yt-dlp scrie sute
  // de rânduri pe secundă, iar fiecare redesena toată fereastra principală.
  let lastSent = 0
  const sendProgress = (pct: number, line: string) => {
    const now = Date.now()
    if (now - lastSent < 250) return
    lastSent = now
    win?.webContents.send('youtube:progress', entry.id, Math.min(99, pct), line)
  }
  const hms = (s: string) => {
    const [h, m, sec] = s.split(':').map(Number)
    return h * 3600 + m * 60 + sec
  }
  let muxDuration = 0

  const runStep = (bin: string, args: string[]): Promise<void> => new Promise((resolve, reject) => {
    debugLog(`[yt-dlp-download:${stage}]`, bin, args.join(' '))
    const proc = trackChild(spawn(bin, args))
    // Conversia video ocupa tot procesorul: pe laptopurile slabe aplicația (și
    // calculatorul) păreau blocate minute întregi. Cu prioritate mică merge mai
    // încet, dar restul rămâne utilizabil.
    if (stage === 'mux' && proc.pid) {
      try { os.setPriority(proc.pid, os.constants.priority.PRIORITY_BELOW_NORMAL) } catch { /* fără drept → prioritatea implicită */ }
    }
    const onData = (data: Buffer) => {
      const line = data.toString().trim()
      if (stage === 'mux') {
        // ffmpeg nu scrie procente: le calculăm din time= raportat la Duration.
        const d = line.match(/Duration: (\d+:\d+:[\d.]+)/)
        if (d && !muxDuration) muxDuration = hms(d[1])
        const tm = line.match(/time=(\d+:\d+:[\d.]+)/)
        if (tm && muxDuration > 0) sendProgress(90 + Math.min(1, hms(tm[1]) / muxDuration) * 9, line)
        return
      }
      debugLog(`[yt-dlp-download:${stage}]`, line)
      const m = line.match(/([\d.]+)%/)
      if (m) {
        const pct = parseFloat(m[1])
        sendProgress(stage === 'video' ? pct * 0.45 : audioOnly ? pct * 0.9 : 45 + pct * 0.45, line)
      }
    }
    proc.stdout.on('data', onData)
    proc.stderr.on('data', onData)
    proc.on('close', (code) => code === 0 ? resolve() : reject(new Error(`${stage} exited with code ${code}`)))
    proc.on('error', reject)
  })

  return (async () => {
    try {
      // Clean any stale tmp + final from previous attempts so we never serve a half-baked file
      try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch { /* fresh */ }
      try { fs.unlinkSync(finalPath) } catch { /* fresh */ }
      fs.mkdirSync(tmpDir, { recursive: true })

      // ── Stage 1: video stream only (prefer H.264 mp4 for Chromium compatibility)
      //    Cel mult 1080p: fără plafon, unde YouTube nu avea H.264 se lua AV1 la 4K,
      //    pe care multe laptopuri de biserică nu-l pot reda.
      if (!audioOnly) {
        stage = 'video'
        await runStep(ytdlpBin, [
          '-f', 'bv*[vcodec^=avc1][height<=1080]/bv*[vcodec^=avc1]/bv*[height<=1080]/bv*',
          '-o', path.join(tmpDir, 'video.%(ext)s'),
          '--no-playlist', '--newline', '--no-mtime',
          '--retries', '10', '--fragment-retries', '10',
          entry.url,
        ])
      }

      // ── Stage 2: audio stream only (prefer AAC m4a)
      stage = 'audio'
      await runStep(ytdlpBin, [
        '-f', 'ba[ext=m4a]/ba',
        '-o', path.join(tmpDir, 'audio.%(ext)s'),
        '--no-playlist', '--newline', '--no-mtime',
        '--retries', '10', '--fragment-retries', '10',
        entry.url,
      ])

      const tmpFiles = fs.readdirSync(tmpDir)
      const videoTmp = tmpFiles.find(f => f.startsWith('video.'))
      const audioTmp = tmpFiles.find(f => f.startsWith('audio.'))
      if ((!audioOnly && !videoTmp) || !audioTmp) {
        throw new Error(`Streams lipsesc după descărcare: ${JSON.stringify(tmpFiles)}`)
      }

      // Doar audio: AAC stereo în .m4a, din același motiv ca la video (opus din webm
      // nu se redă peste tot, 5.1 poate ieși mut pe boxele bisericii).
      if (audioOnly) {
        stage = 'mux'
        win?.webContents.send('youtube:progress', entry.id, 90, '[mux] converting audio')
        await runStep(ffmpegBin, [
          '-i', path.join(tmpDir, audioTmp),
          '-vn', '-c:a', 'aac', '-b:a', '192k', '-ac', '2',
          '-movflags', '+faststart',
          '-y', finalPath,
        ])
      }

      // ── Stage 3: mux into mp4 with ffmpeg.
      //    -c:v copy: nu re-encodăm video (păstrăm calitatea, e rapid)
      //    -c:a aac: RE-ENCODĂM audio în AAC — garantează compatibilitate MP4/Chromium chiar
      //              dacă yt-dlp a returnat opus (din webm). Aici a fost regresia.
      //    Video altul decât H.264 (AV1, VP9) se convertește: altfel unele calculatoare
      //    nu-l redau deloc. Sunetul iese mereu stereo — o sursă 5.1 lăsată pe 6 canale
      //    poate ieși mută pe boxele bisericii.
      if (videoTmp) {
        stage = 'mux'
        win?.webContents.send('youtube:progress', entry.id, 90, '[mux] merging streams')
        const vinfo = await probeMedia(path.join(tmpDir, videoTmp))
        const videoCopy = !vinfo.probed || vinfo.vcodec === 'h264'
        // Un nucleu rămâne liber pentru aplicație și pentru proiecție.
        const threads = String(Math.max(1, os.cpus().length - 1))
        await runStep(ffmpegBin, [
          '-i', path.join(tmpDir, videoTmp),
          '-i', path.join(tmpDir, audioTmp),
          '-map', '0:v:0',
          '-map', '1:a:0',
          ...(videoCopy ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-threads', threads]),
          '-c:a', 'aac', '-b:a', '192k', '-ac', '2',
          '-movflags', '+faststart',
          '-y', finalPath,
        ])
      }

      const stat = fs.statSync(finalPath)
      if (stat.size < 10000) throw new Error(`Fișierul final pare incomplet (${stat.size} bytes)`)

      try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch { /* best effort */ }

      updateStatus('ready', undefined, finalFile)
      win?.webContents.send('youtube:progress', entry.id, 100, 'done')
      scheduleVideoInfo(0)
    } catch (err) {
      debugLog('[yt-dlp-download] ERROR:', errMsg(err))
      try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch { /* best effort */ }
      try { fs.unlinkSync(finalPath) } catch { /* best effort */ }
      updateStatus('error', errMsg(err) || String(err))
    }
  })()
}

// ── Durata și imaginea clipurilor din listă ───────────────────────────────────

function videoThumbDir(): string {
  const dir = path.join(app.getPath('userData'), 'video-thumbs')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function playlistEntryPath(entry: YouTubeEntry): string | null {
  if (entry.fileName) return path.join(getYouTubeDir(), entry.fileName)
  if (!entry.localUrl) return null
  try {
    if (entry.localUrl.startsWith('file:')) return fileURLToPath(entry.localUrl)
    return decodeURIComponent(entry.localUrl.replace(/^localfile:\/\//, ''))
  } catch {
    return null
  }
}

/** Adresă `data:`, ca imaginea să se vadă la fel pe orice sistem, cu orice cale. */
function videoThumbUrl(entry: YouTubeEntry): string | undefined {
  if (!entry.thumbFile) return undefined
  try {
    const bytes = fs.readFileSync(path.join(videoThumbDir(), entry.thumbFile))
    return `data:image/jpeg;base64,${bytes.toString('base64')}`
  } catch {
    return undefined
  }
}

function deleteVideoThumb(thumbFile: string | undefined): void {
  if (!thumbFile) return
  try { fs.unlinkSync(path.join(videoThumbDir(), thumbFile)) } catch { /* deja ștearsă */ }
}

function runLowPriorityFFmpeg(args: string[]): Promise<string> {
  return new Promise((resolve) => {
    const proc = trackChild(execFile(getFFmpegPath(), args, { timeout: 60000 }, (_err, _stdout, stderr) => {
      resolve(stderr || '')
    }))
    if (proc.pid) {
      try { os.setPriority(proc.pid, os.constants.priority.PRIORITY_LOW) } catch { /* fără drept → prioritatea implicită */ }
    }
  })
}

async function readVideoInfo(entry: YouTubeEntry, filePath: string): Promise<Pick<YouTubeEntry, 'durationSec' | 'thumbFile'>> {
  const probe = await runLowPriorityFFmpeg(['-hide_banner', '-i', filePath])
  const d = probe.match(/Duration: (\d+):(\d+):([\d.]+)/)
  const durationSec = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : undefined
  if (entry.audioOnly || !/: Video:/.test(probe)) return { durationSec }

  // Primele cadre sunt adesea negre, deci luăm unul de mai încolo.
  const seekSec = Math.min(5, (durationSec ?? 0) * 0.1)
  const thumbFile = `${entry.id}.jpg`
  const thumbPath = path.join(videoThumbDir(), thumbFile)
  await runLowPriorityFFmpeg([
    '-hide_banner', '-ss', String(seekSec), '-i', filePath,
    '-frames:v', '1', '-vf', 'scale=192:-2', '-q:v', '5', '-threads', '1', '-y', thumbPath,
  ])
  return { durationSec, thumbFile: fs.existsSync(thumbPath) ? thumbFile : undefined }
}

let videoInfoRunning = false
let videoInfoTimer: NodeJS.Timeout | null = null
// Un fișier mutat poate reveni: nu-l marcăm definitiv, doar nu-l reîncercăm până la repornire.
const videoInfoMissing = new Set<string>()

function scheduleVideoInfo(delayMs: number): void {
  if (videoInfoTimer) clearTimeout(videoInfoTimer)
  videoInfoTimer = setTimeout(() => {
    videoInfoTimer = null
    fillVideoInfo().catch((err) => debugLog('[video-info] ERROR:', errMsg(err)))
  }, delayMs)
}

/** Un clip pe rând și niciodată în timpul proiecției, ca slujba să nu simtă nimic. */
async function fillVideoInfo(): Promise<void> {
  if (videoInfoRunning) return
  videoInfoRunning = true
  try {
    for (;;) {
      const next = readYouTubePlaylist().find(e => e.status === 'ready' && !e.infoDone && !videoInfoMissing.has(e.id))
      if (!next) return
      if (isWinAlive(projectionWin)) {
        scheduleVideoInfo(30000)
        return
      }
      const filePath = playlistEntryPath(next)
      if (!filePath || !fs.existsSync(filePath)) {
        videoInfoMissing.add(next.id)
        continue
      }
      const info = await readVideoInfo(next, filePath)
      const playlist = readYouTubePlaylist()
      const current = playlist.find(e => e.id === next.id)
      if (!current) {
        deleteVideoThumb(info.thumbFile)
        continue
      }
      Object.assign(current, info, { infoDone: true })
      writeYouTubePlaylist(playlist)
      win?.webContents.send('youtube:info', current.id, current.durationSec, videoThumbUrl(current))
    }
  } finally {
    videoInfoRunning = false
  }
}

// ── Projection state ──────────────────────────────────────────────────────────

// Strofă sau verset, așa cum le trimite fereastra principală (doar ce afișează proiecția).
interface ProjSection {
  text: string
  type: string
  label?: string
}

type ProjContentType = 'hymn' | 'bible'

interface ProjState {
  sections: ProjSection[]
  currentIndex: number
  hymnTitle: string
  hymnNumber: string
  contentType?: ProjContentType
  bibleRef?: string
}
let projState: ProjState | null = null

// ── Keep-alive: prevent system sleep / screensaver while the app is running ──
let powerSaveId: number | null = null

function startPowerSaveBlocker() {
  if (powerSaveId === null) {
    powerSaveId = powerSaveBlocker.start('prevent-display-sleep')
  }
}

function stopPowerSaveBlocker() {
  if (powerSaveId !== null && powerSaveBlocker.isStarted(powerSaveId)) {
    powerSaveBlocker.stop(powerSaveId)
  }
  powerSaveId = null
}

/** Safe check: window exists and is not destroyed */
function isWinAlive(w: BrowserWindow | null): w is BrowserWindow {
  return w !== null && !w.isDestroyed()
}

function sendSlideToProjection(index: number) {
  if (!projState || !isWinAlive(projectionWin)) return
  projState.currentIndex = index
  projectionWin.webContents.send('projection:slide', {
    sections: projState.sections,
    currentIndex: index,
    hymnTitle: projState.hymnTitle,
    hymnNumber: projState.hymnNumber,
    contentType: projState.contentType,
    bibleRef: projState.bibleRef,
  })
  if (isWinAlive(win)) win.webContents.send('projection:controller-sync', { currentIndex: index })
}

// ── Projection window ─────────────────────────────────────────────────────────

/**
 * Windows: fereastra de proiecție nu intră în ecran complet, ci e doar pusă la
 * coordonatele ecranului al doilea. Dacă Windows are scalări diferite pe cele două
 * ecrane (tipic: laptop la 125%, televizor 4K la 150–200%), numerele date la creare
 * se aplică cu scalarea altui ecran și fereastra iese cât o fracțiune din televizor,
 * lipită în colțul din stânga-sus — exact ce trebuia tras cu mâna până acum.
 *
 * Așa că după ce fereastra există și are un monitor, îi rescriem încadrarea și
 * VERIFICĂM rezultatul în pixeli reali. Dacă nici așa nu acoperă ecranul, o trecem
 * în ecran complet pe monitorul pe care e. Fiecare pas se scrie în jurnal, ca data
 * viitoare să nu mai ghicim.
 */
function acoperaEcranul(w: BrowserWindow, target: Electron.Display, pas = 0) {
  if (!isWinAlive(w)) return

  const ecranFizic = screen.dipToScreenRect(null, target.bounds)
  const fereastraFizic = screen.dipToScreenRect(w, w.getBounds())
  const potrivit =
    Math.abs(fereastraFizic.x - ecranFizic.x) <= 2 &&
    Math.abs(fereastraFizic.y - ecranFizic.y) <= 2 &&
    Math.abs(fereastraFizic.width - ecranFizic.width) <= 2 &&
    Math.abs(fereastraFizic.height - ecranFizic.height) <= 2

  debugLog('[Projection] Verificare încadrare, pasul', pas,
    'ecran:', JSON.stringify(ecranFizic), 'fereastră:', JSON.stringify(fereastraFizic),
    potrivit ? '→ acoperă' : '→ NU acoperă')

  if (potrivit) return

  if (pas === 0) {
    // Fereastra există acum pe monitorul țintă, deci aceleași numere se convertesc
    // cu scalarea LUI, nu a ecranului principal.
    w.setBounds(target.bounds)
  } else if (pas === 1) {
    // Traducem dimensiunea fizică a ecranului în unitățile monitorului pe care
    // stă fereastra — asta repară nepotrivirea de scalare, oricare ar fi ea.
    w.setBounds(screen.screenToDipRect(w, ecranFizic))
  } else {
    debugLog('[Projection] Încadrarea tot nu se potrivește → ecran complet')
    try { w.setFullScreen(true) } catch { /* rămâne cum e; mai bine decât o fereastră moartă */ }
    return
  }

  // Windows aplică redimensionarea asincron (WM_DPICHANGED), deci verificăm după ce
  // se așază, nu imediat.
  setTimeout(() => acoperaEcranul(w, target, pas + 1), 150)
}

// ── Ecranul de proiecție deconectat în timpul serviciului ─────────────────────
// Un cablu HDMI lung, un comutator sau un televizor în standby pot pierde semnalul
// câteva secunde. Sistemul mută atunci fereastra pe laptop, peste aplicație, iar la
// revenirea ecranului n-o mai duce înapoi. O ascundem cât lipsește ecranul și o
// punem singuri la loc, cu tot ce era pe ea, fără ca operatorul să facă ceva.
//
// Același lucru când Windows reface ordinea ecranelor: numerele lor se schimbă între
// ele, dar ecranul ales e regăsit după el însuși (`displays.ts`) și proiecția se mută
// pe el. Dacă ecranul ales nu e conectat deloc, proiecția așteaptă ascunsă; nu iese
// niciodată pe alt ecran, unde ar putea ajunge peste fereastra operatorului.
let ecranProiectie: number | null = null
let asteptEcranul = false
/** Operatorul a fost anunțat că lipsește ecranul (caseta de sub colecții). */
let lipsaAnuntata = false

/** Eticheta pusă de biserică ecranului, dacă are. */
function etichetaEcranului(d: Electron.Display, s: AppSettings = readSettings()): string {
  const ecrane = screen.getAllDisplays()
  return (s.displayLabels ?? []).find(l => gaseste(l.ecran, ecrane)?.id === d.id)?.eticheta ?? ''
}

/** Numele sub care operatorul cunoaște ecranul de proiecție ales. */
function numeEcranAles(s: AppSettings): string {
  const p = s.projectionDisplay
  if (!p) return ''
  const l = (s.displayLabels ?? []).find(x =>
    x.ecran.label === p.label && x.ecran.internal === p.internal && x.ecran.w === p.w && x.ecran.h === p.h)
  return l?.eticheta || p.label || `${p.w}×${p.h}`
}

/**
 * Ecranul pe care trebuie să fie proiecția acum. `null` = ecranul ales nu e conectat
 * (sau, fără alegere, nu există alt ecran decât al operatorului): proiecția așteaptă.
 * La creare, fără nicio alegere, merge și pe ecranul principal (un singur ecran).
 */
function ecranulProiectiei(laCreare: boolean): Electron.Display | null {
  const s = readSettings()
  const ecrane = screen.getAllDisplays()
  if (s.projectionDisplay) return gaseste(s.projectionDisplay, ecrane) ?? null
  const primar = screen.getPrimaryDisplay()
  return (s.projectionDisplayId != null ? ecrane.find(d => d.id === s.projectionDisplayId) : undefined)
    ?? (ecranProiectie != null ? ecrane.find(d => d.id === ecranProiectie) : undefined)
    ?? ecrane.find(d => d.id !== primar.id)
    ?? (laCreare ? primar : null)
}

/** Fereastra operatorului nu rămâne sub proiecție: o mutăm pe ecranul ei. */
function mutaOperatorul(proiectie: Electron.Display) {
  if (!isWinAlive(win)) return
  const ecrane = screen.getAllDisplays()
  if (ecrane.length < 2) return
  if (screen.getDisplayMatching(win.getBounds()).id !== proiectie.id) return
  const s = readSettings()
  const salvat = s.operatorDisplay ? gaseste(s.operatorDisplay, ecrane) : undefined
  const primar = screen.getPrimaryDisplay()
  const tinta = [salvat, primar, ...ecrane].find(d => d && d.id !== proiectie.id)
  if (!tinta) return
  debugLog('[Ecrane] fereastra operatorului era pe ecranul proiecției — o mut pe', tinta.id)
  const maximizat = win.isMaximized()
  if (maximizat) win.unmaximize()
  win.setBounds(inZonaDeLucru(win.getBounds(), tinta))
  if (maximizat) win.maximize()
}

/** Aceeași fereastră, mutată pe alt ecran: centrată și cel mult cât zona lui de lucru. */
function inZonaDeLucru(b: Electron.Rectangle, d: Electron.Display): Electron.Rectangle {
  const wa = d.workArea
  const width = Math.min(b.width, wa.width)
  const height = Math.min(b.height, wa.height)
  return {
    x: wa.x + Math.round((wa.width - width) / 2),
    y: wa.y + Math.round((wa.height - height) / 2),
    width, height,
  }
}

function anuntaLipsa() {
  if (lipsaAnuntata || !isWinAlive(win)) return
  lipsaAnuntata = true
  win.webContents.send('projection:screen', { conectat: false, nume: numeEcranAles(readSettings()) })
}

function anuntaRevenirea() {
  if (!lipsaAnuntata) return
  lipsaAnuntata = false
  if (isWinAlive(win)) win.webContents.send('projection:screen', { conectat: true })
}

function ascundeProiectia(motiv: string) {
  if (!isWinAlive(projectionWin)) return
  if (!asteptEcranul) debugLog('[Projection]', motiv, '— ascund proiecția și aștept ecranul')
  asteptEcranul = true
  ecranProiectie = null
  projectionWin.hide()
}

function punePeEcran(w: BrowserWindow, tinta: Electron.Display) {
  if (process.platform === 'win32') {
    w.setBounds(tinta.bounds)
    w.showInactive()
    w.setAlwaysOnTop(true)
    w.moveTop()
    acoperaEcranul(w, tinta)
  } else {
    if (w.isFullScreen()) w.setFullScreen(false)
    w.setBounds(tinta.bounds)
    w.showInactive()
    w.setFullScreen(true)
  }
}

/** Ecranul proiecției s-a deconectat: o ascundem imediat, înainte s-o mute sistemul pe laptop. */
function ecranDeconectat(d: Electron.Display) {
  if (!isWinAlive(projectionWin) || d.id !== ecranProiectie) return
  ascundeProiectia(`ecranul ${d.id} s-a deconectat`)
}

/** Ecranele s-au schimbat (conectat, deconectat, reordonat, altă rezoluție): proiecția își urmează ecranul. */
function urmaresteEcranul() {
  if (!isWinAlive(projectionWin)) return
  const tinta = ecranulProiectiei(false)
  if (!tinta) {
    ascundeProiectia('ecranul de proiecție ales nu e conectat')
    anuntaLipsa()
    return
  }
  const w = projectionWin
  if (!asteptEcranul && tinta.id === ecranProiectie) {
    // Același ecran, poate altă rezoluție: fereastra trebuie să-l acopere din nou.
    if (process.platform === 'win32') acoperaEcranul(w, tinta)
  } else {
    debugLog('[Projection] proiecția merge pe ecranul', tinta.id, `(${tinta.label || 'fără nume'})`)
    asteptEcranul = false
    ecranProiectie = tinta.id
    punePeEcran(w, tinta)
    setTimeout(() => win?.focus(), 200)
  }
  mutaOperatorul(tinta)
  anuntaRevenirea()
}

// Windows trimite mai multe evenimente la o reordonare; hotărâm după ce se liniștesc.
let urmarireTimer: ReturnType<typeof setTimeout> | null = null
function urmaresteEcranulCurand() {
  if (urmarireTimer) clearTimeout(urmarireTimer)
  urmarireTimer = setTimeout(() => { urmarireTimer = null; urmaresteEcranul() }, 400)
}

function createProjectionWindow() {
  const tinta = ecranulProiectiei(true)
  // Ecranul ales nu e conectat: fereastra se face ascunsă și își așteaptă ecranul.
  const targetDisplay = tinta ?? screen.getPrimaryDisplay()

  const { x, y, width, height } = targetDisplay.bounds
  const isWin = process.platform === 'win32'

  debugLog('[Projection] Creating window on display', targetDisplay.id,
    `(${width}x${height} at ${x},${y})`, isWin ? '[Windows mode]' : '[macOS/Linux mode]',
    tinta ? '' : '— ecranul ales nu e conectat, aștept')

  projectionWin = new BrowserWindow({
    x, y, width, height,
    fullscreen: !isWin && !!tinta,
    frame: false,
    transparent: !isWin,
    backgroundColor: isWin ? '#000000' : '#00000000',
    show: false,
    // Pe ecranul țintă (televizor/proiector) nu rulează nimic altceva, deci a fi
    // mereu deasupra nu deranjează cu nimic — dar previne exact bug-ul raportat:
    // Windows retrogradând fereastra de proiecție (frame:false, nu e fullscreen
    // OS pe Windows) în spate după un alt-tab, când nu era alwaysOnTop decât
    // pe montaj cu un singur ecran.
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      // Allow file:// access for background images/videos
      webSecurity: false,
      // Allow video/audio autoplay without user gesture (fixes no-sound on Windows)
      autoplayPolicy: 'no-user-gesture-required',
    },
  })

  ecranProiectie = tinta ? tinta.id : null
  asteptEcranul = !tinta
  lipsaAnuntata = false
  if (tinta) mutaOperatorul(tinta)
  else anuntaLipsa()

  projectionWin.once('ready-to-show', () => {
    if (asteptEcranul) return
    projectionWin?.show()
    if (isWin && isWinAlive(projectionWin)) acoperaEcranul(projectionWin, targetDisplay)
    setTimeout(() => win?.focus(), 200)
  })

  // Plasă de siguranță suplimentară pe Windows: chiar cu alwaysOnTop, un
  // alt-tab poate lăsa temporar fereastra de proiecție acoperită (overlay-uri
  // de sistem, alte ferestre mereu-deasupra). La orice pierdere de focus a
  // uneia din cele două ferestre, o readucem deasupra FĂRĂ să-i fure focusul.
  if (isWin) {
    const reasertaProiectia = () => {
      // ascunsă pentru că ecranul ei s-a deconectat — n-o aducem peste operator
      if (!isWinAlive(projectionWin) || asteptEcranul) return
      projectionWin!.setAlwaysOnTop(true)
      projectionWin!.showInactive()
      projectionWin!.moveTop()
    }
    projectionWin.on('blur', reasertaProiectia)
    win?.on('blur', reasertaProiectia)
    // scoatem listener-ul de pe fereastra PRINCIPALĂ la închiderea proiecției —
    // altfel se adună unul nou la fiecare deschidere și `win` trăiește mult
    // mai mult decât `projectionWin`
    projectionWin.once('closed', () => { win?.off('blur', reasertaProiectia) })
  }

  const projUrl = VITE_DEV_SERVER_URL
    ? `${VITE_DEV_SERVER_URL}?mode=projection`
    : `file://${path.join(RENDERER_DIST, 'index.html')}?mode=projection`

  projectionWin.loadURL(projUrl)

  projectionWin.on('closed', () => {
    projectionWin = null
    ecranProiectie = null
    asteptEcranul = false
    lipsaAnuntata = false
    projState = null
    projectionReadyResolve = null
    projectionReadyPromise = null
    if (isWinAlive(win)) win.webContents.send('projection:closed')
  })

  resetProjectionReady()
  return projectionWin
}

function createWindow() {
  const settings = readSettings()
  const saved = settings.windowBounds

  // Validate saved bounds are on a visible display
  let bounds: Partial<Electron.BrowserWindowConstructorOptions> = {}
  if (saved) {
    const displays = screen.getAllDisplays()
    const visible = displays.some(d => {
      const db = d.bounds
      return saved.x >= db.x - 100 && saved.x < db.x + db.width + 100
        && saved.y >= db.y - 100 && saved.y < db.y + db.height + 100
    })
    if (visible) {
      bounds = { x: saved.x, y: saved.y, width: saved.width, height: saved.height }
    }
    // Windows a refăcut ordinea ecranelor: coordonatele salvate pot cădea acum pe
    // proiector. Fereastra se întoarce pe ecranul pe care o lăsase operatorul.
    const ecranOperator = settings.operatorDisplay ? gaseste(settings.operatorDisplay, displays) : undefined
    if (ecranOperator && (!visible || screen.getDisplayMatching(saved as Electron.Rectangle).id !== ecranOperator.id)) {
      bounds = inZonaDeLucru(saved as Electron.Rectangle, ecranOperator)
      debugLog('[Ecrane] fereastra principală revine pe ecranul operatorului', ecranOperator.id)
    }
  }

  win = new BrowserWindow({
    icon: path.join(process.env.VITE_PUBLIC, 'icon.png'),
    ...bounds,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
    },
  })

  // Save window bounds on move/resize (debounced)
  let boundsTimer: ReturnType<typeof setTimeout> | null = null
  const saveBounds = () => {
    if (boundsTimer) clearTimeout(boundsTimer)
    boundsTimer = setTimeout(() => {
      if (!win || win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return
      const maximized = win.isMaximized()
      // salvăm MEREU dimensiunea „normală" (nu cea maximizată) + un flag separat,
      // ca la pornire să distingem maximizat-moștenit de o dimensiune aleasă manual
      const b = maximized && win.getNormalBounds ? win.getNormalBounds() : win.getBounds()
      const s = readSettings()
      s.windowBounds = { x: b.x, y: b.y, width: b.width, height: b.height }
      s.windowMaximized = maximized
      s.operatorDisplay = descrie(screen.getDisplayMatching(b))
      writeSettings(s)
    }, 500)
  }
  win.on('moved', saveBounds)
  win.on('resized', saveBounds)
  // Pe Windows fereastra poate primi focusul fără ca pagina din ea să primească
  // tastatura (după un dialog nativ sau după ce a avut-o proiecția): click-ul în
  // casete nu mai punea cursorul până la repornire. Îl dăm explicit paginii.
  win.on('focus', () => { if (isWinAlive(win)) win.webContents.focus() })

  // Închiderea ferestrei principale = închiderea aplicației. Fără ea, pe macOS
  // app-ul rămânea pornit (window-all-closed nu face nimic pe darwin), iar
  // fereastra de proiecție fullscreen de pe al doilea ecran continua să ruleze
  // cu helper-ul ei. Sărim peste asta în timpul auto-update-ului (quitAndInstall
  // gestionează singur ieșirea).
  win.on('closed', () => {
    win = null
    if (isInstalling) return
    if (isWinAlive(projectionWin)) { try { projectionWin.destroy() } catch { /* deja distrusă */ } }
    app.quit()
  })

  win.webContents.on('did-finish-load', () => {
    // Marimea textului interfetei (accesibilitate) — aplicata pe fereastra
    // PRINCIPALA la fiecare incarcare; NU atinge fereastra de proiectie.
    const z = readSettings().uiZoom
    if (isWinAlive(win) && typeof z === 'number' && z > 0) win.webContents.setZoomFactor(z)
    win?.webContents.send('main-process-message', new Date().toLocaleString())
  })

  // Dimensiunea la pornire:
  //  • dacă utilizatorul a ales MANUAL o dimensiune (windowed) → o respectăm;
  //  • altfel, sub Full HD pornește MAXIMIZAT (header-ul are multe câmpuri),
  //    iar la Full HD și peste pornește în FEREASTRĂ, centrată, vizibil mai mică
  //    decât ecranul (cu margini) — ca să NU pară fullscreen.
  // Fereastra de proiecție (al 2-lea ecran) e separată și rămâne fullscreen.
  const FHD_W = 1920, FHD_H = 1080
  win.once('ready-to-show', () => {
    const s = readSettings()
    const hasManualSize = !!s.windowBounds && s.windowMaximized === false
    if (!hasManualSize) {
      const disp = s.windowBounds
        ? screen.getDisplayMatching(s.windowBounds as Electron.Rectangle)
        : screen.getPrimaryDisplay()
      const res = disp.size // rezoluție LOGICĂ (DIP) — exact „ce vede" utilizatorul
      const belowFHD = res.width < FHD_W || res.height < FHD_H
      if (belowFHD) {
        win?.maximize()
      } else {
        const wa = disp.workAreaSize
        const w = Math.min(1600, Math.round(wa.width * 0.8))
        const h = Math.min(1000, Math.round(wa.height * 0.85))
        win?.setSize(w, h)
        win?.center()
      }
    }
    win?.show()
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

function copySeedDbIfNeeded() {
  const userDbPath = path.join(app.getPath('userData'), 'hymns.db')
  const seedPaths = [
    path.join(process.resourcesPath ?? '', 'hymns.db'),
    path.join(process.env.APP_ROOT!, 'public', 'hymns.db'),
  ]
  function copyFromSeedOnce() {
    for (const seedPath of seedPaths) {
      if (fs.existsSync(seedPath)) { fs.copyFileSync(seedPath, userDbPath); return true }
    }
    return false
  }
  function copyFromSeed() {
    const maxAttempts = 5
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return copyFromSeedOnce()
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code
        const retryable = code === 'EBUSY' || code === 'EPERM' || code === 'EACCES'
        if (!retryable || attempt === maxAttempts) throw err
        const delayMs = attempt * 400
        const until = Date.now() + delayMs
        while (Date.now() < until) { /* așteptare scurtă, sincronă: suntem încă înainte de deschiderea ferestrei */ }
      }
    }
    return false
  }
  if (!fs.existsSync(userDbPath)) {
    try {
      copyFromSeed()
    } catch (err) {
      dialog.showErrorBox(
        'AdventShow nu a putut porni',
        'Copierea bazei de date inițiale a eșuat pentru că fișierul era blocat de un alt program ' +
        '(de exemplu un antivirus). Închide orice altă instanță AdventShow și antivirusul temporar, ' +
        'apoi redeschide aplicația.\n\nDetalii: ' + String((err as Error)?.message ?? err),
      )
      app.quit()
    }
  }
}

// ── Curățenie GARANTATĂ la închidere ──────────────────────────────────────────
// Pe macOS, Cmd+Q cu fereastra de proiecție în FULLSCREEN (Space separat) lăsa
// un „AdventShow Helper" orfan care consuma CPU/memorie (renderer-ul proiecției,
// cu ceasul ticăind). Ieșim din fullscreen + distrugem ferestrele explicit și
// omorâm copiii ffmpeg/yt-dlp aflați în lucru.
const trackedChildren = new Set<ReturnType<typeof spawn>>()
function trackChild<T extends { on: (ev: string, cb: () => void) => unknown; kill: (sig?: NodeJS.Signals) => boolean }>(p: T): T {
  trackedChildren.add(p as never)
  p.on('exit', () => trackedChildren.delete(p as never))
  return p
}

app.on('before-quit', () => {
  try { stopPowerSaveBlocker() } catch { /* deja oprit */ }
  for (const child of trackedChildren) {
    try { child.kill('SIGKILL') } catch { /* deja mort */ }
  }
  for (const w of BrowserWindow.getAllWindows()) {
    try {
      w.removeAllListeners('close')
      // capturăm PID-ul procesului renderer ÎNAINTE de destroy: dacă renderer-ul
      // e blocat (ex. fullscreen pe Space-ul lui), destroy poate să nu-l termine
      // la timp și se reparenta la launchd → „AdventShow Helper" orfan la 100% CPU.
      let rpid = 0
      try { rpid = w.webContents?.getOSProcessId?.() ?? 0 } catch { /* fără webContents */ }
      if (w.isFullScreen()) w.setFullScreen(false)
      w.destroy()
      // plasă de siguranță: SIGKILL direct pe procesul renderer (ESRCH dacă a murit deja)
      if (rpid > 0) { try { process.kill(rpid, 'SIGKILL') } catch { /* deja mort */ } }
    } catch { /* fereastra poate fi deja distrusă */ }
  }
})

app.on('will-quit', () => {
  // plasă de siguranță: dacă ceva tot ține procesul în viață, ieșim forțat
  const t = setTimeout(() => { try { app.exit(0) } catch { /* ignorat */ } }, 2500)
  t.unref()
})

app.on('window-all-closed', () => {
  stopPowerSaveBlocker()
  if (process.platform !== 'darwin') { app.quit(); win = null }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

// Register custom protocol so the renderer (loaded from http://localhost) can
// display local image/video files without CSP/CORS issues.
protocol.registerSchemesAsPrivileged([
  { scheme: 'localfile', privileges: { secure: true, standard: true, supportFetchAPI: true, corsEnabled: true } },
])

// O singură instanță: a doua pornire (dublu-clic repetat cât se încarcă) aducea o a
// doua aplicație pe aceeași bază și un al doilea ecran de proiecție peste primul.
const primaInstanta = app.requestSingleInstanceLock()
if (!primaInstanta) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!isWinAlive(win)) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })
}

app.whenReady().then(() => {
  if (!primaInstanta) return
  // Configure native macOS About panel
  app.setAboutPanelOptions({
    applicationName: 'AdventShow',
    applicationVersion: app.getVersion(),
    copyright: '© 2025 AdventTools  •  github.com/AdventTools',
    credits: [
      'Aplicație gratuită și open-source pentru proiecția imnurilor și versetelor biblice în biserici.',
      '',
      '── Dezvoltatori ──',
      'Ovidius Zanfir — concept, design, baza de date imnuri',
      'Samy Balasa — video, YouTube, Biblie, auto-update',
      '',
      '── Conținut ──',
      '922 imnuri din colecția „Imnuri Creștine"',
      'Biblia Cornilescu — 66 cărți, 31.102 versete',
      '',
      'github.com/AdventTools',
    ].join('\n'),
  })

  // Erorile necaptate ajung în hangar, grupate după semnătură.
  wireCrashReporting()

  // Prevent system sleep / screensaver / hibernate while the app is running
  startPowerSaveBlocker()

  // Serve local files via localfile:///abs/path
  // Forward ALL request headers (including Range) so video streaming works.
  protocol.handle('localfile', (request) => {
    const raw = request.url.slice('localfile://'.length)
    const filePath = decodeURIComponent(raw.startsWith('/') ? raw : '/' + raw)
    debugLog('[localfile] request:', request.url.substring(0, 120), '-> filePath:', filePath.substring(0, 120))
    // Use pathToFileURL to properly encode file path (handles spaces, special chars)
    const fileUrl = pathToFileURL(filePath).href
    debugLog('[localfile] fetching:', fileUrl.substring(0, 120))
    return net.fetch(fileUrl, {
      headers: Object.fromEntries(request.headers.entries()),
    })
  })

  copySeedDbIfNeeded()
  initDB()

  // Faster startup (especially on Windows): keep only the hymn DB ready on the
  // critical path. Bible seeding + seed-correction sync are deferred so the main
  // window paints first — they only matter once the user opens the Bible, which
  // is always well after the window is up. setImmediate runs them right after the
  // synchronous startup (window creation) finishes, so nothing is actually lost.
  setImmediate(() => {
    try {
      // șabloanele standard se copiază în userData/templates DOAR dacă lipsesc —
      // cele custom ale bisericii nu sunt atinse niciodată (supraviețuiesc la upgrade)
      const resourceTemplates = [
        path.join(process.resourcesPath ?? '', 'templates'),
        path.join(process.env.APP_ROOT!, 'templates'),
      ].find(p => fs.existsSync(p))
      if (resourceTemplates) {
        seedTemplatesIfNeeded(resourceTemplates, path.join(app.getPath('userData'), 'templates'))
      }
      seedBibleFromJson()
      refreshBibleSearch()
      // Sync corrections from seed DB to user DB (e.g., fixed hymns)
      const seedPaths = [
        path.join(process.resourcesPath ?? '', 'hymns.db'),
        path.join(process.env.APP_ROOT!, 'public', 'hymns.db'),
      ]
      for (const sp of seedPaths) {
        if (fs.existsSync(sp)) {
          const deps = contribDeps(sp)
          // categorii/imnuri noi și corecturile din seed ajung și la utilizatorii
          // existenți, fără să calce peste ce a modificat biserica
          syncSeedFromBundle(deps)
          // corecturi OTA la fiecare rulare + contribuții și inventar max 1/zi (async,
          // silențioase, timeout scurt; offline = se sar instant — nimic nu blochează
          // pornirea sau proiecția)
          // Fiecare pas cu eroarea lui: înainte, un singur `.catch` la capăt făcea ca o
          // corectură care nu se putea scrie să sară peste tot restul, mesaje incluse.
          const pas = (nume: string, f: () => unknown) => Promise.resolve().then(f)
            .catch(err => debugLog(`[content] ${nume}:`, String(err)))
          // Rutina de conținut: corecturile de la autori, propunerile utilizatorului,
          // verdictele la ce a trimis deja, plus rapoartele rămase din lipsă de rețea.
          contentRoutine = async () => {
            await pas('corecturi', () => applyOtaCorrections(deps))
            // Propunerile pleacă doar din build-uri împachetate: altfel baza de lucru
            // a unui dezvoltator (mereu decalată față de seed) ar trimite „corecturi"
            // la fiecare `npm run dev`.
            await pas('propuneri', () => (app.isPackaged ? maybeSendContributions(deps) : undefined))
            await pas('inventar', () => (app.isPackaged ? maybeSendInventory(deps) : undefined))
            await pas('verdicte', () => refreshProposalDecisions(deps))
            await pas('rapoarte', () => flushReportQueue(deps))
            contentRoutineDone = true
            notifyDecisions(deps)
          }
          // Mesajele (răspunsuri, anunțuri) au ritmul lor, separat de rutina de 6 ore:
          // o slujbă ține mai puțin, deci altfel veneau practic doar la pornire. La 30
          // de minute cât aplicația e deschisă și imediat ce revine internetul.
          const verificaMesajele = () => pas('mesaje', () => refreshMessages(deps))
            .then(() => notifyDecisions(deps))
          void contentRoutine()
          void verificaMesajele()
          setInterval(() => { void verificaMesajele() }, 30 * 60 * 1000).unref?.()
          let eraOnline = net.isOnline()
          setInterval(() => {
            const acum = net.isOnline()
            if (acum && !eraOnline) void verificaMesajele()
            eraOnline = acum
          }, 60 * 1000).unref?.()
          break
        }
      }
      // Telemetrie: un ping de pornire care aduce înapoi și verdictul „mai e
      // acceptată versiunea asta?". Apoi heartbeat din 6 în 6 ore, ca hangar să
      // știe câte instalări chiar rulează, nu doar câte au existat vreodată.
      //
      // Doar din build-uri împachetate: altfel fiecare `npm run dev` de pe mașina
      // unui dezvoltator ar apărea ca o biserică activă și ar strica exact cifra
      // pe care pagina de instalări o promite ca fiind reală.
      if (app.isPackaged) {
        if (process.platform === 'win32') setTimeout(() => { void cleanupOldCert() }, 20000)
        checkForcedUpdate('launch').catch(err => debugLog('[startup] track:', String(err)))
        // La fiecare bătaie reluăm și rutina de conținut: o corectură publicată
        // sâmbătă dimineața ajunge peste tot până la amiază, fără repornire.
        startHeartbeat(hangarDeps(), async () => {
          await contentRoutine?.()
          await syncFlush?.()
        })
      } else {
        debugLog('[startup] telemetrie sărită — build nepachetat (dev)')
      }
    } catch (err) {
      debugLog('[startup] deferred seed/sync error:', String(err))
    }
  })

  updateLog('[App] Ready. Platform:', process.platform, 'Version:', app.getVersion(),
    'userData:', app.getPath('userData'))
  debugLog('[App] Displays:', screen.getAllDisplays().map(d =>
    `${d.id}(${d.bounds.width}x${d.bounds.height} "${d.label}"${d.internal ? ' intern' : ''})`).join(', '))

  // ── Settings ──────────────────────────────────────────────────────────────
  ipcMain.handle('settings:get', () => readSettings())
  ipcMain.handle('settings:set', (_e, patch: Partial<AppSettings>) => {
    const current = readSettings()
    const merged = { ...current, ...patch }
    // Mărimea textului o scriu două ferestre: Setările și proiecția (+ − / A±).
    // Fiecare trimite doar tabul ei, ca să nu calce una peste valoarea celeilalte.
    if (patch.projectionFontSizeByTab) {
      merged.projectionFontSizeByTab = { ...current.projectionFontSizeByTab, ...patch.projectionFontSizeByTab }
    }
    writeSettings(merged)
    debugLog('[Settings] Saved:', Object.keys(patch).join(', '))
    if (isWinAlive(projectionWin)) projectionWin.webContents.send('settings:changed', merged)
  })
  // Aplica LIVE marimea textului interfetei pe fereastra principala. Persistenta
  // se face separat prin settings:set (uiZoom) — aici doar zoom-ul vizibil imediat.
  ipcMain.handle('settings:set-ui-zoom', (_e, factor: number) => {
    const f = Math.max(0.5, Math.min(3, Number(factor) || 1))
    if (isWinAlive(win)) win.webContents.setZoomFactor(f)
  })

  // ── Setările într-un fișier (mutare pe alt calculator, `settingsTransfer.ts`) ──
  ipcMain.handle('settings:export', async () => {
    const zi = new Date()
    const nume = `AdventShow-setari-${String(zi.getDate()).padStart(2, '0')}-${String(zi.getMonth() + 1).padStart(2, '0')}-${zi.getFullYear()}.json`
    const ales = await dialog.showSaveDialog(win!, {
      defaultPath: path.join(app.getPath('documents'), nume),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (ales.canceled || !ales.filePath) return null
    const { fisier, imagini, imaginiLipsa } = construiesteExport(readSettings() as Record<string, unknown>, cale => {
      try { return fs.statSync(cale).size > IMAGINE_MAXIMA ? null : fs.readFileSync(cale) } catch { return null }
    }, app.getVersion())
    fs.writeFileSync(ales.filePath, JSON.stringify(fisier), 'utf-8')
    debugLog('[Setări] Salvate în fișier:', ales.filePath, `imagini=${imagini}`, `lipsă=${imaginiLipsa.length}`)
    return { fisier: path.basename(ales.filePath), imagini, imaginiLipsa: imaginiLipsa.map(c => path.basename(c)) }
  })
  ipcMain.handle('settings:import', async () => {
    const ales = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] })
    if (ales.canceled || !ales.filePaths[0]) return null
    let brut: unknown
    try { brut = JSON.parse(fs.readFileSync(ales.filePaths[0], 'utf-8')) } catch { return { eroare: 'nu-e-fisier-setari' as const } }
    // Imaginile din fișier stau în userData/fundaluri; aceeași imagine nu se dublează.
    const dir = path.join(app.getPath('userData'), 'fundaluri')
    const scrieImagine = (nume: string, date: Buffer) => {
      fs.mkdirSync(dir, { recursive: true })
      const curat = path.basename(nume).replace(/[^\p{L}\p{N}._ -]/gu, '_') || 'fundal'
      const ext = path.extname(curat), baza = curat.slice(0, curat.length - ext.length)
      for (let i = 0; ; i++) {
        const tinta = path.join(dir, i === 0 ? curat : `${baza}-${i}${ext}`)
        if (!fs.existsSync(tinta)) { fs.writeFileSync(tinta, date); return tinta }
        if (fs.readFileSync(tinta).equals(date)) return tinta
      }
    }
    try {
      const r = aplicaImport(readSettings() as Record<string, unknown>, brut, scrieImagine, cale => fs.existsSync(cale))
      const nou = r.setari as AppSettings
      writeSettings(nou)
      if (isWinAlive(projectionWin)) projectionWin.webContents.send('settings:changed', nou)
      if (isWinAlive(win) && nou.uiZoom) win.webContents.setZoomFactor(Math.max(0.5, Math.min(3, nou.uiZoom)))
      debugLog('[Setări] Încărcate din fișier:', r.grupe.join(', '), `lipsă=${r.lipsa.length}`)
      return { fisier: path.basename(ales.filePaths[0]), grupe: r.grupe, lipsa: r.lipsa, setari: nou }
    } catch (e) {
      const cod = (e as Error).message === 'versiune-noua' ? 'versiune-noua' as const : 'nu-e-fisier-setari' as const
      return { eroare: cod }
    }
  })

  // ── Acompaniament instrumental ─────────────────────────────────────────────
  // Un MP3 per imn, descărcat la cerere din hangar. Nimic de aici nu blochează
  // proiecția: fără internet, butonul rămâne gri și atât.
  const accDeps: AccompanimentDeps = {
    userDataDir: app.getPath('userData'),
    getFolder: () => readSettings().accompanimentFolder,
    log: debugLog,
  }
  let accManifest: AccompanimentManifest | null = cachedManifest(accDeps)
  let accSync: SyncFile | null = cachedSync(accDeps)
  let accStopAll = false
  // Marcajele se aduc o dată la pornire, în fundal. Dacă serverul tace, rămân
  // cele din cache; dacă nu e niciunul, sincronizarea pur si simplu nu se oferă.
  // Lista de imnuri își recitește iconițele când se schimbă ce e sincronizat.
  const accAnuntaSchimbarea = () => { if (isWinAlive(win)) win.webContents.send('accompaniment:changed') }
  setImmediate(() => {
    void refreshSync(accDeps).then(s => { accSync = s ?? accSync; accAnuntaSchimbarea() })
      .then(() => syncFlush?.())
  })

  /**
   * Marcajele salvate pleacă în hangar, în ordine. Se oprește la prima trimitere
   * care trebuie reluată (fără internet, limită, cheie căzută): următoarele ar
   * păți la fel. Un refuz definitiv (`422`, `404`) rămâne scris la imn și nu se
   * mai retrimite — omul îl vede în meniu.
   */
  let syncFlushing: Promise<{ sent: number; pending: number; needLogin: boolean }> | null = null
  const accFlush = () => {
    if (syncFlushing) return syncFlushing
    const run = (async () => {
      let sent = 0
      let needLogin = false
      for (const p of pendingLocal(accDeps)) {
        const r = await syncSubmit(hangarDeps(), {
          n: p.n, variant: '', form: p.form, marks: p.marks, raw: p.raw, at: p.at,
        })
        if (r.ok) {
          markLocalSent(accDeps, p.n, p.at, { ok: true })
          sent++
          continue
        }
        if (r.retry) { needLogin = r.login; break }
        markLocalSent(accDeps, p.n, p.at, { ok: false, error: r.error })
      }
      if (sent) debugLog('[Acompaniament] marcaje trimise în hangar:', sent)
      accAnuntaSchimbarea()
      return { sent, pending: pendingLocal(accDeps).length, needLogin }
    })()
    // Eliberarea stă în afara corpului. Fără nimic de trimis, corpul se termină
    // fără să aștepte nimic, deci ÎNAINTE de atribuire: un `finally` dinăuntru
    // golea variabila prea devreme, apoi atribuirea punea la loc o trimitere deja
    // încheiată, și nicio salvare de după nu mai pleca până la repornire.
    syncFlushing = run
    const elibereaza = () => { if (syncFlushing === run) syncFlushing = null }
    run.then(elibereaza, elibereaza)
    return run
  }
  syncFlush = accFlush

  /** Manifestul, cu o singură încercare de împrospătare dacă nu-l avem încă. */
  const accEnsureManifest = async (): Promise<AccompanimentManifest | null> => {
    if (accManifest) return accManifest
    accManifest = await refreshManifest(accDeps)
    return accManifest
  }

  ipcMain.handle('accompaniment:refresh', async () => {
    accManifest = (await refreshManifest(accDeps)) ?? accManifest
    return accompanimentStats(accDeps, accManifest)
  })

  ipcMain.handle('accompaniment:stats', async () => {
    await accEnsureManifest()
    return accompanimentStats(accDeps, accManifest)
  })

  /**
   * Starea acompaniamentului pentru iconițele din listă: ce există pe server, ce e
   * pe disc și ce are marcaje de sincronizare (de la autori sau puse cu mâna).
   */
  ipcMain.handle('accompaniment:states', async () => {
    const m = await accEnsureManifest()
    const marcate = new Set([...Object.keys(accSync?.h ?? {}), ...Object.keys(localMarks(accDeps).h)])
    const warn: Record<number, SyncWarning> = {}
    for (const [k, w] of Object.entries(accSync?.w ?? {})) {
      if (Number.isFinite(Number(k)) && (w?.kind === 'short' || w?.kind === 'long')) warn[Number(k)] = w
    }
    return {
      available: m ? m.items.map(i => i.n) : [],
      present: presentNumbers(accDeps, m),
      synced: [...marcate].map(Number).filter(n => Number.isFinite(n)),
      warn,
    }
  })


  /**
   * Calea locală a acompaniamentului unui imn, descărcându-l dacă lipsește.
   * Întoarce null când nu există fișier pentru imnul acela sau nu e internet —
   * apelantul afișează butonul gri, nu o eroare.
   */
  ipcMain.handle('accompaniment:ensure', async (_e, numar: number) => {
    const m = await accEnsureManifest()
    const item = findItem(m, Number(numar))
    if (!m || !item) return null
    const cale = await downloadOne(accDeps, m, item, (n, procent) => {
      if (isWinAlive(win)) win.webContents.send('accompaniment:progress', n, procent)
    })
    return cale ? { path: cale, ms: item.ms, bytes: item.bytes } : null
  })

  /** Doar interogare, fără descărcare — ca UI-ul să știe ce arată pe buton. */
  ipcMain.handle('accompaniment:info', async (_e, numar: number) => {
    const m = await accEnsureManifest()
    const item = findItem(m, Number(numar))
    if (!m || !item) return null
    const cale = localPath(accDeps, item)
    let local = false
    try {
      local = fs.statSync(cale).size === item.bytes
    } catch {
      local = false
    }
    return { n: item.n, ms: item.ms, bytes: item.bytes, local, path: local ? cale : null }
  })

  ipcMain.handle('accompaniment:download-all', async () => {
    const m = await accEnsureManifest()
    if (!m) return { ok: 0, esuate: 0, oprit: true }
    accStopAll = false
    const rez = await downloadMissing(
      accDeps, m,
      (facute, total, numar, procent) => {
        if (isWinAlive(win)) {
          win.webContents.send('accompaniment:bulk', facute, total, numar, procent)
        }
      },
      () => accStopAll,
      // Cât e proiecția pe ecran, descărcarea așteaptă: internetul bisericii e
      // al serviciului în desfășurare, nu al unei descărcări care poate aștepta.
      () => isWinAlive(projectionWin),
    )
    if (isWinAlive(win)) win.webContents.send('accompaniment:bulk-done', rez)
    accAnuntaSchimbarea()
    return rez
  })

  ipcMain.handle('accompaniment:stop-all', () => {
    accStopAll = true
  })

  ipcMain.handle('accompaniment:remove-all', async () => {
    const sterse = removeAllAccompaniment(accDeps)
    await accEnsureManifest()
    accAnuntaSchimbarea()
    return { sterse, stats: accompanimentStats(accDeps, accManifest) }
  })

  ipcMain.handle('accompaniment:folder', () => accompanimentDir(accDeps))

  /**
   * Marcajele imnului, cu forma pentru care s-au făcut și problema înregistrării.
   * Alegerea între cele făcute aici și cele publicate: `syncFor`.
   */
  ipcMain.handle('accompaniment:sync', (_e, numar: number) =>
    syncFor(localMarks(accDeps), accSync, syncChangedAt(accDeps), Number(numar)))

  ipcMain.handle('accompaniment:marks', (_e, numar: number) =>
    syncFor(localMarks(accDeps), accSync, syncChangedAt(accDeps), Number(numar))?.marks ?? null)

  /**
   * Scrie marcajele făcute cu mâna. `null` = șterge-le, revino la feed. Salvarea
   * pleacă apoi singură în hangar, dacă omul a intrat ca marcator.
   */
  ipcMain.handle('accompaniment:set-marks', (_e, numar: number, marks: SyncMark[] | null,
    extra?: { form?: string | null; raw?: number[] }) => {
    const n = setLocalMarks(accDeps, Number(numar), marks, extra ?? {})
    debugLog('[Acompaniament] marcaje locale pentru', numar, marks ? marks.length : 0,
      '— imnuri marcate cu mâna:', n)
    accAnuntaSchimbarea()
    void accFlush()
    return n
  })

  // ── Marcatorii: parola comună, trimiterea, lista de lucru ──
  ipcMain.handle('sync:login', async (_e, password: string) => {
    const r = await syncLogin(hangarDeps(), String(password ?? ''))
    if (r.ok) void accFlush()
    return r
  })
  ipcMain.handle('sync:logout', () => { syncLogout(hangarDeps()) })
  ipcMain.handle('sync:status', () => {
    const k = syncKeyValid(hangarDeps())
    const f = localMarks(accDeps)
    const refuzate = Object.entries(f.m ?? {})
      .filter(([, i]) => i.error).map(([n, i]) => ({ n: Number(n), error: String(i.error) }))
    const trimise = Object.entries(f.m ?? {}).filter(([, i]) => i.sent).map(([n]) => Number(n))
    return {
      loggedIn: !!k, expires: k?.expires ?? 0,
      pending: pendingLocal(accDeps).map(p => p.n), sent: trimise, refused: refuzate,
    }
  })
  ipcMain.handle('sync:flush', () => accFlush())
  ipcMain.handle('sync:work', () => syncWork(hangarDeps()))
  ipcMain.handle('sync:takeover', (_e, numar: number, ms: number) => {
    // Ca telemetria: doar din aplicația împachetată, ca testele de pe mașina
    // dezvoltatorului să nu umfle numărătoarea preluărilor.
    if (!app.isPackaged) return
    void trackTakeover(hangarDeps(), Number(numar), Number(ms)).catch(() => { /* tăcere */ })
  })

  /** Tot ce s-a marcat cu mâna, ca fișier de trimis mai departe. */
  ipcMain.handle('accompaniment:export-marks', async (_e, catre: string) => {
    const f = localMarks(accDeps)
    fs.writeFileSync(catre, JSON.stringify(f, null, 2), 'utf-8')
    return Object.keys(f.h).length
  })

  ipcMain.handle('accompaniment:refresh-marks', async () => {
    accSync = (await refreshSync(accDeps)) ?? accSync
    accAnuntaSchimbarea()
    return accSync ? Object.keys(accSync.h).length : 0
  })

  /**
   * Octeții fișierului, pentru un Blob în renderer.
   *
   * NU servim audio prin `localfile://`: elementele media cer cereri parțiale
   * (Range), iar handler-ul acelui protocol trece cererea mai departe către
   * `file://`, care le ignoră. Fundalurile merg pe acolo fiindcă imaginile se
   * încarcă dintr-o bucată; sunetul nu. Un fișier are 1–9 MB, deci copia e
   * ieftină și, spre deosebire de protocol, merge de fiecare dată.
   */
  ipcMain.handle('accompaniment:bytes', async (_e, numar: number) => {
    const m = await accEnsureManifest()
    const item = findItem(m, Number(numar))
    if (!m || !item) return null
    const cale = localPath(accDeps, item)
    try {
      if (fs.statSync(cale).size !== item.bytes) return null
      return fs.readFileSync(cale)
    } catch {
      return null
    }
  })

  // ── Prezentări (Realtime) + șabloane ───────────────────────────────────────
  const userTemplatesDir = () => path.join(app.getPath('userData'), 'templates')
  const resourceTemplatesDir = () => [
    path.join(process.resourcesPath ?? '', 'templates'),
    path.join(process.env.APP_ROOT!, 'templates'),
  ].find(p => fs.existsSync(p)) ?? ''

  ipcMain.handle('presentation:parse', async (_e, filePath: string) => {
    try {
      // imaginile (fundal + poze) din PPTX se extrag într-un cache persistent
      const cacheDir = path.join(app.getPath('userData'), 'pres-cache')
      const { presentation, summary } = await parsePresentationFile(filePath, cacheDir)
      return { ok: true, data: presentation, summary }
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : 'Nu am putut citi prezentarea.' }
    }
  })
  ipcMain.handle('presentation:pick-file', async () => {
    if (!win) return undefined
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: dlgLabel('Prezentări PowerPoint', 'PowerPoint Presentations'), extensions: ['ppt', 'pptx'] }],
    })
    return result.canceled ? undefined : result.filePaths[0]
  })
  ipcMain.handle('templates:list', () => listTemplates(userTemplatesDir()))
  ipcMain.handle('templates:load', (_e, file: string) => loadTemplate(userTemplatesDir(), file))
  ipcMain.handle('templates:save', (_e, name: string, data: Presentation, file?: string) =>
    saveTemplate(userTemplatesDir(), name, data, file))
  ipcMain.handle('templates:delete', (_e, file: string) => deleteTemplate(userTemplatesDir(), file))
  ipcMain.handle('templates:reorder', (_e, files: string[]) => reorderTemplates(userTemplatesDir(), files))
  ipcMain.handle('templates:reset-builtin', (_e, file: string) =>
    resetBuiltinTemplate(resourceTemplatesDir(), userTemplatesDir(), file))

  // parsare PPT ca IMN, fără inserare — pentru fluxul „importă → editează → salvează"
  ipcMain.handle('import:parse-hymn', async (_e, filePath: string) => {
    try {
      return { ok: true, data: await parsePresentationToHymn(filePath) }
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : 'Nu am putut citi fișierul.' }
    }
  })

  // ── Registrul instalărilor + recuperare parolă ─────────────────────────────
  // trimis imediat după configurarea inițială / completarea datelor (idempotent)
  ipcMain.handle('registry:submit', () => maybeSendRegistration(registryDeps()))
  // parolă uitată: trimite cererea (cu codul de deblocare inclus, doar către
  // autori) și întoarce codul de CERERE pe care utilizatorul îl comunică telefonic
  ipcMain.handle('registry:unlock-request', (_e, phone: string) =>
    sendUnlockRequest(registryDeps(), phone))
  // verifică codul dictat; la succes parola veche se șterge — renderer-ul
  // deschide imediat dialogul de setare a parolei noi
  const deblocheaza = (code: string, cum: string) => {
    const ok = verifyUnlockCode(registryDeps(), code)
    if (ok) {
      const s = readSettings()
      delete s.adminPasswordHash
      writeSettings(s)
      debugLog(`[Registry] parola de administrare a fost resetată (${cum})`)
    }
    return ok
  }
  ipcMain.handle('registry:unlock-verify', (_e, code: string) => deblocheaza(code, 'cod dictat'))
  // Cererea încă valabilă, ca fereastra s-o regăsească la redeschidere.
  ipcMain.handle('registry:unlock-pending', () => pendingUnlock(registryDeps()))
  // Fereastra întreabă des cât e deschisă: au aprobat autorii deblocarea în hangar?
  ipcMain.handle('registry:unlock-check', async () => {
    await refreshMessages(hangarDeps()).catch(() => { /* offline: rămâne codul dictat */ })
    const cod = takeUnlockGrant(hangarDeps())
    const ok = cod ? deblocheaza(cod, 'aprobată din hangar') : false
    if (ok) trackUnlockDone(hangarDeps()).catch(() => { /* hangarul o închide și de mână */ })
    return ok
  })

  // ── Parola de administrare: hash-ul se face aici, nu în renderer ───────────
  ipcMain.handle('admin:password-set', async (_e, pw: string) => {
    const s = readSettings()
    s.adminPasswordHash = await hashAdminPassword(String(pw ?? ''))
    writeSettings(s)
    return s.adminPasswordHash
  })
  ipcMain.handle('admin:password-check', async (_e, pw: string) => {
    const stored = readSettings().adminPasswordHash
    if (!stored) return true
    const r = await checkAdminPassword(String(pw ?? ''), stored)
    if (r.upgrade) {
      const s = readSettings()
      s.adminPasswordHash = r.upgrade
      writeSettings(s)
      debugLog('[Admin] parola din formatul vechi a fost salvată ca scrypt')
    }
    return r.ok
  })

  // ── Ce s-a hotărât cu propunerile utilizatorului ───────────────────────────
  const withContribDeps = <T>(fn: (d: ContribDeps) => T, fallback: T): T => {
    const sp = [
      path.join(process.resourcesPath ?? '', 'hymns.db'),
      path.join(process.env.APP_ROOT!, 'public', 'hymns.db'),
    ].find(p => fs.existsSync(p))
    return sp ? fn(contribDeps(sp)) : fallback
  }

  ipcMain.handle('contrib:decisions', () => withContribDeps(listPendingDecisions, []))
  ipcMain.handle('contrib:notices', () =>
    contentRoutineDone ? withContribDeps(takeDecisionNotices, []) : [])
  // Imnuri despre care avem ceva de spus: varianta oficială mai nouă pe care n-am
  // pus-o peste a lor, sau varianta lor pe care am înlocuit-o pentru că textul
  // oficial era greșit.
  ipcMain.handle('contrib:hymn-states', () => withContribDeps(listHymnStates, []))
  ipcMain.handle('contrib:apply-hymn-state',
    (_e, key: string, alegere: 'adopta-oficial' | 'pastreaza-al-meu' | 'pune-la-loc-al-meu') =>
      withContribDeps(d => applyHymnState(d, key, alegere), { ok: false, error: 'Baza oficială lipsește.' }))
  ipcMain.handle('contrib:resolve-decision', (_e, hash: string) =>
    withContribDeps(d => resolveDecision(d, hash), { ok: false, error: 'Baza oficială lipsește.' }))
  // Verificare la cerere (butonul din Setări), fără să aștepte următorul heartbeat.
  ipcMain.handle('contrib:refresh-decisions', async () => {
    await withContribDeps(d => refreshProposalDecisions(d), Promise.resolve(0))
    return withContribDeps(d => listPendingDecisions(d).length, 0)
  })

  // status contribuții pentru panoul Setări (câte modificări așteaptă / trimise)
  ipcMain.handle('contrib:status', () => {
    const sp = seedDbPathOrNull()
    if (!sp) return { pending: 0, sent: 0 }
    return getContributionStatus(contribDeps(sp))
  })

  // ── Screen / display info ─────────────────────────────────────────────────
  ipcMain.handle('shell:open-external', (_e, url: string) => {
    shell.openExternal(url)
  })

  // ── Ecranele: alegerea proiecției, etichetele bisericii, identificarea ─────
  const listaEcranelor = () => {
    const s = readSettings()
    const primary = screen.getPrimaryDisplay()
    const ecrane = screen.getAllDisplays()
    const ales = s.projectionDisplay ? gaseste(s.projectionDisplay, ecrane)
      : s.projectionDisplayId != null ? ecrane.find(d => d.id === s.projectionDisplayId) : undefined
    const st = [...ecrane].sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y)
    return {
      ecrane: st.map(d => {
        const e = descrie(d)
        return {
          id: d.id,
          nume: e.label,
          eticheta: etichetaEcranului(d, s),
          isPrimary: d.id === primary.id,
          internal: e.internal,
          width: e.w,
          height: e.h,
          ales: ales?.id === d.id,
          geaman: areGeaman(d, ecrane),
        }
      }),
      // ecranul ales nu e conectat acum: Setările îl arată ca ales, „neconectat”
      alesLipsa: s.projectionDisplay && !ales ? numeEcranAles(s) : null,
    }
  }
  ipcMain.handle('screen:get-displays', () => listaEcranelor())

  ipcMain.handle('screen:choose', (_e, id: number) => {
    const d = screen.getAllDisplays().find(x => x.id === id)
    if (!d) return listaEcranelor()
    const s = readSettings()
    s.projectionDisplay = descrie(d)
    s.projectionDisplayId = d.id
    writeSettings(s)
    debugLog('[Ecrane] ecranul de proiecție ales:', d.id, `(${d.label || 'fără nume'})`)
    urmaresteEcranul()
    return listaEcranelor()
  })

  ipcMain.handle('screen:set-label', (_e, id: number, eticheta: string) => {
    const ecrane = screen.getAllDisplays()
    const d = ecrane.find(x => x.id === id)
    if (!d) return listaEcranelor()
    const s = readSettings()
    const text = String(eticheta ?? '').trim().slice(0, 40)
    const restul = (s.displayLabels ?? []).filter(l => gaseste(l.ecran, ecrane)?.id !== d.id)
    s.displayLabels = text ? [...restul, { ecran: descrie(d), eticheta: text }] : restul
    writeSettings(s)
    return listaEcranelor()
  })

  // „Arată etichetele”: 3 secunde, pe fiecare monitor, mare, numele lui.
  ipcMain.handle('screen:identify', () => {
    const s = readSettings()
    const ecrane = screen.getAllDisplays()
    const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
    for (const d of ecrane) {
      const e = descrie(d)
      const titlu = etichetaEcranului(d, s) || e.label || 'Ecran fără nume'
      const detalii = [e.label, `${e.w}×${e.h}`, areGeaman(d, ecrane) ? 'identic cu alt ecran' : '']
        .filter(Boolean).join(' · ')
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        html,body{margin:0;height:100%;background:rgba(10,10,30,.88);color:#fff;font-family:system-ui,sans-serif;
        display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
        h1{font-size:9vw;margin:0 4vw;line-height:1.1}p{font-size:2.6vw;opacity:.7;margin-top:2vh}
        </style></head><body><h1>${esc(titlu)}</h1><p>${esc(detalii)}</p></body></html>`
      const w = new BrowserWindow({
        ...d.bounds, frame: false, transparent: true, alwaysOnTop: true, focusable: false,
        skipTaskbar: true, resizable: false, movable: false, show: false, hasShadow: false,
      })
      w.setAlwaysOnTop(true, 'screen-saver')
      w.setIgnoreMouseEvents(true)
      w.once('ready-to-show', () => { if (!w.isDestroyed()) w.showInactive() })
      void w.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
      setTimeout(() => { if (!w.isDestroyed()) w.destroy() }, 3000)
    }
  })

  // ── Category CRUD ─────────────────────────────────────────────────────────
  ipcMain.handle('db:get-categories', () => getCategories())
  ipcMain.handle('db:create-category', (_e, name: string) => createCategory(name))
  ipcMain.handle('db:update-category', (_e, id: number, name: string) => updateCategory(id, name))
  ipcMain.handle('db:delete-category', (_e, id: number) => deleteCategory(id))

  // ── Hymn read/search ──────────────────────────────────────────────────────
  ipcMain.handle('db:get-all-hymns', (_e, categoryId?: number) => getAllHymns(categoryId))
  ipcMain.handle('db:get-hymn', (_e, number: string) => getHymnByNumber(number))
  ipcMain.handle('db:search-hymns', (_e, query: string, categoryId?: number) =>
    searchHymns(query, categoryId))
  ipcMain.handle('db:get-all-hymns-with-snippets', (_e, categoryId?: number) =>
    getAllHymnsWithSnippets(categoryId))
  ipcMain.handle('db:search-hymns-content', (_e, query: string, categoryId?: number) =>
    searchHymnsContent(query, categoryId))
  ipcMain.handle('db:get-hymn-with-sections', (_e, id: number) => {
    debugLog('[DB] getHymnWithSections id:', id)
    return getHymnWithSections(id)
  })
  ipcMain.handle('db:create-hymn-with-sections', (_e, payload: {
    number: string;
    title: string;
    categoryId?: number;
    sections: { type: 'strofa' | 'refren'; text: string }[];
  }) => createHymnWithSections(payload))
  ipcMain.handle('db:next-hymn-number', () => nextHymnNumber())
  ipcMain.handle('db:hymn-on-number', (_e, number: string, categoryId: number | null, excludeId?: number) =>
    hymnOnNumber(number, categoryId, excludeId))

  // ── Hymn CRUD ─────────────────────────────────────────────────────────────
  ipcMain.handle('hymn:update', (_e, id: number, number: string, title: string) =>
    updateHymn(id, number, title))
  ipcMain.handle('hymn:set-category', (_e, id: number, categoryId?: number) =>
    updateHymnCategory(id, categoryId))
  ipcMain.handle('hymn:delete', (_e, id: number) => deleteHymn(id))
  ipcMain.handle('hymn:update-with-sections', (_e, id: number, payload: {
    number: string;
    title: string;
    sections: { type: 'strofa' | 'refren'; text: string }[];
  }) => updateHymnWithSections(id, payload))
  ipcMain.handle('db:clear-all', () => clearAllData())
  ipcMain.handle('db:export-json-backup', (_e, destPath: string) => {
    const backup = exportJsonBackup()
    fs.writeFileSync(destPath, JSON.stringify(backup, null, 2), 'utf-8')
    return {
      categories: backup.categories.length,
      hymns: backup.hymns.length,
      sections: backup.hymn_sections.length,
    }
  })
  ipcMain.handle('db:import-json-backup', (_e, filePath: string) => {
    const raw = fs.readFileSync(filePath, 'utf-8')
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw new Error('Fișier JSON invalid.')
    }
    const rezumat = importJsonBackup(parsed)
    // Backup-urile vechi au imnurile proprii puse în colecții devenite oficiale, iar
    // colecțiile livrate de noi pot lipsi cu totul. Le așezăm la loc imediat.
    const seed = seedDbPathOrNull()
    if (seed) {
      const curatat = tidyCollectionsAfterRestore(seed)
      if (curatat.mutate > 0 || curatat.colectii > 0) {
        debugLog(`[restaurare] ${curatat.colectii} colecții refăcute, ${curatat.mutate} imnuri proprii mutate`)
      }
    }
    return rezumat
  })

  // ── Section CRUD ──────────────────────────────────────────────────────────
  ipcMain.handle('section:add', (_e, hymnId: number, type: 'strofa' | 'refren', text: string) =>
    addSection(hymnId, type, text))
  ipcMain.handle('section:update', (_e, id: number, type: 'strofa' | 'refren', text: string) =>
    updateSection(id, type, text))
  ipcMain.handle('section:delete', (_e, id: number) => deleteSection(id))
  ipcMain.handle('section:reorder',
    (_e, sections: { id: number; order_index: number }[]) => reorderSections(sections))

  // ── Import ────────────────────────────────────────────────────────────────
  // Imnuri aduse din PowerPoint și încă necitite de om
  ipcMain.handle('db:hymns-to-review', () => listHymnsToReview())
  ipcMain.handle('db:count-to-review', () => countHymnsToReview())
  ipcMain.handle('db:mark-reviewed', (_e, id: number) => markHymnReviewed(id))

  ipcMain.handle('db:import-presentations', async (_e, dirPath: string, categoryId?: number) => {
    try { return await importPresentationDirectory(dirPath, categoryId) }
    catch (err) {
      return { success: 0, failed: 0, errors: [errMsg(err) ?? 'Unknown error'] }
    }
  })
  ipcMain.handle('db:import-presentation-files', async (_e, filePaths: string[], categoryId?: number) => {
    try { return await importPresentationFiles(filePaths, categoryId) }
    catch (err) {
      return { success: 0, failed: 0, errors: [errMsg(err) ?? 'Unknown error'] }
    }
  })

  // ── Dialogs ───────────────────────────────────────────────────────────────
  ipcMain.handle('dialog:select-folder', async () => {
    const result = await dialog.showOpenDialog(win!, { properties: ['openDirectory'] })
    if (result.canceled) return undefined
    return result.filePaths[0]
  })

  ipcMain.handle('dialog:select-presentation-files', async () => {
    const result = await dialog.showOpenDialog(win!, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'PowerPoint', extensions: ['ppt', 'pptx'] }],
    })
    if (result.canceled) return undefined
    return result.filePaths
  })

  ipcMain.handle('dialog:save-file', async (_e, defaultName: string) => {
    const result = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    })
    if (result.canceled) return undefined
    return result.filePath
  })

  ipcMain.handle('dialog:save-json-file', async (_e, defaultName: string) => {
    const result = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (result.canceled) return undefined
    return result.filePath
  })

  ipcMain.handle('dialog:select-json-file', async () => {
    const result = await dialog.showOpenDialog(win!, {
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (result.canceled) return undefined
    return result.filePaths[0]
  })

  ipcMain.handle('dialog:pick-media', async (_e, mediaType: 'image' | 'video') => {
    const filters = mediaType === 'image'
      ? [
          { name: dlgLabel('Imagini', 'Images'), extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'avif'] },
          { name: dlgLabel('Toate fișierele', 'All Files'), extensions: ['*'] },
        ]
      : [
          { name: dlgLabel('Videoclipuri', 'Videos'), extensions: ['mp4', 'm4v', 'webm', 'mov', 'mkv', 'avi', 'wmv', 'flv', 'ogg', 'ogv', 'mpg', 'mpeg', 'ts', 'm2ts', 'mts', '3gp', 'divx', 'vob'] },
          { name: dlgLabel('Toate fișierele', 'All Files'), extensions: ['*'] },
        ]
    const result = await dialog.showOpenDialog(win!, {
      properties: ['openFile'],
      filters,
    })
    if (result.canceled) return undefined
    return result.filePaths[0]
  })

  ipcMain.handle('db:export', async (_e, destPath: string) => {
    const userDbPath = path.join(app.getPath('userData'), 'hymns.db')
    fs.copyFileSync(userDbPath, destPath)
  })

  // ── Projection ────────────────────────────────────────────────────────────

  ipcMain.handle('projection:open', async (_e, sections: ProjSection[], hymnTitle: string, hymnNumber: string, startIndex?: number, contentType?: ProjContentType, bibleRef?: string) => {
    debugLog('[Projection] Open request:', hymnTitle, hymnNumber, 'sections:', sections.length, 'type:', contentType)
    const idx = typeof startIndex === 'number' ? startIndex : 0
    projState = { sections, currentIndex: idx, hymnTitle, hymnNumber, contentType, bibleRef }
    // isWinAlive — la deschide/închide/deschide rapid, instanța poate fi distrusă
    // dar încă ne-null-ificată (race cu evenimentul 'closed')
    if (isWinAlive(projectionWin)) {
      // ascunsă cât își așteaptă ecranul: focus() ar scoate-o peste operator
      if (!asteptEcranul) projectionWin.focus()
      // Already open & ready: send immediately
      sendSlideToProjection(idx)
      // Tastatura rămâne la operator, ca la crearea ferestrei: altfel, după un ceas
      // sau un anunț, numărul imnului următor se tasta în fereastra de proiecție.
      setTimeout(() => win?.focus(), 200)
    } else {
      createProjectionWindow()
      // Wait for the projection renderer to fully mount
      await waitForProjectionReady()
      sendSlideToProjection(idx)
    }
  })

  ipcMain.handle('projection:navigate', (_e, _sections: ProjSection[], index: number, _hymnTitle: string, _hymnNumber: string, contentType?: ProjContentType, bibleRef?: string) => {
    // proiecția a murit între timp → UI-ul credea că navighează în gol; îl anunțăm
    if (!projState || !isWinAlive(projectionWin)) {
      if (isWinAlive(win)) win.webContents.send('projection:closed')
      return
    }
    if (contentType) projState.contentType = contentType
    if (bibleRef) projState.bibleRef = bibleRef
    const minIndex = projState.contentType === 'bible' ? 0 : -1
    const clamped = Math.max(minIndex, Math.min(index, projState.sections.length - 1))
    sendSlideToProjection(clamped)
  })

  ipcMain.handle('projection:update-hymn', (_e, sections: ProjSection[], hymnTitle: string, hymnNumber: string, startIndex?: number, contentType?: ProjContentType, bibleRef?: string) => {
    const idx = typeof startIndex === 'number' ? startIndex : 0
    // bibleRef se păstrează DOAR pentru conținut biblic — altfel referința veche
    // putea pâlpâi pe primul slide al imnului următor
    projState = {
      sections, currentIndex: idx, hymnTitle, hymnNumber,
      contentType,
      bibleRef: contentType === 'bible' ? bibleRef : undefined,
    }
    sendSlideToProjection(idx)
  })

  // ── Special full-screen modes: timer / clock / free text ──────────────────
  // Same lifecycle as video: ensure the projection window exists + is ready, then
  // push the payload. The projection renderer takes over rendering. We don't tick
  // here — the renderer computes time from the timestamps in the payload.
  const showSpecial = async (channel: 'projection:timer' | 'projection:text', data: unknown) => {
    projState = null  // leave hymn/bible mode so returning to a slide re-pushes cleanly
    if (!isWinAlive(projectionWin)) {
      createProjectionWindow()
      await waitForProjectionReady()
    } else if (!asteptEcranul) {
      projectionWin.focus()
    }
    if (isWinAlive(projectionWin)) projectionWin.webContents.send(channel, data)
    setTimeout(() => win?.focus(), 200)
  }
  ipcMain.handle('projection:show-timer', async (_e, data) => { await showSpecial('projection:timer', data) })
  ipcMain.handle('projection:show-text', async (_e, data) => { await showSpecial('projection:text', data) })

  // Actualizare LIVE pentru textul deja proiectat: canal PUR de date — fără creare
  // de fereastră, fără focus. showSpecial fura focusul de pe câmpul de text la
  // fiecare propagare (focus proiecție → 200ms → focus înapoi), ceea ce înghițea
  // tastele în timpul scrisului. Dacă proiecția nu (mai) există, nu facem nimic.
  ipcMain.handle('projection:update-text', (_e, data) => {
    if (isWinAlive(projectionWin)) projectionWin.webContents.send('projection:text', data)
  })
  // La fel pentru ceas: titlul sau mesajul de final scrise cât rulează ajung live.
  ipcMain.handle('projection:update-timer', (_e, data) => {
    if (isWinAlive(projectionWin)) projectionWin.webContents.send('projection:timer', data)
  })

  ipcMain.handle('projection:key-request', (_e, action: 'prev' | 'next' | 'close' | 'zoom-in' | 'zoom-out' | 'zoom-reset' | 'zoom-keep' | 'zoom-default') => {
    if (action === 'close') { if (isWinAlive(projectionWin)) projectionWin.close(); return }
    if (action.startsWith('zoom-')) {
      if (isWinAlive(projectionWin)) projectionWin.webContents.send('projection:zoom', action)
      return
    }
    if (!projState) return
    const minIndex = projState.contentType === 'bible' ? 0 : -1  // Bible has no title slide
    const newIndex = action === 'next'
      ? Math.min(projState.currentIndex + 1, projState.sections.length - 1)
      : Math.max(projState.currentIndex - 1, minIndex)
    // Trimiterea de sub verset vine gata scrisă din fereastra principală. Navigarea
    // pornită de aici o lăsa pe versetul vechi; versetele sunt consecutive, deci
    // numărul se mută cu același pas ca slide-ul.
    const ref = projState.contentType === 'bible' ? projState.bibleRef?.match(/^(.*:)(\d+)$/) : null
    if (ref) projState.bibleRef = ref[1] + (parseInt(ref[2], 10) + newIndex - projState.currentIndex)
    sendSlideToProjection(newIndex)
    // Navigarea de aici e a operatorului (taste apăsate în fereastra de proiecție),
    // nu a avansului automat: fereastra principală trebuie să știe că a preluat
    // comanda, altfel avansul automat l-ar împinge înapoi pe strofa lui.
    if (isWinAlive(win)) win.webContents.send('projection:operator-nav', { currentIndex: newIndex })
  })

  // Fereastra de proiecție raportează mărimea textului (baza + ajustarea) → bara de control
  ipcMain.handle('projection:zoom-report', (_e, stare: unknown) => {
    if (isWinAlive(win)) win.webContents.send('projection:zoom-level', stare)
  })

  // Projection renderer signals it has mounted and IPC listeners are registered
  ipcMain.on('projection:renderer-ready', () => {
    debugLog('[projection:renderer-ready] Renderer is ready!')
    if (projectionReadyResolve) {
      projectionReadyResolve()
    }
  })

  ipcMain.handle('projection:close', () => {
    if (isWinAlive(projectionWin)) projectionWin.close()
    projectionWin = null
    projState = null
  })

  // ── Bible ───────────────────────────────────────────────────────────────────
  ipcMain.handle('bible:get-books', (_e, translation?: string) => getBibleBooks(translation))
  ipcMain.handle('bible:get-chapters', (_e, bookId: number) => getBibleChapters(bookId))
  ipcMain.handle('bible:get-verses', (_e, bookId: number, chapter: number) =>
    getBibleVerses(bookId, chapter))
  ipcMain.handle('bible:search', (_e, query: string, bookId?: number, chapter?: number, translation?: string) =>
    searchBible(query, bookId, chapter, translation))
  ipcMain.handle('bible:get-verse-range',
    (_e, bookId: number, chapter: number, startVerse: number, endVerse: number) =>
      getBibleVerseRange(bookId, chapter, startVerse, endVerse))
  ipcMain.handle('bible:has-data', () => hasBibleData())
  ipcMain.handle('bible:get-translations', () => getBibleTranslations())

  // ── Update (electron-updater) ─────────────────────────────────────────────
  ipcMain.handle('update:check', async () => {
    if (!updatesSupported()) {
      debugLog('[Update] check skipped — not packaged (dev mode)')
      return { available: false }
    }
    try {
      wireAutoUpdater()
      const result = await autoUpdater.checkForUpdates()
      const latest = result?.updateInfo?.version ?? null
      const current = app.getVersion()
      const available = isWorthOffering(latest)
      debugLog(`[Update] check: current=${current} latest=${latest} available=${available}`)
      // Nota publică din hangar a versiunii noi, arătată în banner înainte de instalare.
      // Lista completă, pe versiuni, vine abia cu aplicația nouă (CHANGELOG-ul din ea).
      const rn = result?.updateInfo?.releaseNotes
      const notes = (typeof rn === 'string' ? rn
        : Array.isArray(rn) ? rn.map(n => n.note ?? '').filter(Boolean).join('\n\n') : '')
        .replace(/<[^>]+>/g, '').trim()
      return { available, version: latest ?? undefined, notes: notes || undefined }
    } catch (err) {
      debugLog('[Update] check failed:', errMsg(err) ?? String(err))
      return { available: false }
    }
  })
  ipcMain.handle('update:download', async () => {
    if (!updatesSupported()) return
    try {
      wireAutoUpdater()
      await autoUpdater.downloadUpdate()
    } catch (err) {
      debugLog('[Update] download failed:', errMsg(err) ?? String(err))
      if (isWinAlive(win)) win.webContents.send('update:error', errMsg(err) ?? 'Descărcarea a eșuat')
    }
  })
  // Un click pe „Instalează" în timpul serviciului închidea proiecția din sală.
  // Instalarea așteaptă oprirea ei, ca la actualizările obligatorii.
  ipcMain.handle('update:install', () => {
    if (isWinAlive(projectionWin)) {
      if (!installAfterProjection) {
        installAfterProjection = true
        projectionWin.once('closed', () => {
          setTimeout(() => { installAfterProjection = false; performQuitAndInstall() }, 3000)
        })
      }
      return { amanat: true }
    }
    performQuitAndInstall()
    return { amanat: false }
  })

  // Canalul de actualizare: „stable" pentru toată lumea, „beta" pentru cine vrea
  // să încerce înainte. Se aplică imediat, fără repornire.
  ipcMain.handle('update:get-channel', () => updateChannel(hangarDeps()))
  ipcMain.handle('update:set-channel', (_e, channel: 'stable' | 'beta') => {
    const value = channel === 'beta' ? 'beta' : 'stable'
    const inainte = updateChannel(hangarDeps())
    // Ieșirea din beta e singurul moment în care o coborâre de versiune e legitimă:
    // versiunea de test poate fi mai nouă decât cea stabilă. Marcajul se consumă la
    // prima instalare reușită.
    const pendingDowngrade = inainte === 'beta' && value === 'stable' ? true : undefined
    writeSettings({ ...readSettings(), updateChannel: value, pendingDowngrade })
    if (updaterWired) applyUpdateChannel()
    debugLog('[Update] canal schimbat în', value)
    return value
  })
  // Starea update-ului obligatoriu, pentru interfața care nu poate fi închisă.
  ipcMain.handle('update:forced-state', () => forcedUpdate)
  ipcMain.handle('update:download-page', () => HANGAR_DOWNLOAD_URL)

  // ── Feedback (bug / sugestie) ──────────────────────────────────────────────
  ipcMain.handle('feedback:send', async (_e, payload: {
    kind: 'bug' | 'suggestion'
    subject: string
    body: string
    severity?: 'low' | 'medium' | 'high' | 'critical'
    contact?: string
    attachLog?: boolean
  }) => {
    const report: ReportPayload = {
      kind: payload.kind === 'suggestion' ? 'suggestion' : 'bug',
      subject: (payload.subject || '').slice(0, 200),
      body: payload.body || '',
      severity: payload.kind === 'bug' ? (payload.severity ?? 'medium') : undefined,
      contact: payload.contact || undefined,
      fields: {
        biserica: (readSettings().churchName || '').trim() || '(necompletat)',
        localitatea: (readSettings().churchCity || '').trim() || '(necompletat)',
      },
    }
    if (payload.attachLog) {
      const tail = readLogTail(200)
      if (tail) { report.log = tail; report.log_name = 'adventshow-debug.log' }
    }
    // Mesaj scris de om chiar acum: nu-l punem în coadă pe tăcute, îi spunem ce
    // s-a întâmplat ca să nu-și piardă textul.
    const res = await sendReport(hangarDeps(), report, false)
    // Mesajul nou apare imediat în „Mesajele mele", fără să aștepte următoarea verificare.
    if (res.ok) refreshMessages(hangarDeps()).catch(() => { /* apare la următoarea verificare */ })
    return res.ok
      ? { ok: true as const }
      : { ok: false as const, reason: res.reason, message: res.message }
  })
  // Ce a rămas de trimis din lipsă de internet (afișat în Setări).
  ipcMain.handle('feedback:pending', () => pendingReportCount(hangarDeps()))
  // Identitatea instalării, arătată în Setări → Despre: după ea se caută calculatorul în hangar.
  ipcMain.handle('app:install-id', () => installId(hangarDeps()))
  // Ce a trimis instalarea și ce i-au răspuns autorii.
  ipcMain.handle('feedback:messages', () => listMessages(hangarDeps()))
  ipcMain.handle('feedback:unread-replies', () => unreadReplyCount(hangarDeps()))
  ipcMain.handle('feedback:mark-read', (_e, ids: number[]) => {
    markRepliesRead(hangarDeps(), Array.isArray(ids) ? ids.map(Number) : [])
  })
  // Anunțurile generale de la autori (caseta de sub colecții).
  ipcMain.handle('feedback:announcements', () => listAnnouncements(hangarDeps()))
  ipcMain.handle('feedback:announcement-shown', (_e, id: number, seconds: number) => {
    addAnnouncementShown(hangarDeps(), Number(id), Number(seconds))
  })
  ipcMain.handle('feedback:announcement-read', async (_e, id: number) => {
    await markAnnouncementRead(hangarDeps(), Number(id)).catch(() => { /* confirmarea e best-effort */ })
  })
  ipcMain.handle('feedback:retry-pending', async () => {
    await flushReportQueue(hangarDeps())
    return pendingReportCount(hangarDeps())
  })
  // Ce anume se atașează, ca utilizatorul să poată vedea înainte să trimită.
  ipcMain.handle('feedback:log-preview', () => readLogTail(200))

  ipcMain.handle('update:open-log', () => {
    const logPath = getLogPath()
    if (fs.existsSync(logPath)) {
      shell.openPath(logPath)
    } else {
      shell.openPath(app.getPath('userData'))
    }
  })

  // ── Video ───────────────────────────────────────────────────────────────────
  ipcMain.handle('video:pick-file', async () => {
    if (!win) return undefined
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [
        { name: dlgLabel('Videoclipuri', 'Videos'), extensions: ['mp4', 'm4v', 'webm', 'mov', 'mkv', 'avi', 'wmv', 'flv', 'ogg', 'ogv', 'mpg', 'mpeg', 'ts', 'm2ts', 'mts', '3gp', 'divx', 'vob'] },
        { name: dlgLabel('Toate fișierele', 'All Files'), extensions: ['*'] },
      ],
    })
    if (result.canceled) return undefined
    return result.filePaths[0]
  })

  // Prepare video (convert if needed) without opening projection
  ipcMain.handle('video:prepare', async (_e, filePath: string) => {
    debugLog('[video:prepare] Preparing file:', filePath)
    try {
      const { servePath, converted } = await prepareVideoForPlayback(filePath)
      const videoUrl = pathToFileURL(servePath).href
      debugLog('[video:prepare] Prepared URL:', videoUrl, 'converted:', converted)
      return { url: videoUrl, name: path.basename(filePath), converted }
    } catch (err) {
      debugLog('[video:prepare] Failed:', errMsg(err))
      win?.webContents.send('video:converting', false)
      return { error: errMsg(err) ?? 'Conversia video a eșuat' }
    }
  })

  // Open projection and start playback
  ipcMain.handle('video:start-playback', async (_e, url: string, name: string) => {
    // Fix cached broken file:// URLs from older versions (file://C:%5C... → file:///C:/...)
    if (url.startsWith('file://') && !url.startsWith('file:///')) {
      try {
        const decoded = decodeURIComponent(url.replace('file://', ''))
        url = pathToFileURL(decoded).href
        debugLog('[video:start-playback] Fixed legacy URL →', url.substring(0, 100))
      } catch { /* keep original */ }
    }
    debugLog('[video:start-playback] Starting playback:', url.substring(0, 100), 'name:', name)
    if (!isWinAlive(projectionWin)) {
      debugLog('[video:start-playback] Creating projection window...')
      createProjectionWindow()
    }
    // Wait for the projection renderer to signal it's ready (React mounted, IPC listeners registered)
    debugLog('[video:start-playback] Waiting for projection renderer ready...')
    await waitForProjectionReady()
    debugLog('[video:start-playback] Projection ready! Sending video:load + video:play')
    if (isWinAlive(projectionWin)) projectionWin.webContents.send('video:load', url, name)
    // Small delay for the <video> element to mount after state change
    setTimeout(() => { if (isWinAlive(projectionWin)) projectionWin.webContents.send('video:play') }, 200)
  })

  // Legacy load (kept for backward compat)
  ipcMain.handle('video:load', async (_e, filePath: string) => {
    debugLog('[video:load] Loading file:', filePath)
    let servePath = filePath
    let converted = false
    try {
      const prep = await prepareVideoForPlayback(filePath)
      servePath = prep.servePath
      converted = prep.converted
    } catch (err) {
      win?.webContents.send('video:converting', false)
      return { error: errMsg(err) ?? 'Conversia video a eșuat' }
    }
    const videoUrl = pathToFileURL(servePath).href
    if (!isWinAlive(projectionWin)) createProjectionWindow()
    const sendVideo = () => {
      if (isWinAlive(projectionWin)) projectionWin.webContents.send('video:load', videoUrl, path.basename(filePath))
    }
    if (isWinAlive(projectionWin) && projectionWin.webContents.isLoading()) {
      projectionWin.webContents.once('did-finish-load', sendVideo)
    } else {
      setTimeout(sendVideo, 300)
    }
    return { url: videoUrl, name: path.basename(filePath), converted }
  })

  ipcMain.handle('video:play', () => {
    debugLog('[video:play] Sending play to projection')
    if (isWinAlive(projectionWin)) projectionWin.webContents.send('video:play')
  })
  ipcMain.handle('video:pause', () => {
    debugLog('[video:pause] Sending pause to projection')
    if (isWinAlive(projectionWin)) projectionWin.webContents.send('video:pause')
  })
  ipcMain.handle('video:stop', () => {
    debugLog('[video:stop] Sending stop to projection')
    if (isWinAlive(projectionWin)) {
      projectionWin.webContents.send('video:stop')
      // Close the projection window so it doesn't stay as a black screen
      setTimeout(() => {
        if (isWinAlive(projectionWin)) {
          projectionWin.close()
        }
      }, 300)
    }
  })
  ipcMain.handle('video:seek', (_e, time: number) => { if (isWinAlive(projectionWin)) projectionWin.webContents.send('video:seek', time) })
  ipcMain.handle('video:volume', (_e, vol: number) => { if (isWinAlive(projectionWin)) projectionWin.webContents.send('video:volume', vol) })

  // Legacy load-url (kept for backward compat)
  ipcMain.handle('video:load-url', (_e, url: string) => {
    debugLog('[video:load-url] Loading URL:', url.substring(0, 120) + '...')
    if (!isWinAlive(projectionWin)) createProjectionWindow()
    const sendVideo = () => {
      if (isWinAlive(projectionWin)) projectionWin.webContents.send('video:load', url, 'YouTube')
    }
    if (isWinAlive(projectionWin) && projectionWin.webContents.isLoading()) {
      projectionWin.webContents.once('did-finish-load', sendVideo)
    } else {
      setTimeout(sendVideo, 300)
    }
    return { url, name: 'YouTube' }
  })

  // ── yt-dlp ──────────────────────────────────────────────────────────────────
  ipcMain.handle('ytdlp:is-installed', () => {
    const installed = isYtDlpInstalled()
    debugLog('[ytdlp:is-installed]', installed, 'path:', getYtDlpPath())
    return installed
  })
  ipcMain.handle('ytdlp:install', async () => {
    debugLog('[ytdlp:install] Starting download...')
    const result = await downloadYtDlp()
    debugLog('[ytdlp:install] Result:', result)
    return result
  })
  ipcMain.handle('ytdlp:version', () => getYtDlpVersion())

  // Starea uneltei de descărcare, ca să apară în avertismente lângă restul.
  //
  // Vechimea se judecă după data din versiune — yt-dlp se numerotează „2026.07.14" —
  // nu întrebând GitHub la fiecare pornire. YouTube schimbă des felul în care servește
  // filmele, iar o unealtă veche de câteva luni pică exact în timpul programului.
  ipcMain.handle('ytdlp:health', async () => {
    if (!isYtDlpInstalled()) return { installed: false, version: '', staleDays: 0 }
    const version = await getYtDlpVersion()
    const m = /^(\d{4})\.(\d{2})\.(\d{2})/.exec(version.trim())
    if (!m) return { installed: true, version, staleDays: 0 }
    const lansat = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    const zile = Math.floor((Date.now() - lansat) / 86400000)
    return { installed: true, version: version.trim(), staleDays: Math.max(0, zile) }
  })
  ipcMain.handle('ytdlp:update', () => updateYtDlp())
  ipcMain.handle('ytdlp:get-stream-url', async (_e, videoUrl: string) => {
    debugLog('[ytdlp:get-stream-url] URL:', videoUrl)
    if (!isYtDlpInstalled()) {
      debugLog('[ytdlp:get-stream-url] yt-dlp not installed, auto-installing...')
      const dl = await downloadYtDlp()
      debugLog('[ytdlp:get-stream-url] Install result:', dl)
      if (!dl.success) return { url: '', error: 'Nu s-a putut instala yt-dlp: ' + (dl.error ?? '') }
    }
    const result = await getYouTubeStreamUrl(videoUrl)
    debugLog('[ytdlp:get-stream-url] Result:', { url: result.url ? result.url.substring(0, 80) + '...' : '', error: result.error })
    return result
  })

  // ── YouTube Playlist ────────────────────────────────────────────────────────
  ipcMain.handle('youtube:get-playlist', () => {
    // Clipurile adăugate înainte de versiunea asta se completează după pornire, nu în timpul ei.
    scheduleVideoInfo(15000)
    return readYouTubePlaylist().map(e => ({ ...e, thumbUrl: videoThumbUrl(e) }))
  })

  ipcMain.handle('youtube:add', async (_e, url: string, userTitle?: string, audioOnly?: boolean) => {
    debugLog('[youtube:add] URL:', url, 'title:', userTitle)
    if (!isYtDlpInstalled()) {
      debugLog('[youtube:add] yt-dlp not installed, auto-installing...')
      const dl = await downloadYtDlp()
      if (!dl.success) return { error: 'Nu s-a putut instala yt-dlp: ' + (dl.error ?? '') }
    }
    ensureYouTubeDir()
    const id = Date.now().toString()

    // Get title
    let title = userTitle || ''
    if (!title) {
      try {
        title = await getYouTubeTitle(url)
      } catch {
        title = 'YouTube video'
      }
    }

    const entry: YouTubeEntry = {
      id,
      url,
      title,
      fileName: '',
      status: 'downloading',
      addedAt: new Date().toISOString(),
      ...(audioOnly ? { audioOnly: true } : {}),
    }

    const playlist = readYouTubePlaylist()
    playlist.push(entry)
    writeYouTubePlaylist(playlist)

    // Start download in background
    startYouTubeDownload(entry)

    return { entry }
  })

  ipcMain.handle('youtube:update-title', (_e, id: string, title: string) => {
    const playlist = readYouTubePlaylist()
    const idx = playlist.findIndex(e => e.id === id)
    if (idx !== -1) {
      playlist[idx].title = title
      writeYouTubePlaylist(playlist)
    }
  })

  ipcMain.handle('youtube:remove', (_e, id: string) => {
    debugLog('[youtube:remove] Removing entry:', id)
    const playlist = readYouTubePlaylist()
    deleteVideoThumb(playlist.find(e => e.id === id)?.thumbFile)
    const filtered = playlist.filter(e => e.id !== id)
    writeYouTubePlaylist(filtered)
  })

  ipcMain.handle('youtube:delete', (_e, id: string) => {
    debugLog('[youtube:delete] Deleting entry + file:', id)
    const playlist = readYouTubePlaylist()
    const entry = playlist.find(e => e.id === id)
    if (entry?.fileName) {
      const filePath = path.join(getYouTubeDir(), entry.fileName)
      try { fs.unlinkSync(filePath) } catch { /* ignore */ }
    }
    deleteVideoThumb(entry?.thumbFile)
    writeYouTubePlaylist(playlist.filter(e => e.id !== id))
  })

  ipcMain.handle('youtube:reorder', (_e, orderedIds: string[]) => {
    const playlist = readYouTubePlaylist()
    const map = new Map(playlist.map(e => [e.id, e]))
    const reordered = orderedIds.map(id => map.get(id)).filter(Boolean) as YouTubeEntry[]
    // Add any entries that weren't in orderedIds (safety)
    for (const e of playlist) {
      if (!orderedIds.includes(e.id)) reordered.push(e)
    }
    writeYouTubePlaylist(reordered)
  })

  ipcMain.handle('youtube:retry-download', (_e, id: string) => {
    debugLog('[youtube:retry-download] Retrying:', id)
    const playlist = readYouTubePlaylist()
    const idx = playlist.findIndex(e => e.id === id)
    if (idx === -1) return
    playlist[idx].status = 'downloading'
    playlist[idx].error = undefined
    writeYouTubePlaylist(playlist)
    startYouTubeDownload(playlist[idx])
  })

  ipcMain.handle('youtube:get-download-folder', () => {
    return getYouTubeDir()
  })

  ipcMain.handle('playlist:get-file-path', (_e, id: string) => {
    const playlist = readYouTubePlaylist()
    const entry = playlist.find(e => e.id === id)
    if (!entry) return null
    if (entry.localUrl) {
      // localfile:///path → /path
      const raw = entry.localUrl.replace(/^localfile:\/\//, '')
      return decodeURIComponent(raw)
    }
    if (entry.fileName) {
      return path.join(getYouTubeDir(), entry.fileName)
    }
    return null
  })

  ipcMain.handle('playlist:reveal-in-folder', (_e, filePath: string) => {
    if (filePath && fs.existsSync(filePath)) {
      shell.showItemInFolder(filePath)
    }
  })

  ipcMain.handle('playlist:add-local', (_e, url: string, name: string) => {
    const playlist = readYouTubePlaylist()
    const entry: YouTubeEntry = {
      id: Date.now().toString(),
      url: '',  // local file, no remote URL
      title: name,
      fileName: '',  // not in youtube dir, url serves directly
      status: 'ready',
      addedAt: new Date().toISOString(),
      localUrl: url,
    }
    playlist.push(entry)
    writeYouTubePlaylist(playlist)
    scheduleVideoInfo(0)
    return { entry: { ...entry, localUrl: url } }
  })

  ipcMain.handle('playlist:get-file-url', (_e, id: string) => {
    const playlist = readYouTubePlaylist()
    const entry = playlist.find(e => e.id === id)
    if (!entry) return { error: 'Intrarea nu a fost găsită' }
    // Local file: has localUrl — verifică existența pe disc (fișier mutat/șters
    // = altfel ecran negru tăcut în sală)
    if (entry.localUrl) {
      let localPath: string | null = null
      try { localPath = entry.localUrl.startsWith('file:') ? fileURLToPath(entry.localUrl) : entry.localUrl } catch { localPath = null }
      if (localPath && !fs.existsSync(localPath)) return { error: 'Fișierul nu mai există pe disc' }
      return { url: entry.localUrl, name: entry.title }
    }
    // YouTube downloaded file
    if (!entry.fileName) return { error: 'Fișierul nu este disponibil' }
    let filePath = path.join(getYouTubeDir(), entry.fileName)
    // If stored file doesn't exist, try to find a better match (e.g. merged .mp4 vs audio-only .m4a)
    if (!fs.existsSync(filePath)) {
      const audioOnly = ['.m4a', '.opus', '.ogg', '.aac', '.mp3']
      const files = fs.readdirSync(getYouTubeDir()).filter(f => f.startsWith(entry.id + '.'))
      const better =
        files.find(f => f === entry.id + '.mp4') ||
        files.find(f => f.endsWith('.mp4')) ||
        files.find(f => f.endsWith('.webm') || f.endsWith('.mkv')) ||
        files.find(f => !audioOnly.some(ext => f.endsWith(ext))) ||
        files[0]
      if (better) {
        filePath = path.join(getYouTubeDir(), better)
        // Update playlist entry for future lookups
        const pl = readYouTubePlaylist()
        const pi = pl.findIndex(e => e.id === entry.id)
        if (pi !== -1) { pl[pi].fileName = better; writeYouTubePlaylist(pl) }
      }
    }
    if (!fs.existsSync(filePath)) return { error: 'Fișierul nu mai există pe disc' }
    const fileUrl = pathToFileURL(filePath).href
    return { url: fileUrl, name: entry.title }
  })

  ipcMain.handle('youtube:get-file-url', (_e, id: string) => {
    const playlist = readYouTubePlaylist()
    const entry = playlist.find(e => e.id === id)
    if (!entry?.fileName) return { error: 'Fișierul nu este disponibil' }
    const filePath = path.join(getYouTubeDir(), entry.fileName)
    if (!fs.existsSync(filePath)) return { error: 'Fișierul nu mai există pe disc' }
    const url = pathToFileURL(filePath).href
    return { url, name: entry.title }
  })

  // Relay video status from projection window to main window
  ipcMain.on('video:status-from-projection', (_e, data) => {
    win?.webContents.send('video:status', data)
  })

  // Relay video PLAYBACK error from projection (fișier corupt/decodare eșuată) →
  // fereastra principală, ca operatorul să vadă de ce nu apare nimic în sală
  ipcMain.on('video:error-from-projection', (_e, msg: string) => {
    win?.webContents.send('video:error', msg)
  })

  screen.on('display-removed', (_e, d) => { ecranDeconectat(d); urmaresteEcranulCurand() })
  screen.on('display-added', () => urmaresteEcranulCurand())
  screen.on('display-metrics-changed', () => urmaresteEcranulCurand())

  // Setările de dinainte de 1.8.3 țin ecranul doar după numărul dat de sistem. Cât
  // timp numărul încă arată ecranul ales, îl păstrăm și după el însuși.
  {
    const s = readSettings()
    const vechi = !s.projectionDisplay && s.projectionDisplayId != null
      ? screen.getAllDisplays().find(d => d.id === s.projectionDisplayId) : undefined
    if (vechi) {
      s.projectionDisplay = descrie(vechi)
      writeSettings(s)
      debugLog('[Ecrane] ecranul ales, păstrat și după nume:', vechi.id, `(${vechi.label || 'fără nume'})`)
    }
  }

  createWindow()
})
