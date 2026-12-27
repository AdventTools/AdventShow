// ═════════════════════════════════════════════════════════════════════════════
// Recunoașterea ecranelor după ele însele, nu după numărul dat de sistem.
//
// Pe Windows, `Display.id` vine din ordinea ecranelor (\\.\DISPLAY1, 2, ...). Când
// Windows reface ordinea (driver, cablu mutat, ieșire din standby), numerele se
// schimbă între ele și un ecran ales după număr ajunge pe alt monitor. Aici un
// ecran e ținut minte după ce spune monitorul despre sine: numele (din EDID, ex.
// „EPSON PJ”), dacă e ecranul laptopului și rezoluția nativă; numărul și poziția
// rămân doar ca să deosebim două monitoare identice — și acolo hotărăște ordinea
// dată de Windows, singura informație care le deosebește.
// ═════════════════════════════════════════════════════════════════════════════

/** Ce păstrăm despre un ecran ca să-l regăsim după o repornire sau o reordonare. */
export interface EcranSalvat {
  label: string
  /** rezoluția nativă, în pixeli reali (nu se schimbă cu scalarea din Windows) */
  w: number
  h: number
  internal: boolean
  x: number
  y: number
  id: number
}

/** Doar câmpurile din `Electron.Display` de care avem nevoie (testabil fără Electron). */
export interface EcranViu {
  id: number
  label: string
  internal: boolean
  scaleFactor: number
  size: { width: number; height: number }
  bounds: { x: number; y: number; width: number; height: number }
}

export function descrie(d: EcranViu): EcranSalvat {
  return {
    label: (d.label ?? '').trim(),
    w: Math.round(d.size.width * d.scaleFactor),
    h: Math.round(d.size.height * d.scaleFactor),
    internal: !!d.internal,
    x: d.bounds.x,
    y: d.bounds.y,
    id: d.id,
  }
}

const acelasiModel = (a: EcranSalvat, b: EcranSalvat) =>
  a.label === b.label && a.internal === b.internal

/**
 * Ecranul conectat acum care e cel salvat, sau `undefined` dacă nu e conectat.
 * Numele și „e al laptopului” trebuie să se potrivească; între mai multe potriviri
 * hotărăsc, în ordine: aceeași rezoluție, același număr de la sistem, poziția cea
 * mai apropiată.
 */
export function gaseste<T extends EcranViu>(s: EcranSalvat, ecrane: T[]): T | undefined {
  const cand = ecrane.filter(d => acelasiModel(descrie(d), s))
  if (cand.length <= 1) return cand[0]
  const scor = (d: T) => {
    const e = descrie(d)
    return (e.w === s.w && e.h === s.h ? 0 : 1_000_000_000)
      + (e.id === s.id ? 0 : 100_000_000)
      + Math.abs(e.x - s.x) + Math.abs(e.y - s.y)
  }
  return [...cand].sort((a, b) => scor(a) - scor(b))[0]
}

/**
 * Mai e conectat un ecran pe care nu-l putem deosebi de acesta după ce spune
 * despre sine (același nume, aceeași rezoluție, ambele externe sau ambele interne).
 */
export function areGeaman(d: EcranViu, ecrane: EcranViu[]): boolean {
  const e = descrie(d)
  return ecrane.some(o => {
    if (o.id === d.id) return false
    const x = descrie(o)
    return acelasiModel(x, e) && x.w === e.w && x.h === e.h
  })
}
