import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { keyAction } from './projectionKeys';
import { FONT_PROIECTIE, freeTextVw, zeroMessageSize } from './timerText';
import { presEffectStyle } from './presEffects';
import { ActiuneMarime, AppSettings, HymnSection, ProjectionSlideData, ProjectionTimerData, ProjectionTextData } from './vite-env';

// Mărimea textului pe proiecție (1.2 = 120%). Aceleași limite ca în Setări.
const MARIME_IMPLICITA = 1.2;
const MARIME_MIN = 0.6;
const MARIME_MAX = 3.0;
/** Baza versetelor, în % din înălțime, înainte de mărimea din Setări (+ / −). */
const MARIME_VERSET_VH = 6;

function marimeaTextului(s: AppSettings, tab: 'imnuri' | 'biblia'): number {
  return s.projectionFontSizeByTab?.[tab] ?? s.projectionFontSize ?? MARIME_IMPLICITA;
}

function limiteazaMarimea(v: number): number {
  return Math.round(Math.min(Math.max(v, MARIME_MIN), MARIME_MAX) * 100) / 100;
}

// Convert a local file path to a proper file:// URL (handles Windows drive letters)
function toFileUrl(p: string): string {
  const fwd = p.replace(/\\/g, '/')
  // Windows: C:/... → file:///C:/...    macOS/Linux: /... → file:///...
  return fwd.startsWith('/') ? `file://${fwd}` : `file:///${fwd}`
}

function textBackgroundCss(background?: { type: 'color' | 'gradient' | 'image'; value: string } | null): string | undefined {
  if (!background?.value) return undefined;
  if (background.type === 'image') return `url('localfile://${encodeURI(background.value)}') center / cover no-repeat`;
  return background.value; // culoare sau gradient CSS
}


// Culoarea numărătorii în ultimul minut (aceeași în previzualizare și pe proiecție).
const LAST_MINUTE_COLOR = '#f59e0b';

// Format a millisecond duration as H:MM:SS (drops the hour when zero → M:SS).
function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Distanța dintre rândurile strofei: 1.45 lua aproape jumătate de rând între versuri
// și o strofă de 10–12 rânduri ieșea mică pe ecranele late.
const LYRICS_LINE_HEIGHT = 1.3;

// „S-au" nu se rupe la capăt de rând: cratima dintre litere devine cratimă
// nedespărțitoare (U+2011), care arată la fel. Doar la afișare; baza rămâne neatinsă.
function faraRupereLaCratima(text: string): string {
  return text.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
}

