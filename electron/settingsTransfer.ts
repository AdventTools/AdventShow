/**
 * Setările într-un fișier, pentru mutat pe alt calculator.
 *
 * Intră doar ce ține de biserică și de cum arată proiecția. Nu intră ce ține de
 * calculatorul anume (ecranele și etichetele lor, ieșirea sunetului, poziția
 * ferestrei, folderele) și nici parola de administrare sau identitatea instalării.
 * Traducerea Bibliei nu intră: se alege dintr-un clic chiar în fila Biblia.
 * Imaginile de fundal intră în fișier; videoclipurile nu (prea mari): calea lor se
 * păstrează, iar la încărcare se verifică dacă există pe calculatorul nou.
 */

export const FORMAT_SETARI = 'adventshow-setari'
export const VERSIUNE_SETARI = 1
/** Peste mărimea asta o imagine nu mai intră în fișier și se tratează ca lipsă. */
export const IMAGINE_MAXIMA = 25 * 1024 * 1024

export type GrupSetari = 'culori' | 'fundal' | 'fundalImnuri' | 'fundalBiblia' | 'interfata' | 'acompaniament' | 'biserica'
export type UndeFundal = 'fundal' | 'fundalImnuri' | 'fundalBiblia'

type Setari = Record<string, unknown>
type Fundal = { bgType?: string; bgColor?: string; bgImagePath?: string; bgVideoPath?: string; bgOpacity?: number }

export interface FisierSetari {
  format: string
  versiune: number
  aplicatie: string
  creat: string
  setari: Setari
  fisiere: Record<string, { nume: string; date: string }>
}

const SIRURI: Record<string, GrupSetari> = {
  hymnNumberColor: 'culori', contentTextColor: 'culori', announceFont: 'culori', hymnFont: 'culori', bibleFont: 'culori',
  churchName: 'biserica', churchCity: 'biserica',
}
const NUMERE: Record<string, GrupSetari> = {
  bibleRefScale: 'culori', projectionFontSize: 'culori', uiZoom: 'interfata',
  accompanimentVolume: 'acompaniament', syncTitleDelayMs: 'acompaniament', syncLeadMs: 'acompaniament',
}
const ENUMURI: Record<string, { grup: GrupSetari; valori: string[] }> = {
  appTheme: { grup: 'interfata', valori: ['dark', 'light'] },
  uiLanguage: { grup: 'interfata', valori: ['ro', 'en'] },
}
const BOOLEENE: Record<string, GrupSetari> = { showKeyBar: 'interfata' }
const CAMPURI_FUNDAL = ['bgType', 'bgColor', 'bgImagePath', 'bgVideoPath', 'bgOpacity'] as const
const MARCAJ = '@fisier:'

const esteNumar = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function fundalGeneral(s: Setari): Fundal {
  const f: Fundal = {}
  for (const k of CAMPURI_FUNDAL) if (s[k] !== undefined) (f as Record<string, unknown>)[k] = s[k]
  return f
}

/** Doar câmpurile care contează pentru tipul ales, cu tipurile verificate. */
function curataFundal(f: unknown): Fundal | null {
  if (!f || typeof f !== 'object') return null
  const o = f as Record<string, unknown>
  if (o.bgType !== 'color' && o.bgType !== 'image' && o.bgType !== 'video') return null
  const r: Fundal = { bgType: o.bgType }
  if (typeof o.bgColor === 'string') r.bgColor = o.bgColor
  if (esteNumar(o.bgOpacity)) r.bgOpacity = o.bgOpacity
  if (o.bgType === 'image' && typeof o.bgImagePath === 'string') r.bgImagePath = o.bgImagePath
  if (o.bgType === 'video' && typeof o.bgVideoPath === 'string') r.bgVideoPath = o.bgVideoPath
  return r
}

export function construiesteExport(s: Setari, citesteImagine: (cale: string) => Buffer | null,
  versiuneAplicatie: string, acum = new Date()): { fisier: FisierSetari; imagini: number; imaginiLipsa: string[] } {
  const setari: Setari = {}
  const fisiere: FisierSetari['fisiere'] = {}
  const imaginiLipsa: string[] = []
  let urmatorul = 0

  for (const k of Object.keys(SIRURI)) if (typeof s[k] === 'string') setari[k] = s[k]
  for (const k of Object.keys(NUMERE)) if (esteNumar(s[k])) setari[k] = s[k]
  for (const [k, e] of Object.entries(ENUMURI)) if (e.valori.includes(s[k] as string)) setari[k] = s[k]
  for (const k of Object.keys(BOOLEENE)) if (typeof s[k] === 'boolean') setari[k] = s[k]
  const marimi = s.projectionFontSizeByTab as Record<string, unknown> | undefined
  if (marimi && typeof marimi === 'object') {
    const m: Record<string, number> = {}
    for (const t of ['imnuri', 'biblia']) if (esteNumar(marimi[t])) m[t] = marimi[t] as number
    setari.projectionFontSizeByTab = m
  }

  const ataseaza = (f: Fundal): Fundal => {
    if (f.bgType !== 'image' || !f.bgImagePath) return f
    const date = citesteImagine(f.bgImagePath)
    if (!date || date.length > IMAGINE_MAXIMA) { imaginiLipsa.push(f.bgImagePath); return f }
    const id = String(urmatorul++)
    fisiere[id] = { nume: f.bgImagePath.split(/[\\/]/).pop() || 'fundal', date: date.toString('base64') }
    return { ...f, bgImagePath: MARCAJ + id }
  }

  const general = curataFundal(fundalGeneral(s))
  if (general) Object.assign(setari, ataseaza(general))
  const peTab = s.bgByTab as Record<string, unknown> | undefined
  const tab: Record<string, Fundal> = {}
  for (const t of ['imnuri', 'biblia']) {
    const f = curataFundal(peTab?.[t])
    if (f) tab[t] = ataseaza(f)
  }
  setari.bgByTab = tab

  return {
    fisier: { format: FORMAT_SETARI, versiune: VERSIUNE_SETARI, aplicatie: versiuneAplicatie, creat: acum.toISOString(), setari, fisiere },
    imagini: Object.keys(fisiere).length,
    imaginiLipsa,
  }
}

