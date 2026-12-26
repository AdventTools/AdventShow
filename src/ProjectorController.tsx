import { ChevronLeft, ChevronRight, CloudDownload, ListMusic, Loader, Monitor, MonitorOff, Music, Play, SkipBack, SkipForward, Square, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  accDownloadLabel, accPlayOnlyTitle, accPlayOnlyVisible, accReadyLabel, accStateLabel, accStateText,
  accTitle, accWarnText,
} from './accompaniment-ui';
import type { MarimeProiectie, SyncWarning } from './vite-env';
import { etichetaSectiunii, useT } from './i18n';
import { keyAction } from './projectionKeys';

/** Secțiune de previzualizare — la Biblie `type` e 'verse' și `label` vine deja calculat („v. 5"). */
interface PreviewSection {
  text: string;
  type: string;
  label?: string;
  continuare?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Projector Controller
// Shows in the MAIN window when a projection is active.
// ─────────────────────────────────────────────────────────────────────────────

/** Iconițele de acompaniament au mărimea celor din lista de imnuri, ca să se recunoască. */
const ICON_ACC = 'w-[18px] h-[18px] flex-shrink-0';

/** Starea acompaniamentului, condusă din App (elementul <audio> stă acolo). */
export interface AccompanimentControl {
  playing: boolean;
  loading: boolean;
  /** Secunde rămase din piesă. */
  remaining: number;
  /** Fișierul nu e încă pe disc — butonul arată mărimea, nu ♪. */
  needsDownload: boolean;
  sizeMb: number;
  /** Gol când nu e nimic de spus. Se arată sub controale, fără dialog. */
  error?: string;
  /** Avansul automat merge ACUM. */
  sync?: boolean;
  /** Imnul pregătit ARE marcaje — se știe înainte de apăsare, nu după. */
  hasMarks?: boolean;
  /**
   * Apăsarea va porni și muzica, nu doar descărca. Fișierul e pe disc, sau
   * imnul e pe ecran și n-are cine apăsa a doua oară. Butonul își scrie
   * eticheta din asta: ce scrie pe el e ce se întâmplă.
   */
  willPlay?: boolean;
  /**
   * Imnul pregătit e chiar cel de pe ecran. Altfel apăsarea îl pune întâi pe
   * ecran și abia apoi pornește acompaniamentul.
   */
  onScreen?: boolean;
  /**
   * Cât cântă: 'auto' = merge singur; 'preluat' = operatorul a navigat, avansul s-a
   * oprit; 'doar' = doar muzica, strofele au fost de la început ale operatorului.
   */
  autoState?: 'auto' | 'preluat' | 'doar' | null;
  /** Înregistrarea nu se potrivește cu textul; se arată înainte de apăsare. */
  warn?: SyncWarning | null;
  onToggle: () => void;
  /** Pornește sunetul fără avans automat și fără să deschidă proiecția. */
  onPlayOnly?: () => void;
}

interface ProjectorControllerProps {
  sections: PreviewSection[];
  hymnTitle: string;
  hymnNumber: string;
  /** 'bible' ascunde prescurtarea cărții din antet și etichetează versetele, nu strofele. */
  contentType?: 'hymn' | 'bible';
  onClose: () => void;
  onNavigate: (index: number) => void;
  videoActive: boolean;
  /** null când imnul curent n-are acompaniament în manifest. */
  accompaniment?: AccompanimentControl | null;
  /**
   * Mărimea textului pe proiecție: baza din Setări și ajustarea de acum. O ține App,
   * nu bara: bara dispare cât e un imn „pregătit" și ar reporni de la zero.
   */
  marime: MarimeProiectie | null;
  /**
   * Slide-ul de pe ecran (-1 = titlul). Îl ține App: bara apare abia după ce
   * proiecția a pornit, deci una proprie ar începe mereu de la titlu și prima
   * săgeată ar sări la începutul imnului sau al capitolului.
   */
  currentIndex: number;
}

function mmss(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Mărimea obișnuită (1.2 în Setări) se arată ca 100%: „90%” din „120%” nu spune nimic omului. */
const MARIME_OBISNUITA = 1.2;
const procentMarime = (v: number) => Math.round((v / MARIME_OBISNUITA) * 100);

export function ProjectorController({ sections, hymnTitle, hymnNumber, contentType = 'hymn', onClose, onNavigate, videoActive, accompaniment, marime, currentIndex }: ProjectorControllerProps) {
  const t = useT();

  const efectiva = marime ? Math.min(Math.max(marime.baza + marime.ajustare, 0.6), 3) : null;
  const zoomPercent = efectiva === null ? null : procentMarime(efectiva);
  const ajustata = !!marime && marime.ajustare !== 0;
  const bazaSchimbata = !!marime && Math.abs(marime.baza - MARIME_OBISNUITA) > 0.001;
  const [zoomToast, setZoomToast] = useState(false);
  const zoomToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zoomPrevRef = useRef(zoomPercent);

  // La Biblie nu există „slide de titlu" (ca la imnuri) — minimul e primul verset, nu -1.
  const navigate = useCallback(async (index: number) => {
    const minIdx = contentType === 'bible' ? 0 : -1;
    const clamped = Math.max(minIdx, Math.min(index, sections.length - 1));
    currentIndexRef.current = clamped;
    onNavigate(clamped);
  }, [sections, onNavigate, contentType]);

  // Keep a ref that's always in sync so the keyboard handler never captures a stale index
  const currentIndexRef = useRef(currentIndex);
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);

  // Suspendă navigarea imnurilor cât timp rulează un video (Space/săgeți controlează video-ul).
  const videoActiveRef = useRef(false);
  useEffect(() => { videoActiveRef.current = videoActive; }, [videoActive]);

  // Keyboard prev/next — capture phase, single stable registration (no currentIndex dep)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const inTextField =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

      // When in a text field, skip arrow handling (global handler manages Escape)
      if (inTextField) return;

      // Meniul de sincronizare are tastele lui: Space și săgețile de acolo nu mută
      // strofa de pe ecran. Doar el — cu Setările deschise, telecomanda trebuie să
      // schimbe strofele în continuare.
      if (document.querySelector('.admin-sync')) return;

      // Cât timp rulează un video, nu naviga imnul — altfel Space/săgeata trimite un slide peste video.
      if (videoActiveRef.current) return;

      // Telecomenzile trimit fie săgeți (orice pereche), fie PageUp/PageDown: toate
      // schimbă strofa. Mărimea textului e pe + și −, inclusiv de pe tastatura numerică.
      const tasta = keyAction(e);
      if (tasta === 'next') {
        e.preventDefault();
        navigate(currentIndexRef.current + 1);
      } else if (tasta === 'prev') {
        e.preventDefault();
        navigate(currentIndexRef.current - 1);
      } else if (tasta === 'zoom-in' || tasta === 'zoom-out') {
        e.preventDefault();
        window.electron.projection.sendKeyRequest(tasta);
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
    // navigate is a stable useCallback — intentionally no currentIndex dep
  }, [navigate]);