// Timer / clock — full-screen, self-ticking (no IPC per second). Computes its
// display from the timestamps in `data`, so it stays accurate across lag/pauses.
// ─────────────────────────────────────────────────────────────────────────────
function TimerDisplay({ data, color, fontScale }: {
  data: ProjectionTimerData; color: string; fontScale: number;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    setNow(Date.now());
    // Pauză (valoare înghețată): afișajul e static — nu bifăm deloc.
    if (data.mode !== 'clock' && data.running === false) return;

    // Granularitate aliniată la ce se VEDE (eficiență pe procesoare slabe):
    //   • ceas cu secunde / numărătoare / cronometru → 1 tick pe secundă
    //   • ceas fără secunde → 1 tick pe minut (~240× mai rar decât vechiul 250ms)
    // Faza: ceasul pe granițele de timp reale; numărătoarea/cronometrul pe faza
    // ancorei lor, ca cifra secundelor să se schimbe exact când trebuie.
    const isClock = data.mode === 'clock';
    const showSec = isClock && data.clockShowSeconds === true;
    const tickMs = isClock && !showSec ? 60000 : 1000;
    const anchor = isClock ? 0 : (data.targetEpochMs ?? data.startEpochMs ?? 0);
    const phase = anchor % tickMs;
    const delay = ((phase - Date.now()) % tickMs + tickMs) % tickMs + 15;

    let interval: ReturnType<typeof setInterval> | undefined;
    const timeout = setTimeout(() => {
      setNow(Date.now());
      interval = setInterval(() => setNow(Date.now()), tickMs);
    }, delay);
    return () => {
      clearTimeout(timeout);
      if (interval) clearInterval(interval);
    };
  }, [data.mode, data.clockShowSeconds, data.running, data.targetEpochMs, data.startEpochMs]);

  // După terminare = „oprește": la N secunde după zero cere închiderea proiecției.
  // Închiderea reală o face procesul main (projection:key-request → projectionWin.close()).
  useEffect(() => {
    if (data.mode !== 'countdown' || data.afterZero !== 'stop' || data.running === false) return;
    if (data.targetEpochMs == null) return;
    const secs = Math.max(0, data.afterZeroSeconds ?? 30);
    const delay = data.targetEpochMs + secs * 1000 - Date.now();
    const id = setTimeout(() => { window.electron.projection.sendKeyRequest('close'); }, Math.max(0, delay));
    return () => clearTimeout(id);
  }, [data.mode, data.afterZero, data.afterZeroSeconds, data.running, data.targetEpochMs]);

  let display: string;
  let atZero = false;
  let lastMinute = false;

  if (data.mode === 'clock') {
    const d = new Date(now);
    const h24 = data.clock24h !== false;
    let h = d.getHours();
    const suffix = h24 ? '' : (h >= 12 ? ' PM' : ' AM');
    if (!h24) { h = h % 12; if (h === 0) h = 12; }
    const pad = (n: number) => String(n).padStart(2, '0');
    const secondsPart = data.clockShowSeconds === true ? `:${pad(d.getSeconds())}` : '';
    display = `${h24 ? pad(h) : h}:${pad(d.getMinutes())}${secondsPart}${suffix}`;
  } else if (data.mode === 'stopwatch') {
    const elapsed = !data.running && data.frozenValueMs != null
      ? data.frozenValueMs
      : now - (data.startEpochMs ?? now);
    display = formatDuration(elapsed);
  } else {
    // countdown
    const remaining = !data.running && data.frozenValueMs != null
      ? data.frozenValueMs
      : (data.targetEpochMs ?? now) - now;
    atZero = remaining <= 0;
    display = atZero ? '0:00' : formatDuration(remaining);
    // Ultimul minut, în aceeași culoare ca în previzualizarea din fereastra principală.
    lastMinute = data.running !== false && !atZero && remaining < 60_000;
  }

  const atZeroCountdown = atZero && data.mode === 'countdown';
  const showZeroImage = atZeroCountdown && !!data.zeroImage;
  const showZeroMsg = atZeroCountdown && !showZeroImage && !!data.zeroMessage;
  const hideTitle = (showZeroMsg || showZeroImage) && data.hideTitleAtZero === true;
  const analogClock = data.mode === 'clock' && data.clockAnalog === true;

  // După terminare = „ecran negru": la zero acoperă tot cu negru (fără text/fundal).
  if (atZero && data.mode === 'countdown' && data.afterZero === 'black') {
    return <div className="absolute inset-0 z-20" style={{ background: '#000' }} />;
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center" style={{ padding: '4vh 4vw' }}>
      {data.title && !hideTitle && (
        <div style={{
          color, opacity: 0.85, fontWeight: 600, textAlign: 'center',
          marginBottom: '2vh', textShadow: '0 2px 16px rgba(0,0,0,0.55)',
          fontSize: `calc(clamp(1.5rem, 4vw, 4rem) * ${fontScale})`,
        }}>
          {data.title}
        </div>
      )}
      {showZeroImage ? (
        <img src={`localfile://${encodeURI(data.zeroImage!)}`} alt=""
          style={{ flex: '1 1 0', minHeight: 0, width: '100%', objectFit: 'contain' }} />
      ) : showZeroMsg ? (
        <div style={{
          color, fontWeight: 800, textAlign: 'center', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
          lineHeight: 1.2, textShadow: '0 4px 28px rgba(0,0,0,0.6)',
          // fără fontScale: previzualizarea din fereastra principală arată exact mărimea asta
          fontSize: `${zeroMessageSize(data.zeroMessage!, !!data.title && !hideTitle)}vw`,
        }}>
          {data.zeroMessage}
        </div>
      ) : analogClock ? (
        <AnalogClock now={now} color={color} showSeconds={data.clockShowSeconds === true} fontScale={fontScale} />
      ) : (
        <div style={{
          color: lastMinute ? LAST_MINUTE_COLOR : color, fontWeight: 800, textAlign: 'center', fontVariantNumeric: 'tabular-nums',
          lineHeight: 1, letterSpacing: '0.02em', textShadow: '0 4px 28px rgba(0,0,0,0.6)',
          // Plafon pe lățime: „12:34:56" la 22vw ieșea din ecran în laterale. O cifră
          // bold tabulară are cam 0,6em, deci textul încape în 92vw oricât de lung e.
          fontSize: `min(calc(clamp(4rem, 22vw, 22rem) * ${fontScale}), ${(92 / (display.length * 0.62)).toFixed(2)}vw)`,
        }}>
          {display}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Analog clock — SVG face with hour marks; smooth hour/minute hands, optional
// second hand. Sized relative to the screen (vmin) so it fills the projection.
// ─────────────────────────────────────────────────────────────────────────────
function AnalogClock({ now, color, showSeconds, fontScale }: {
  now: number; color: string; showSeconds: boolean; fontScale: number;
}) {
  const d = new Date(now);
  // valori DISCRETE (pas pe secundă/minut) — fără recalcul continuu din milisecunde
  const sec = d.getSeconds();
  const min = d.getMinutes() + sec / 60;
  const hr = (d.getHours() % 12) + min / 60;

  const hourAngle = hr * 30;
  const minAngle = min * 6;
  const secAngle = Math.floor(sec) * 6; // tick pe secundă întreagă

  // repere: 12 liniuțe, cele de la 12/3/6/9 mai groase
  const marks = Array.from({ length: 12 }, (_, i) => {
    const major = i % 3 === 0;
    return (
      <line
        key={i}
        x1={100} y1={major ? 12 : 15} x2={100} y2={major ? 24 : 21}
        stroke={color} strokeWidth={major ? 5 : 2.5} strokeLinecap="round"
        transform={`rotate(${i * 30} 100 100)`}
      />
    );
  });

  return (
    <svg
      viewBox="0 0 200 200"
      style={{
        width: `calc(min(68vmin, 68vh) * ${fontScale})`,
        height: `calc(min(68vmin, 68vh) * ${fontScale})`,
        // fără drop-shadow: filtrul se re-rasteriza la fiecare mișcare a limbilor
      }}
    >
      <circle cx={100} cy={100} r={96} fill="rgba(0,0,0,0.38)" stroke={color} strokeWidth={4} />
      {marks}
      {/* orar */}
      <line
        x1={100} y1={100} x2={100} y2={48}
        stroke={color} strokeWidth={7} strokeLinecap="round"
        transform={`rotate(${hourAngle} 100 100)`}
      />
      {/* minutar */}
      <line
        x1={100} y1={100} x2={100} y2={30}
        stroke={color} strokeWidth={4.5} strokeLinecap="round"
        transform={`rotate(${minAngle} 100 100)`}
      />
      {/* secundar (opțional) */}
      {showSeconds && (
        <line
          x1={100} y1={112} x2={100} y2={26}
          stroke={color} strokeWidth={1.8} strokeLinecap="round" opacity={0.85}
          transform={`rotate(${secAngle} 100 100)`}
        />
      )}
      <circle cx={100} cy={100} r={5} fill={color} />
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Projection Page — renders in the fullscreen secondary window
// ─────────────────────────────────────────────────────────────────────────────

export function ProjectionPage() {
  const [data, setData] = useState<ProjectionSlideData | null>(null);
  const [visible, setVisible] = useState(false);
  const [bg, setBg] = useState<AppSettings>({});
  // Doar pentru Ceas și Anunțuri, pe durata proiecției. La imnuri și Biblie,
  // + − / A± schimbă ajustarea de mai jos (vezi `schimbaMarimea`).
  const [zoomLevel, setZoomLevel] = useState(1);
  const [ajustare, setAjustare] = useState<Record<'imnuri' | 'biblia', number>>({ imnuri: 0, biblia: 0 });
  const [serie, setSerie] = useState<{ semn: number; imnuri: number }>({ semn: 0, imnuri: 0 });
  const schimbaMarimea = useRef<(action: ActiuneMarime) => void>(() => { /* până la primul render */ });

  // ── Video state ──
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoVolRef = useRef(1);
  const bgVideoRef = useRef<HTMLVideoElement>(null);
  const statusIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // intervalul de status video nu trebuie să supraviețuiască componentei
  // (altfel continuă să ruleze într-un renderer pe moarte la închiderea proiecției)
  useEffect(() => () => {
    if (statusIntervalRef.current) clearInterval(statusIntervalRef.current);
  }, []);

  // ── Special modes: timer/clock + free text / prezentare ──
  const [timer, setTimer] = useState<ProjectionTimerData | null>(null);
  const [freeText, setFreeText] = useState<ProjectionTextData | null>(null);

  // Video-ul de fundal e complet acoperit când rulează un video proiectat sau
  // când Ceasul/Realtime au fundal propriu → îl punem pe pauză (decodarea
  // video pe ascuns ardea CPU degeaba); revine singur când redevine vizibil.
  const bgVideoCovered = !!videoUrl || !!timer?.background || !!freeText?.background;
  useEffect(() => {
    const v = bgVideoRef.current;
    if (!v) return;
    if (bgVideoCovered) v.pause();
    else if (v.paused) v.play().catch(() => { /* autoplay refuzat — rămâne static */ });
  }, [bgVideoCovered]);

  // Setările la deschidere, apoi fiecare schimbare din Setări, pe loc — altfel
  // mărimea sau fundalul ales cu proiecția deschisă apăreau abia la redeschidere.
  useEffect(() => {
    window.electron.settings.get().then(s => setBg(s));
    window.electron.settings.onChanged(s => setBg(s));
    return () => { window.electron.settings.offChanged(); };
  }, []);

  // Receive slide updates pushed from main process
  useEffect(() => {
    window.electron.projection.onSlide((incoming) => {
      setData(incoming);
      setVisible(true);
      // A normal slide takes over: clear video + special modes
      setTimer(null);
      setFreeText(null);
      if (videoUrl) {
        setVideoUrl(null);
        if (videoRef.current) { videoRef.current.pause(); videoRef.current.src = ''; }
      }
    });
    return () => { window.electron.projection.offSlide(); };
  }, [videoUrl]);

  // Special modes: timer/clock + free text. Each takes over the screen and clears
  // the others (and any active video/slide).
  useEffect(() => {
    window.electron.projection.onTimer((incoming) => {
      setTimer(incoming);
      setFreeText(null);
      setData(null);
      setVisible(true);
      if (videoRef.current) { videoRef.current.pause(); videoRef.current.src = ''; }
      setVideoUrl(null);
    });
    window.electron.projection.onText((incoming) => {
      setFreeText(incoming ?? { text: '' });
      setTimer(null);
      setData(null);
      setVisible(true);
      if (videoRef.current) { videoRef.current.pause(); videoRef.current.src = ''; }
      setVideoUrl(null);
    });
    return () => {
      window.electron.projection.offTimer();
      window.electron.projection.offText();
    };
  }, []);

  // ── Video IPC listeners ──
  const sendVideoStatus = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    window.electron.video.sendStatus({
      currentTime: v.currentTime,
      duration: v.duration || 0,
      paused: v.paused,
    });
  }, []);

  useEffect(() => {
    window.electron.video.onLoad((url) => {
      setVideoUrl(url);
      setData(null); // hide hymn/bible content
      // Ceasul și anunțul stau deasupra videoului; rămase, îl acopereau.
      setTimer(null);
      setFreeText(null);
      // Audio output: use saved device if available
      window.electron.settings.get().then(async s => {
        if (s.audioOutputDeviceId && videoRef.current) {
          try {
            await videoRef.current.setSinkId(s.audioOutputDeviceId);
          } catch (err) {
            console.warn('[Projection] setSinkId failed, using default audio output:', err);
          }
        }
      });
    });
    window.electron.video.onPlay(() => videoRef.current?.play());
    window.electron.video.onPause(() => videoRef.current?.pause());
    window.electron.video.onStop(() => {
      if (videoRef.current) { videoRef.current.pause(); videoRef.current.src = ''; }
      setVideoUrl(null);
    });
    window.electron.video.onSeek((time) => {
      if (videoRef.current) videoRef.current.currentTime = time;
    });
    window.electron.video.onVolume((vol) => {
      videoVolRef.current = vol;
      if (videoRef.current) videoRef.current.volume = vol;
    });

    return () => {
      window.electron.video.offLoad();
      window.electron.video.offPlay();
      window.electron.video.offPause();
      window.electron.video.offStop();
      window.electron.video.offSeek();
      window.electron.video.offVolume();
    };
  }, []);

  // Signal to main process that all IPC listeners are registered and ready
  useEffect(() => {
    window.electron.projection.signalReady();
  }, []);

  // Start/stop status interval when video loads/unloads
  useEffect(() => {
    if (videoUrl) {
      statusIntervalRef.current = setInterval(sendVideoStatus, 500);
    } else {
      if (statusIntervalRef.current) clearInterval(statusIntervalRef.current);
      statusIntervalRef.current = null;
    }
    return () => {
      if (statusIntervalRef.current) clearInterval(statusIntervalRef.current);
    };
  }, [videoUrl, sendVideoStatus]);

  // Keyboard control: arrows navigate, Escape closes — all via main process
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tasta = keyAction(e);
      if (tasta === 'next' || tasta === 'prev') {
        e.preventDefault();
        window.electron.projection.sendKeyRequest(tasta);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        window.electron.projection.sendKeyRequest('close');
      } else if (tasta === 'zoom-in' || tasta === 'zoom-out') {
        e.preventDefault();
        schimbaMarimea.current(tasta);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Listen for zoom commands from main window via IPC
  useEffect(() => {
    window.electron.projection.onZoom((action) => schimbaMarimea.current(action));
    return () => { window.electron.projection.offZoom(); };
  }, []);

  const section: HymnSection | undefined = data?.sections[data.currentIndex];
  const isBible = data?.contentType === 'bible';
  const tabKey: 'imnuri' | 'biblia' = isBible ? 'biblia' : 'imnuri';

  // Mărimea textului are două straturi (decizia ownerului, 2026-11-21):
  // - baza, din Setări, separat pe tab (altfel mărimea generală a instalărilor vechi),
  //   permanentă; o schimbă doar Setările și butoanele explicite din bară;
  // - ajustarea, din + − / A±, nesalvată: la Imnuri ține până la imnul următor, la
  //   Biblie până se închide proiecția (fereastra se distruge, starea pleacă cu ea).
  // Înainte, + − scriau direct în Setări: o apăsare greșită rămânea pe veci.
  const baza = marimeaTextului(bg, tabKey);
  const fontSizeMultiplier = limiteazaMarimea(baza + ajustare[tabKey]);

  // Imn nou pe ecran = fără ajustare. Seria numără imnurile terminate, la rând,
  // ajustate în aceeași direcție: la al treilea, bara propune păstrarea ca bază.
  const cheieImn = data && !isBible ? `${data.hymnNumber}|${data.hymnTitle}` : null;
  const ajustareRef = useRef(ajustare);
  ajustareRef.current = ajustare;
  const ultimulImn = useRef<string | null>(null);
  useEffect(() => {
    if (!cheieImn || cheieImn === ultimulImn.current) return;
    if (ultimulImn.current !== null) {
      const semn = Math.sign(ajustareRef.current.imnuri);
      setSerie(s => (semn !== 0 && semn === s.semn ? { semn, imnuri: s.imnuri + 1 } : { semn, imnuri: semn ? 1 : 0 }));
    }
    ultimulImn.current = cheieImn;
    setAjustare(a => (a.imnuri === 0 ? a : { ...a, imnuri: 0 }));
  }, [cheieImn]);
  const propune = tabKey === 'imnuri' && ajustare.imnuri !== 0
    && serie.imnuri >= 2 && Math.sign(ajustare.imnuri) === serie.semn;

  schimbaMarimea.current = (action) => {
    if (!data) {
      setZoomLevel(z => action === 'zoom-in' ? Math.min(z + 0.1, 2.5)
        : action === 'zoom-out' ? Math.max(z - 0.1, 0.5) : 1);
      return;
    }
    const scrieBaza = (noua: number) => {
      setBg(s => ({ ...s, projectionFontSizeByTab: { ...s.projectionFontSizeByTab, [tabKey]: noua } }));
      void window.electron.settings.set({ projectionFontSizeByTab: { [tabKey]: noua } });
    };
    if (action === 'zoom-keep') {
      scrieBaza(fontSizeMultiplier);
      setSerie({ semn: 0, imnuri: 0 });
    } else if (action === 'zoom-default') {
      scrieBaza(MARIME_IMPLICITA);
    }
    if (action === 'zoom-in' || action === 'zoom-out') {
      const pas = action === 'zoom-in' ? 0.1 : -0.1;
      const noua = limiteazaMarimea(baza + ajustare[tabKey] + pas);
      setAjustare(a => ({ ...a, [tabKey]: Math.round((noua - baza) * 100) / 100 }));
    } else {
      setAjustare(a => ({ ...a, [tabKey]: 0 }));
    }
  };

  // Raportează mărimea către fereastra principală (bara de control)
  useEffect(() => {
    window.electron.projection.reportZoom({ tab: tabKey, baza, ajustare: ajustare[tabKey], propune });
  }, [tabKey, baza, ajustare, propune]);

  // ── Auto-shrink: guarantees text NEVER overflows the container ──
  const contentRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [shrinkFactor, setShrinkFactor] = useState(1);

  // Reset shrink factor when slide changes
  useEffect(() => {
    setShrinkFactor(1);
  }, [data?.currentIndex, data?.hymnNumber, data?.hymnTitle, section?.text, fontSizeMultiplier]);

  // la redimensionarea containerului (schimbare display/zoom) re-pornim potrivirea
  const [resizeTick, setResizeTick] = useState(0);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => {
      setShrinkFactor(1);
      setResizeTick(t => t + 1);
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // After render, check if content overflows and shrink until it fits
  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    // Use requestAnimationFrame to measure after paint
    const raf = requestAnimationFrame(() => {
      const containerH = container.clientHeight;
      const contentH = content.scrollHeight;
      if (contentH > containerH && containerH > 0) {
        // Shrink proportionally, with a small extra margin.
        // Plafonul minim e jos intenționat: cerința e ca textul să NU depășească
        // NICIODATĂ vertical ecranul, oricât de lungă ar fi strofa.
        const newFactor = shrinkFactor * (containerH / contentH) * 0.95;
        const clamped = Math.max(0.15, newFactor);
        // gardă anti-buclă: nu reprograma dacă diferența e neglijabilă (sub 0.5%)
        if (Math.abs(clamped - shrinkFactor) > shrinkFactor * 0.005) setShrinkFactor(clamped);
      }
    });
    return () => cancelAnimationFrame(raf);
    // rulează la schimbarea conținutului/zoom-ului, la redimensionare reală
    // (resizeTick) și după fiecare pas de micșorare (shrinkFactor), până încape
  }, [shrinkFactor, resizeTick, data?.currentIndex, data?.hymnNumber, isBible, section?.text, fontSizeMultiplier]);

  // Fontul ales în Setări pentru tab (gol = cel al aplicației)
  const textFont = (isBible ? bg.bibleFont : bg.hymnFont) || undefined;

  // ── Mărime uniformă pentru tot imnul ──
  // Rândurile se MĂSOARĂ cu fontul real (cel ales sau cel pus de sistem în locul lui),
  // pe toate slide-urile, și cel mai strâns dă mărimea pentru tot imnul, ca să nu sară
  // între strofe. La mărimea implicită, slide-ul cel mai mare umple 85% din lățime sau
  // 88% din înălțime; + și − pornesc de aici, iar plafonul de 7rem oprește imnurile scurte.
  // + nu trece de cât încape slide-ul cel mai mare, deci micșorarea de urgență de mai sus
  // nu mai lucrează pe un singur slide și mărimea rămâne aceeași pe tot imnul.
  const hymnFontSize = useMemo(() => {
    if (!data || data.sections.length === 0) return null;

    // Biblia se uniformizează separat, mai jos (proză, nu strofe cu rânduri fixe)
    if (isBible) return null;

    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return null;
    const family = textFont ?? FONT_PROIECTIE;
    ctx.font = `700 100px ${family}`;

    let latimeMax = 1;   // cel mai lat rând, în px la un font de 100px
    let randuriMax = 1;
    for (const sec of data.sections) {
      const lines = faraRupereLaCratima(sec.text).split('\n');
      randuriMax = Math.max(randuriMax, lines.length);
      for (const l of lines) latimeMax = Math.max(latimeMax, ctx.measureText(l.trim()).width);
    }

    const W = window.innerWidth;
    const H = window.innerHeight;
    const dupaLatime = (0.85 * W * 100) / latimeMax;
    const dupaInaltime = (0.88 * H) / (randuriMax * LYRICS_LINE_HEIGHT);
    const baza = Math.min(Math.max(Math.min(dupaLatime, dupaInaltime) / MARIME_IMPLICITA, 24), 112);
    const incape = Math.min((0.95 * W * 100) / latimeMax, (0.9 * H) / (randuriMax * LYRICS_LINE_HEIGHT));
    return Math.min(baza * fontSizeMultiplier, incape);
    // resizeTick: alt ecran sau altă rezoluție = altă potrivire
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.sections, isBible, textFont, fontSizeMultiplier, resizeTick]);
  const hymnFontCss = hymnFontSize ? `calc(${hymnFontSize.toFixed(1)}px * ${shrinkFactor})` : null;

  // ── O singură mărime pentru toată Biblia (decizia ownerului, 2026-11-07) ──
  // Înainte, mărimea venea din cel mai lung verset al capitolului: între capitole
  // textul sărea de la 5 la 11% din înălțime, iar o biserică a raportat că „ba e
  // cu litere mici, ba cu litere mari". Acum e aceeași peste tot, ca într-o
  // prezentare îngrijită; + și − o schimbă pentru toată Biblia. Măsurat pe cele
  // 31.102 versete: la 6% din înălțime încap toate, mai puțin ~0,5% dintre cele
  // mai lungi, pe care bucla de micșorare de mai sus le strânge doar pe ele.
  const bibleFontSize = data && data.sections.length > 0 && isBible
    ? `calc(clamp(2.5rem, ${MARIME_VERSET_VH}vh, 11rem) * ${fontSizeMultiplier} * ${shrinkFactor})`
    : null;

  // Dynamic font size: hymn uniform, bible uniform, sau fallback per-secțiune
  let dynamicFontSize = `calc(clamp(2.5rem, 5.5vw, 7rem) * ${fontSizeMultiplier} * ${shrinkFactor})`;
  if (hymnFontCss) {
    // Hymn: consistent font across all slides
    dynamicFontSize = hymnFontCss;
  } else if (bibleFontSize) {
    dynamicFontSize = bibleFontSize;
  } else if (section) {
    // fallback (conținut fără uniformizare): dimensionare per-secțiune ca înainte
    const lines = section.text.split('\n');
    const lineCount = Math.max(1, lines.length);
    const maxLineCharCount = Math.max(1, ...lines.map(l => l.trim().length));
    const maxVw = Math.min(10, 150 / maxLineCharCount).toFixed(2);
    const maxVh = Math.min(14, 90 / (lineCount * LYRICS_LINE_HEIGHT)).toFixed(2);
    dynamicFontSize = `calc(clamp(2rem, min(${maxVw}vw, ${maxVh}vh), 8rem) * ${fontSizeMultiplier} * ${shrinkFactor})`;
  }

  // Resolve background styles — override per tab, PESTE fundalul general. Doar cât e
  // un imn sau un verset pe ecran: Ceasul, Anunțurile și video-ul au fundalul general
  // (fără `data`, tabKey ar cădea pe „imnuri" și le-ar da fundalul imnurilor).
  const bgOverride = data ? bg.bgByTab?.[tabKey] : undefined;
  const bgType = bgOverride?.bgType ?? bg.bgType ?? 'color';
  const bgColor = bgOverride?.bgColor ?? bg.bgColor ?? '#000000';
  const bgImagePath = bgOverride?.bgImagePath ?? bg.bgImagePath;
  const bgVideoPath = bgOverride?.bgVideoPath ?? bg.bgVideoPath;
  const bgOpacity = bgOverride?.bgOpacity ?? bg.bgOpacity ?? 1;
  const hymnNumberColor = bg.hymnNumberColor ?? '#9fb3ff';
  const contentTextColor = bg.contentTextColor ?? '#ffffff';
  const bgStyle: React.CSSProperties =
    bgType === 'color' ? { background: bgColor } : { background: '#000000' };

  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center select-none overflow-hidden"
      style={{
        fontFamily: FONT_PROIECTIE,
        ...bgStyle,
      }}
    >
      {/* ── Background layers ── */}

      {bgType === 'image' && bgImagePath && (
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url("${toFileUrl(bgImagePath)}")`,
            opacity: bgOpacity,
          }}
        >
          {/* dark scrim so text stays readable */}
          <div className="absolute inset-0 bg-black/50" />
        </div>
      )}

      {bgType === 'video' && bgVideoPath && (
        <>
          <video
            ref={bgVideoRef}
            src={toFileUrl(bgVideoPath)}
            className="absolute inset-0 w-full h-full object-cover"
            style={{ opacity: bgOpacity }}
            autoPlay loop muted playsInline
          />
          <div className="absolute inset-0 bg-black/50" />
        </>
      )}

      {/* ── Video Player (fullscreen) ── */}
      {videoUrl && (
        <video
          ref={videoRef}
          src={videoUrl}
          className="absolute inset-0 w-full h-full object-contain z-20"
          style={{ background: '#000' }}
          autoPlay
          onLoadedMetadata={() => {
            // Un videoclip nou e un element nou, care pornește la volum maxim.
            if (videoRef.current) videoRef.current.volume = videoVolRef.current;
          }}
          onCanPlay={() => {
            videoRef.current?.play().catch(() => { });
          }}
          onEnded={sendVideoStatus}
          onPause={sendVideoStatus}
          onPlay={sendVideoStatus}
          onError={() => {
            const err = videoRef.current?.error;
            const detail = err?.code === 4 ? 'formatul nu poate fi redat sau fișierul lipsește'
              : err?.code === 3 ? 'eroare la decodare'
                : err?.code === 2 ? 'eroare de rețea'
                  : 'eroare necunoscută';
            window.electron.video.sendError(`Videoclipul nu a putut fi redat (${detail}).`);
          }}
        />
      )}

      {/* Timer / clock (fullscreen, self-ticking), cu fundal opțional per-proiecție */}
      {timer && (
        <div className="absolute inset-0 z-20" style={{ background: textBackgroundCss(timer.background) }}>
          <TimerDisplay
            data={timer}
            color={bg.contentTextColor ?? '#ffffff'}
            fontScale={(bg.projectionFontSize ?? 1.2) * zoomLevel}
          />
        </div>
      )}

      {/* Realtime: text simplu (auto-fit) sau slide de prezentare (forme), cu
          fundal opțional per-mesaj peste fundalul global */}
      {freeText !== null && (
        <div className="absolute inset-0 z-20" style={{ background: textBackgroundCss(freeText.background) }}>
          {freeText.shapes ? (
            /* slide de prezentare: forme poziționate procentual; font relativ la
               lățimea ecranului ca să fie identic cu editorul (scalat) */
            <div
              className="absolute inset-0"
              style={{
                containerType: 'inline-size',
                fontSize: `calc(3.2vw * ${(bg.projectionFontSize ?? 1.2) * zoomLevel / 1.2})`,
                color: freeText.textColor ?? bg.contentTextColor ?? '#ffffff',
                ...(freeText.fontFamily ? { fontFamily: freeText.fontFamily } : {}),
              }}
            >
              {/* cheia se schimbă cu slide-ul, ca „Apare încet" să pornească din nou;
                  la editările pe același slide efectele continuă neîntrerupte */}
              {freeText.shapes.map((sh, i) => sh.imageSrc ? (
                <div
                  key={`${freeText.slideKey ?? ''}-${i}`}
                  className="pres-shape-view"
                  style={{ position: 'absolute', left: `${sh.x}%`, top: `${sh.y}%`, width: `${sh.w}%`, height: `${sh.h}%`, ...presEffectStyle(sh) }}
                >
                  <img src={`localfile://${encodeURI(sh.imageSrc)}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                </div>
              ) : (
                <div
                  key={`${freeText.slideKey ?? ''}-${i}`}
                  className="pres-shape-view"
                  style={{
                    ...presEffectStyle(sh),
                    position: 'absolute',
                    left: `${sh.x}%`, top: `${sh.y}%`, width: `${sh.w}%`, minHeight: `${sh.h}%`,
                    textShadow: '0 2px 16px rgba(0,0,0,0.55)',
                    lineHeight: 1.3,
                    ...(sh.fontScale ? { fontSize: `${sh.fontScale}em` } : {}),
                    ...(sh.columns && sh.columns > 1 ? { columnCount: sh.columns, columnGap: '1.2em' } : {}),
                    ...(sh.anchor ? {
                      height: `${sh.h}%`, display: 'flex', flexDirection: 'column',
                      justifyContent: sh.anchor === 'middle' ? 'center' : 'flex-end',
                    } : {}),
                  }}
                  dangerouslySetInnerHTML={{ __html: sh.html }}
                />
              ))}
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center" style={{ padding: '6vh 6vw' }}>
              <div
                style={{
                  color: freeText.textColor ?? bg.contentTextColor ?? '#ffffff',
                  ...(freeText.fontFamily ? { fontFamily: freeText.fontFamily } : {}),
                  fontWeight: 700,
                  textAlign: 'center',
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.25,
                  textShadow: '0 2px 16px rgba(0,0,0,0.55)',
                  fontSize: `calc(clamp(2rem, ${freeTextVw(freeText.text ?? '')}vw, 9rem) * ${(bg.projectionFontSize ?? 1.2) * zoomLevel})`,
                }}
              >
                {freeText.text || ' '}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Content (above background, hidden when video is active) ── */}

      {/* Header — Hymn: number + title + section label, all on one bright line */}
      {!videoUrl && data && !isBible && data.currentIndex >= 0 && (
        <div
          className="absolute top-0 left-0 right-0 flex items-center gap-3 px-8 py-2"
          style={{ opacity: visible ? 0.85 : 0, transition: 'opacity 0.4s' }}
        >
          <span
            className="font-black tabular-nums"
            style={{ color: hymnNumberColor, fontSize: 'clamp(1.1rem, 2.2vw, 1.7rem)', textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}
          >
            {data.hymnNumber}.
          </span>
          <span
            className="font-semibold uppercase tracking-widest truncate"
            style={{ color: contentTextColor, fontSize: 'clamp(0.85rem, 1.6vw, 1.2rem)', letterSpacing: '0.18em', textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}
          >
            {data.hymnTitle}
          </span>
          {section && data.currentIndex >= 0 && (
            <span
              className={`ml-auto uppercase tracking-widest font-bold px-4 py-1 rounded-full border whitespace-nowrap
                ${section.type === 'refren'
                  ? 'border-amber-400/60 text-amber-300'
                  : 'border-white/40 text-white'}`}
              style={{ fontSize: 'clamp(0.7rem, 1.2vw, 0.95rem)', letterSpacing: '0.2em', textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}
            >
              {section.type === 'refren' ? 'Refren' : `Strofa ${(data?.sections
                .slice(0, data.currentIndex + 1)
                .filter(s => s.type === 'strofa' && !s.continuare).length) ?? ''}`}
            </span>
          )}
        </div>
      )}

      {/* Main content — title slide, lyrics, or Bible verse */}
      {!videoUrl && (
        <div
          ref={containerRef}
          className="relative z-10 px-12 text-center w-full"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(12px)',
            transition: 'opacity 0.35s ease, transform 0.35s ease',
            // Înălțime FIXĂ (nu maxHeight): cutia observată de ResizeObserver trebuie
            // să depindă DOAR de viewport, nu de conținut. Altfel ajustarea fontului
            // schimba înălțimea containerului → ResizeObserver → reset shrink → buclă
            // infinită = renderer la 100% CPU (helper-ul macOS care nu se mai oprea).
            // Pe toată înălțimea; se rezervă doar locul antetului și al punctelor de
            // jos (în px pe ecrane mici, unde 5vh nu le-ar mai cuprinde).
            height: '100vh',
            paddingTop: data && !isBible && data.currentIndex >= 0 ? 'max(5.5vh, 3.75rem)' : '0',
            paddingBottom: data && data.sections.length > 1 && data.currentIndex >= 0 ? 'max(4vh, 2.75rem)' : '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {data && isBible && section ? (
            /* ── Bible verse slide ── */
            <div ref={contentRef} className="flex flex-col items-center justify-center gap-6">
              <p
                className="leading-relaxed"
                style={{
                  color: contentTextColor,
                  fontFamily: textFont,
                  fontSize: dynamicFontSize,
                  fontWeight: 700,
                  lineHeight: 1.5,
                  textShadow: '0 2px 48px rgba(0,0,0,0.9), 0 1px 4px rgba(0,0,0,0.8)',
                  whiteSpace: 'pre-line',
                  overflowWrap: 'anywhere',
                }}
              >
                {faraRupereLaCratima(section.text)}
              </p>
              {/* Bible reference below the text */}
              {data.bibleRef && (
                <p
                  className="font-semibold uppercase tracking-widest"
                  style={{
                    color: hymnNumberColor,
                    fontSize: `calc(clamp(0.8rem, 2vw, 1.5rem) * ${bg.bibleRefScale ?? 1})`,
                    letterSpacing: '0.15em',
                    textShadow: '0 2px 24px rgba(0,0,0,0.8)',
                    opacity: 0.7,
                  }}
                >
                  {data.bibleRef}
                </p>
              )}
            </div>
          ) : data && data.currentIndex === -1 ? (
            /* ── Title slide ── */
            <div ref={contentRef} className="flex flex-col items-center gap-6">
              <span
                className="font-black tabular-nums"
                style={{
                  color: hymnNumberColor,
                  fontSize: `calc(clamp(3rem, 10vw, 8rem) * ${fontSizeMultiplier * shrinkFactor})`,
                  lineHeight: 1,
                  textShadow: '0 4px 48px rgba(0,0,0,0.9)',
                }}
              >
                {data.hymnNumber}.
              </span>
              <p
                className="font-bold uppercase tracking-widest"
                style={{
                  color: contentTextColor,
                  fontFamily: textFont,
                  fontSize: `calc(clamp(1.2rem, 3.5vw, 3.5rem) * ${fontSizeMultiplier * shrinkFactor})`,
                  letterSpacing: '0.12em',
                  overflowWrap: 'anywhere',
                  textShadow: '0 2px 32px rgba(0,0,0,0.9)',
                }}
              >
                {data.hymnTitle}
              </p>
              {/* <p
              className="text-white/30 uppercase tracking-widest"
              style={{ fontSize: 'clamp(0.6rem, 1.2vw, 0.9rem)', letterSpacing: '0.3em', marginTop: '1rem' }}
            >
              Apasă → pentru a începe
            </p> */}
            </div>
          ) : section ? (
            /* ── Lyrics slide ── */
            <div ref={contentRef}>
              <p
                className="leading-relaxed"
                style={{
                  color: contentTextColor,
                  fontFamily: textFont,
                  fontSize: dynamicFontSize,
                  fontWeight: 700,
                  lineHeight: LYRICS_LINE_HEIGHT,
                  textShadow: '0 2px 48px rgba(0,0,0,0.9), 0 1px 4px rgba(0,0,0,0.8)',
                  whiteSpace: 'pre-line',
                  overflowWrap: 'anywhere',
                }}
              >
                {faraRupereLaCratima(section.text)}
              </p>
            </div>
          ) : null /* fără placeholder pe proiecție — orice text de sistem
                      („Se încarcă...") se vedea fantomatic prin overlay-ul
                      ceasului și la tranziții; ecran gol = corect aici */}
        </div>
      )}

      {/* Slide position dots — bottom */}
      {!videoUrl && data && data.sections.length > 1 && data.currentIndex >= 0 && (
        <div
          className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-2.5 pb-4 z-10"
          style={{ opacity: visible ? 0.85 : 0, transition: 'opacity 0.4s' }}
        >
          {isBible ? (
            /* Bible: current verse / total */
            <span className="text-white text-base font-mono tracking-wider">
              {data.currentIndex + 1} / {data.sections.length}
            </span>
          ) : (
            /* Puncte simple, fără etichete — cel curent e o pastilă lată */
            data.sections.map((s, i) => (
              <div
                key={i}
                className={`rounded-full transition-all duration-300 ${i === data.currentIndex
                  ? 'w-8 h-3'
                  : s.type === 'refren'
                    ? 'w-3 h-3 bg-amber-400/80'
                    : 'w-3 h-3 bg-white'
                  }`}
                style={i === data.currentIndex ? { backgroundColor: '#6ee7a0' } : undefined}
              />
            ))
          )}
        </div>
      )}

      {/* Keyboard hint — fades in, then out after a few seconds */}
      {/* în previzualizarea din Setări nu e nimic de apăsat */}
      {!document.documentElement.classList.contains('projection-preview') && (
        <KeyboardHint textOnly={freeText !== null && !freeText.shapes} />
      )}
    </div>
  );
}

// Small hint that appears briefly when the projection window first loads
function KeyboardHint({ textOnly = false }: { textOnly?: boolean }) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 4000);
    return () => clearTimeout(t);
  }, []);

  const keys: [string, string][] = textOnly
    ? [['Esc', 'Închide']]
    : [['←', 'Înapoi'], ['→', 'Înainte'], ['Esc', 'Închide']];
  return (
    <div
      className="absolute bottom-8 right-8 flex items-center gap-3 transition-opacity duration-700 z-20"
      style={{ opacity: show ? 0.35 : 0 }}
    >
      {keys.map(([key, label]) => (
        <div key={key} className="flex items-center gap-1.5 text-white">
          <kbd className="text-[10px] bg-white/10 border border-white/20 rounded px-1.5 py-0.5 font-mono">{key}</kbd>
          <span className="text-[10px]">{label}</span>
        </div>
      ))}
    </div>
  );
}
