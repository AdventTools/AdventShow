import type { CSSProperties } from 'react';
import type { PresEffect, PresShape } from './vite-env';

// Efectele simple ale casetelor din prezentări (text sau imagine). Aceleași pe
// proiecție, în previzualizare și în editor; animațiile stau în index.css.
// Se mișcă doar transform și opacity, deci merg lin și pe laptopuri slabe.

export const PRES_EFFECTS: { id: PresEffect; label: string }[] = [
  { id: 'pulse', label: 'Puls' },
  { id: 'fadeIn', label: 'Apare încet' },
  { id: 'float', label: 'Plutește' },
  { id: 'blink', label: 'Clipește rar' },
];

// durata unui ciclu la viteza normală, în secunde
const DURATA: Record<PresEffect, number> = { pulse: 1.4, fadeIn: 1.2, float: 4, blink: 3 };
const VITEZA = { slow: 1.7, fast: 0.6 } as const;
const MISCARE: Record<PresEffect, string> = {
  pulse: 'ease-in-out infinite',
  fadeIn: 'ease-out 1 both',
  float: 'ease-in-out infinite',
  blink: 'linear infinite',
};

// cât de tare: [puțin, mediu, mult]. Distanțele în cqw (lățimea ecranului
// sau a previzualizării), ca mișcarea să arate la fel la orice mărime.
const TARIE: Record<PresEffect, [Record<string, string>, Record<string, string>, Record<string, string>]> = {
  pulse: [{ '--fx-scale': '1.06', '--fx-lo': '0.9' }, { '--fx-scale': '1.14', '--fx-lo': '0.8' }, { '--fx-scale': '1.3', '--fx-lo': '0.6' }],
  fadeIn: [{ '--fx-rise': '0cqw' }, { '--fx-rise': '1.5cqw' }, { '--fx-rise': '4cqw' }],
  float: [{ '--fx-rise': '0.6cqw' }, { '--fx-rise': '1.2cqw' }, { '--fx-rise': '2.4cqw' }],
  blink: [{ '--fx-lo': '0.6' }, { '--fx-lo': '0.3' }, { '--fx-lo': '0.05' }],
};

/** Stilul care pornește efectul casetei; gol dacă nu are efect. */
export function presEffectStyle(sh: Pick<PresShape, 'effect' | 'effectSpeed' | 'effectSize'>): CSSProperties {
  const fx = sh.effect;
  if (!fx || !DURATA[fx]) return {};
  const durata = DURATA[fx] * (sh.effectSpeed ? VITEZA[sh.effectSpeed] : 1);
  const tarie = TARIE[fx][sh.effectSize === 'small' ? 0 : sh.effectSize === 'large' ? 2 : 1];
  return { animation: `pres-fx-${fx} ${durata.toFixed(2)}s ${MISCARE[fx]}`, ...tarie } as CSSProperties;
}