  // Un scurt toast „Text: NNN%" la fiecare schimbare de mărime — nu la montare,
  // unde valoarea doar e cea de dinainte.
  useEffect(() => {
    if (zoomPercent !== null && zoomPrevRef.current !== null && zoomPercent !== zoomPrevRef.current) {
      setZoomToast(true);
      if (zoomToastTimer.current) clearTimeout(zoomToastTimer.current);
      zoomToastTimer.current = setTimeout(() => setZoomToast(false), 2000);
    }
    zoomPrevRef.current = zoomPercent;
  }, [zoomPercent]);
  useEffect(() => () => {
    if (zoomToastTimer.current) clearTimeout(zoomToastTimer.current);
  }, []);

  // Antetul „numărul. titlu" e specific imnurilor — la Biblie titlul (,,Geneza 19") e de-ajuns.
  const titleLine = contentType === 'hymn' ? `${hymnNumber}. ${hymnTitle}` : hymnTitle;

  const current = sections[currentIndex];
  const prev = sections[currentIndex - 1];
  const next = sections[currentIndex + 1];

  // Eticheta vine deja calculată din previzualizare („Strofa 3", „Refren", „v. 5"), tradusă doar la afișare
  const sectionLabel = (s: PreviewSection) => (s.label ? etichetaSectiunii(s.label) : s.type === 'refren' ? t('Refren') : '');

