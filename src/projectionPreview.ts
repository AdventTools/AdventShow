/**
 * Previzualizarea din Setări rulează chiar pagina de proiecție (`ProjectionPage`),
 * într-un iframe micșorat (`?mode=preview`). În iframe nu există puntea Electron,
 * așa că aici se pune una de înlocuire: setările și slide-ul vin prin `postMessage`
 * de la fereastra principală, iar tot ce ar trimite proiecția înapoi se ignoră.
 */
import type { AppSettings, ProjectionSlideData } from './vite-env'

export const MESAJ_PREVIZUALIZARE = 'adventshow-previzualizare'
export const MESAJ_PREVIZUALIZARE_GATA = 'adventshow-previzualizare-gata'

export interface MesajPrevizualizare {
    tip: typeof MESAJ_PREVIZUALIZARE;
    setari: AppSettings;
    slide: ProjectionSlideData;
}

export function instaleazaPunteaPrevizualizarii() {
    let setari: AppSettings = {}
    let ultimulSlide: ProjectionSlideData | null = null
    let peSetari: ((s: AppSettings) => void) | null = null
    let peSlide: ((d: ProjectionSlideData) => void) | null = null
    const nimic = () => { }

    window.addEventListener('message', e => {
        const m = e.data as MesajPrevizualizare | null
        if (e.source !== window.parent || m?.tip !== MESAJ_PREVIZUALIZARE) return
        setari = m.setari
        ultimulSlide = m.slide
        peSetari?.(setari)
        peSlide?.(m.slide)
    })

    const punte = {
        settings: {
            get: async () => setari,
            set: async () => { },
            onChanged: (cb: (s: AppSettings) => void) => { peSetari = cb },
            offChanged: () => { peSetari = null },
        },
        projection: {
            // Pagina se abonează după ce s-a desenat; ultimul slide primit o așteaptă.
            onSlide: (cb: (d: ProjectionSlideData) => void) => { peSlide = cb; if (ultimulSlide) cb(ultimulSlide) },
            offSlide: () => { peSlide = null },
            onTimer: nimic, offTimer: nimic, onText: nimic, offText: nimic,
            onZoom: nimic, offZoom: nimic, reportZoom: nimic, sendKeyRequest: nimic,
            signalReady: () => window.parent.postMessage({ tip: MESAJ_PREVIZUALIZARE_GATA }, '*'),
        },
        video: {
            onLoad: nimic, offLoad: nimic, onPlay: nimic, offPlay: nimic, onPause: nimic, offPause: nimic,
            onStop: nimic, offStop: nimic, onSeek: nimic, offSeek: nimic, onVolume: nimic, offVolume: nimic,
            sendStatus: nimic, sendError: nimic,
        },
    }
    window.electron = punte as unknown as Window['electron']
}