export interface RezultatImport {
  setari: Setari
  grupe: GrupSetari[]
  lipsa: { fisier: string; unde: UndeFundal }[]
}

/**
 * Pune peste setările de acum ce e în fișier. Un fundal al cărui fișier lipsește
 * (imagine nesalvată, video care nu e pe calculatorul ăsta) nu se aplică deloc:
 * rămâne fundalul de până acum, iar lipsa se spune.
 */
export function aplicaImport(curent: Setari, brut: unknown,
  scrieImagine: (nume: string, date: Buffer) => string, exista: (cale: string) => boolean): RezultatImport {
  const f = brut as Partial<FisierSetari> | null
  if (!f || typeof f !== 'object' || f.format !== FORMAT_SETARI || typeof f.setari !== 'object' || !f.setari) {
    throw new Error('nu-e-fisier-setari')
  }
  if (typeof f.versiune !== 'number' || f.versiune > VERSIUNE_SETARI) throw new Error('versiune-noua')
  const sursa = f.setari as Setari
  const fisiere = (f.fisiere && typeof f.fisiere === 'object') ? f.fisiere : {}
  const nou: Setari = { ...curent }
  const grupe = new Set<GrupSetari>()
  const lipsa: RezultatImport['lipsa'] = []

  for (const [k, g] of Object.entries(SIRURI)) if (typeof sursa[k] === 'string') { nou[k] = sursa[k]; grupe.add(g) }
  for (const [k, g] of Object.entries(NUMERE)) if (esteNumar(sursa[k])) { nou[k] = sursa[k]; grupe.add(g) }
  for (const [k, e] of Object.entries(ENUMURI)) if (e.valori.includes(sursa[k] as string)) { nou[k] = sursa[k]; grupe.add(e.grup) }
  for (const [k, g] of Object.entries(BOOLEENE)) if (typeof sursa[k] === 'boolean') { nou[k] = sursa[k]; grupe.add(g) }
  const marimi = sursa.projectionFontSizeByTab as Record<string, unknown> | undefined
  if (marimi && typeof marimi === 'object') {
    const m: Record<string, number> = {}
    for (const t of ['imnuri', 'biblia']) if (esteNumar(marimi[t])) m[t] = marimi[t] as number
    nou.projectionFontSizeByTab = m
    grupe.add('culori')
  }

  // Fundalul cu fișierele lui la locul lor, sau null dacă îi lipsește ceva.
  const pregateste = (fd: Fundal, unde: UndeFundal): Fundal | null => {
    if (fd.bgType === 'image') {
      const cale = fd.bgImagePath ?? ''
      if (cale.startsWith(MARCAJ)) {
        const atasat = fisiere[cale.slice(MARCAJ.length)]
        if (!atasat || typeof atasat.date !== 'string') { lipsa.push({ fisier: atasat?.nume ?? 'imagine', unde }); return null }
        return { ...fd, bgImagePath: scrieImagine(String(atasat.nume || 'fundal'), Buffer.from(atasat.date, 'base64')) }
      }
      if (!cale || !exista(cale)) { lipsa.push({ fisier: cale.split(/[\\/]/).pop() || 'imagine', unde }); return null }
    }
    if (fd.bgType === 'video' && (!fd.bgVideoPath || !exista(fd.bgVideoPath))) {
      lipsa.push({ fisier: (fd.bgVideoPath ?? '').split(/[\\/]/).pop() || 'video', unde })
      return null
    }
    return fd
  }

  const general = curataFundal(fundalGeneral(sursa))
  if (general) {
    const gata = pregateste(general, 'fundal')
    if (gata) {
      for (const k of CAMPURI_FUNDAL) delete nou[k]
      Object.assign(nou, gata)
      grupe.add('fundal')
    }
  }
  if (sursa.bgByTab && typeof sursa.bgByTab === 'object') {
    const dinFisier = sursa.bgByTab as Record<string, unknown>
    const deAcum = (curent.bgByTab ?? {}) as Record<string, unknown>
    const tab: Record<string, unknown> = {}
    for (const [t, unde] of [['imnuri', 'fundalImnuri'], ['biblia', 'fundalBiblia']] as const) {
      const fd = curataFundal(dinFisier[t])
      // pe calculatorul vechi nu era fundal separat: îl scoate și aici, dacă era
      if (!fd) { if (deAcum[t]) grupe.add(unde); continue }
      const gata = pregateste(fd, unde)
      if (gata) { tab[t] = gata; grupe.add(unde) } else if (deAcum[t]) tab[t] = deAcum[t]
    }
    nou.bgByTab = tab
  }

  const ordine: GrupSetari[] = ['culori', 'fundal', 'fundalImnuri', 'fundalBiblia', 'interfata', 'acompaniament', 'biserica']
  return { setari: nou, grupe: ordine.filter(g => grupe.has(g)), lipsa }
}