  // Etichetă scurtă pentru butonul de salt: „R" refren, numărul strofei, sau doar cifra versetului
  const dotLabel = (s: PreviewSection) => {
    if (s.type === 'refren') return s.continuare ? 'R…' : 'R';
    return (s.label ?? '').replace(/^v\.\s*/, '').replace(/^Strofa\s*/, '').replace(' (continuare)', '…');
  };

  return (
    <div className="flex-shrink-0 border-t border-fg/10 bg-[var(--bg-controller)] select-none">

      {/* Header bar */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-fg/5">
        <Monitor className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
        <div className="flex items-center gap-2 min-w-0">
          {contentType === 'hymn' && (
            <span className="text-xs font-black text-primary tabular-nums">{hymnNumber}.</span>
          )}
          <span className="text-xs text-fg/60 font-semibold truncate">{hymnTitle}</span>
        </div>
        <span className="text-[10px] text-fg/20 ml-1">
          {currentIndex === -1 ? t('Titlu') : `${currentIndex + 1} / ${sections.length}`}
        </span>
        <div className="ml-auto flex items-center gap-1">
          {/* Acompaniament — o singură apăsare, sau tasta A. Cât cântă, arată
              timpul RĂMAS: operatorul vrea să știe cât mai are, nu cât a trecut. */}
          {accompaniment && (
            <>
              <button
                onClick={accompaniment.onToggle}
                className={`mr-1 flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold transition-all ${
                  accompaniment.playing
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/30 text-emerald-300'
                    : accompaniment.hasMarks && !accompaniment.needsDownload && !accompaniment.loading
                      ? 'bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-400/35 text-indigo-300'
                      : 'bg-fg/5 hover:bg-fg/10 border-fg/10 text-fg/70 hover:text-fg'
                }`}
                title={accTitle(accompaniment)}
              >
                {accompaniment.loading ? (
                  <>
                    <Loader className={`${ICON_ACC} animate-spin`} strokeWidth={2.5} />
                    {accompaniment.willPlay ? t('Se descarcă acompaniamentul… · nu porni') : t('Se descarcă acompaniamentul…')}
                  </>
                ) : accompaniment.playing ? (
                  <>
                    <Square className={ICON_ACC} strokeWidth={2.5} />
                    <span className="tabular-nums">{mmss(accompaniment.remaining)}</span>
                  </>
                ) : accompaniment.needsDownload ? (
                  <>
                    <CloudDownload className={ICON_ACC} strokeWidth={2.5} />
                    {accDownloadLabel(accompaniment)}
                    {' '}{accompaniment.sizeMb.toFixed(1)} MB
                  </>
                ) : (
                  <>
                    {!accompaniment.onScreen && <Play className={ICON_ACC} strokeWidth={2.5} />}
                    {accompaniment.hasMarks
                      ? <ListMusic className={ICON_ACC} strokeWidth={2.5} />
                      : <Music className={ICON_ACC} strokeWidth={2.5} />}
                    {accReadyLabel(accompaniment)}
                  </>
                )}
              </button>
              {accPlayOnlyVisible(accompaniment) && (
                <button
                  onClick={accompaniment.onPlayOnly}
                  className="mr-1 flex items-center gap-1.5 px-2 py-1 rounded-lg border border-fg/10 bg-fg/5 hover:bg-fg/10 text-xs text-fg/60 hover:text-fg transition-all"
                  title={accPlayOnlyTitle(accompaniment)}
                >
                  <Music className={ICON_ACC} strokeWidth={2.5} /> {t('Doar acompaniamentul')}
                </button>
              )}
            </>
          )}

          {/* Mărimea textului — A− [nivel] A+. Procentul e față de mărimea obișnuită
              (100%); portocaliu = ajustat acum, clic = înapoi la mărimea din Setări. */}
          <div className={`relative flex items-center gap-0.5 rounded-lg border p-0.5 mr-1 ${
            ajustata ? 'bg-amber-500/15 border-amber-400/40' : 'bg-fg/5 border-fg/10'
          }`} title={t('Mărimea textului pe proiecție')}>
            <button
              onClick={() => window.electron.projection.sendKeyRequest('zoom-out')}
              className="w-7 h-6 flex items-center justify-center rounded-md text-fg/60 hover:text-fg hover:bg-fg/10 transition-all text-xs font-bold"
              title={t('Micșorează textul (−)')}
            >
              A−
            </button>
            <button
              onClick={() => window.electron.projection.sendKeyRequest('zoom-reset')}
              className={`min-w-[2.75rem] h-6 px-1 flex items-center justify-center rounded-md text-[11px] font-bold tabular-nums hover:bg-fg/10 transition-all ${
                ajustata ? 'text-amber-300' : 'text-fg/75 hover:text-fg'
              }`}
              title={ajustata ? t('Înapoi la mărimea din Setări') : t('Mărimea textului, față de cea obișnuită')}
            >
              {zoomPercent ?? '—'}%
            </button>
            <button
              onClick={() => window.electron.projection.sendKeyRequest('zoom-in')}
              className="w-7 h-6 flex items-center justify-center rounded-md text-fg/60 hover:text-fg hover:bg-fg/10 transition-all text-sm font-bold"
              title={t('Mărește textul (+)')}
            >
              A+
            </button>
            <div
              className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-1 rounded-md bg-black/85 border border-white/15 text-[11px] font-semibold text-white shadow-lg pointer-events-none transition-opacity duration-300"
              style={{ opacity: zoomToast ? 1 : 0 }}
            >
              {t('Text: {pct}%', { pct: zoomPercent ?? '—' })}
            </div>
          </div>
          <kbd className="text-[9px] text-fg/20 bg-fg/5 border border-fg/10 rounded px-1.5 py-0.5">
            {t('Săgeți, Space: navigare · + −: font')}{accompaniment ? t(' · A: acompaniament') : ''}
          </kbd>
          <button
            onClick={onClose}
            className="ml-3 flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-semibold transition-all"
            title={t('Oprește proiecția (Esc)')}
          >
            <MonitorOff className="w-3 h-3" /> {t('Oprește')}
          </button>
        </div>
      </div>

      {/* Regimul, cu litere mari: cât merge singur, operatorul trebuie să știe
          că n-are ce face. Iar în clipa în care atinge o săgeată, indicatorul
          verde DISPARE — altfel ar minți exact când contează mai mult. */}
      {accompaniment?.autoState === 'auto' && (
        <div className="flex items-center gap-3 px-4 py-2.5 bg-emerald-500/20 border-b border-emerald-400/30">
          <span className="text-sm font-black tracking-widest text-emerald-300">{accStateLabel('auto')}</span>
          <span className="text-xs text-emerald-100/90">{accStateText('auto')}</span>
        </div>
      )}
      {accompaniment?.autoState === 'preluat' && (
        <div className="flex items-center gap-3 px-4 py-2.5 bg-amber-500/20 border-b border-amber-400/30">
          <span className="text-sm font-black tracking-widest text-amber-300">{accStateLabel('preluat')}</span>
          <span className="text-xs text-amber-100/90">{accStateText('preluat')}</span>
        </div>
      )}
      {accompaniment?.autoState === 'doar' && (
        <div className="flex items-center gap-3 px-4 py-2.5 bg-sky-500/15 border-b border-sky-400/25">
          <span className="text-sm font-black tracking-widest text-sky-300">{accStateLabel('doar')}</span>
          <span className="text-xs text-sky-100/90">{accStateText('doar')}</span>
        </div>
      )}
      {/* Mărimea textului, când nu e cea obișnuită: ajustarea de acum (portocaliu) și
          baza schimbată în Setări (albastru), fiecare cu drumul ei înapoi. Fără rândul
          ăsta, o mărime schimbată din greșeală rămânea nevăzută luni întregi. */}
      {marime && (ajustata || bazaSchimbata) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-1.5 border-b border-fg/5 text-xs">
          {ajustata && (
            <span className="flex items-center gap-2 text-amber-200/90">
              <span className="font-bold text-amber-300 tabular-nums">{t('Text {pct}%', { pct: zoomPercent ?? '—' })}</span>
              {marime.tab === 'imnuri' ? t('doar pentru acest imn') : t('până la închiderea proiecției')}
              <button
                onClick={() => window.electron.projection.sendKeyRequest('zoom-reset')}
                className="px-2 py-0.5 rounded-md border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 font-semibold transition-all"
              >
                {t('Înapoi la {pct}%', { pct: procentMarime(marime.baza) })}
              </button>
              {marime.propune && (
                <button
                  onClick={() => window.electron.projection.sendKeyRequest('zoom-keep')}
                  className="px-2 py-0.5 rounded-md border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 font-semibold transition-all"
                  title={t('Ultimele imnuri au fost ajustate la fel. Mărimea devine cea din Setări, pentru toate imnurile.')}
                >
                  {t('Păstrează {pct}% pentru toate imnurile', { pct: zoomPercent ?? '—' })}
                </button>
              )}
            </span>
          )}
          {bazaSchimbata && (
            <span className="flex items-center gap-2 text-sky-200/90">
              {t(marime.tab === 'imnuri' ? 'Mărimea obișnuită la Imnuri e {pct}% (din Setări)' : 'Mărimea obișnuită la Biblie e {pct}% (din Setări)',
                { pct: procentMarime(marime.baza) })}
              <button
                onClick={() => window.electron.projection.sendKeyRequest('zoom-default')}
                className="px-2 py-0.5 rounded-md border border-sky-400/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 font-semibold transition-all"
                title={t('Pune mărimea obișnuită înapoi la 100%, pentru totdeauna.')}
              >
                {t('Pune 100%')}
              </button>
            </span>
          )}
        </div>
      )}
      {/* Problema înregistrării se vede înainte și în timpul cântării: la un imn
          unde pianul se oprește mai devreme, operatorul trebuie să știe dinainte. */}
      {accompaniment?.warn && (
        <div className="flex items-center gap-2 px-4 py-1.5 bg-amber-500/10 border-b border-amber-400/20">
          <TriangleAlert className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
          <span className="text-xs text-amber-100/90">{accWarnText(accompaniment.warn)}</span>
        </div>
      )}

      {/* Slides preview row */}
      <div className="flex items-stretch gap-0 px-0 py-0">

        {/* Prev section preview */}
        <button
          onClick={() => navigate(currentIndex - 1)}
          disabled={currentIndex === -1}
          className="flex items-center gap-2 px-4 py-3 text-left transition-all hover:bg-fg/3 disabled:opacity-20 disabled:cursor-not-allowed flex-shrink-0 w-48 border-r border-fg/5"
          title={t('Anterior (←)')}
        >
          <ChevronLeft className="w-4 h-4 text-fg/20 flex-shrink-0" />
          {currentIndex === 0 ? (
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider mb-0.5 text-primary/50">{t('Titlu')}</div>
              <div className="text-xs text-fg/25 truncate leading-snug">{titleLine}</div>
            </div>
          ) : prev ? (
            <div className="min-w-0">
              <div className={`text-[9px] font-bold uppercase tracking-wider mb-0.5 ${prev.type === 'refren' ? 'text-amber-400/50' : 'text-fg/20'}`}>
                {sectionLabel(prev)}
              </div>
              <div className="text-xs text-fg/25 truncate leading-snug">
                {prev.text.split('\n')[0]}
              </div>
            </div>
          ) : (
            <SkipBack className="w-3 h-3 text-fg/10" />
          )}
        </button>

        {/* Current section — main focus */}
        <div className="flex-1 px-6 py-3 bg-fg/3 border-r border-fg/5">
          {currentIndex === -1 ? (
            <>
              <div className="text-[10px] font-bold uppercase tracking-widest mb-1 text-primary/70">{t('Titlu')}</div>
              <div className="text-sm text-fg/80 leading-relaxed font-medium">
                {contentType === 'hymn' && <span className="text-primary font-black">{hymnNumber}.</span>}{contentType === 'hymn' ? ' ' : ''}{hymnTitle}
              </div>
            </>
          ) : current ? (
            <>
              <div className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${current.type === 'refren' ? 'text-amber-400' : 'text-primary/70'}`}>
                {sectionLabel(current)}
              </div>
              <div className="text-sm text-fg/80 leading-relaxed line-clamp-3 whitespace-pre-line font-medium">
                {current.text}
              </div>
            </>
          ) : null}
        </div>

        {/* Next section preview */}
        <button
          onClick={() => navigate(currentIndex + 1)}
          disabled={currentIndex === sections.length - 1}
          className="flex items-center gap-2 px-4 py-3 text-left transition-all hover:bg-fg/3 disabled:opacity-20 disabled:cursor-not-allowed flex-shrink-0 w-48 border-r border-fg/5"
          title={t('Următor (→)')}
        >
          {next ? (
            <div className="min-w-0 flex-1">
              <div className={`text-[9px] font-bold uppercase tracking-wider mb-0.5 ${next.type === 'refren' ? 'text-amber-400/50' : 'text-fg/20'}`}>
                {sectionLabel(next)}
              </div>
              <div className="text-xs text-fg/25 truncate leading-snug">
                {next.text.split('\n')[0]}
              </div>
            </div>
          ) : (
            <SkipForward className="w-3 h-3 text-fg/10 ml-auto" />
          )}
          <ChevronRight className="w-4 h-4 text-fg/20 flex-shrink-0" />
        </button>

        {/* Big prev/next buttons */}
        <div className="flex flex-col gap-0 flex-shrink-0">
          <button
            onClick={() => navigate(currentIndex - 1)}
            disabled={currentIndex === -1}
            className="flex-1 px-5 flex items-center justify-center text-fg/20 hover:text-fg/60 hover:bg-fg/5 disabled:opacity-20 disabled:cursor-not-allowed transition-all border-b border-fg/5"
            title="←"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => navigate(currentIndex + 1)}
            disabled={currentIndex === sections.length - 1}
            className="flex-1 px-5 flex items-center justify-center text-fg/20 hover:text-fg/60 hover:bg-fg/5 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
            title="→"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Puncte de salt — eticheta (T / număr strofă / R) apare doar pe cel curent */}
      {sections.length > 1 && (
        <div className="flex items-center justify-center flex-wrap gap-2 py-2.5 border-t border-fg/5">
          {/* Punct slide de titlu */}
          <button
            onClick={() => navigate(-1)}
            title={t('Titlu')}
            className={`flex items-center justify-center rounded-full text-[10px] font-bold tabular-nums leading-none transition-all duration-200 ${currentIndex === -1
              ? 'h-4 min-w-[1.4rem] px-1.5 bg-primary text-white'
              : 'w-2 h-2 text-transparent bg-fg/15 hover:bg-fg/40'
              }`}
          >
            {currentIndex === -1 ? t('T') : ''}
          </button>
          {sections.map((s, i) => {
            const isCurrent = i === currentIndex;
            const isRefren = s.type === 'refren';
            return (
              <button
                key={i}
                onClick={() => navigate(i)}
                title={sectionLabel(s)}
                className={`flex items-center justify-center rounded-full text-[10px] font-bold tabular-nums leading-none transition-all duration-200 ${isCurrent
                  ? isRefren
                    ? 'h-4 min-w-[1.4rem] px-1.5 bg-amber-400 text-black'
                    : 'h-4 min-w-[1.4rem] px-1.5 bg-primary text-white'
                  : isRefren
                    ? 'w-2 h-2 bg-amber-400/40 hover:bg-amber-400/70'
                    : 'w-2 h-2 bg-fg/15 hover:bg-fg/40'
                  }`}
              >
                {isCurrent ? dotLabel(s) : ''}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
