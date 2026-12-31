import { L, LANG, LOCALE } from './lang';
/** Constantes físicas y formato de magnitudes. La unidad interna de longitud es el kilómetro. */
export const AU = 149_597_870.7;
export const LY = 9.4607304725808e12;
export const PC = 3.0856775814913673e13;
export const KPC = PC * 1e3;
export const MPC = PC * 1e6;
export const R_SUN = 695_700;
export const R_EARTH = 6_371;
export const R_JUP = 69_911;
export const DAY = 86_400_000;
/** Radio de Schwarzschild del Sol (km). */
export const RS_SUN = 2.95325;

const nf = (d: number) => new Intl.NumberFormat(LOCALE, { maximumFractionDigits: d, useGrouping: true });
const cache = new Map<number, Intl.NumberFormat>();

/** Número con cifras significativas razonables y separador de miles. */
export function num(x: number, sig = 3): string {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const mag = Math.floor(Math.log10(Math.abs(x)));
  const d = Math.max(0, Math.min(8, sig - 1 - mag));
  let f = cache.get(d);
  if (!f) cache.set(d, (f = nf(d)));
  const p = 10 ** (sig - 1 - mag);
  return f.format(mag >= sig ? Math.round(x * p) / p : x);
}

/** El español cuenta de millón en millón; el inglés, de mil en mil: un «billion» son mil millones. */
const SCALES: [number, string, string][] = LANG === 'es'
  ? [[1e12, 'billón', 'billones'], [1e6, 'millón', 'millones']]
  : [[1e15, 'quadrillion', 'quadrillion'], [1e12, 'trillion', 'trillion'], [1e9, 'billion', 'billion'], [1e6, 'million', 'million']];
/** Cantidad con su unidad en singular o en plural. */
const count = (n: string, one: string, many: string) => `${n} ${n === '1' ? one : many}`;

/** 4 500 000 000 → «4500 millones». */
export function big(x: number, sig = 3): string {
  for (const [v, one, many] of SCALES) {
    if (Math.abs(x) >= v) {
      return count(num(x / v, sig), one, many);
    }
  }
  return num(x, sig);
}

/** Distancia en la unidad que usaría un astrónomo a esa escala. */
export function dist(km: number, sig = 3): string {
  const a = Math.abs(km);
  if (a < 1) return `${num(km * 1000, sig)} m`;
  if (a < 1e6) return `${num(km, sig)} km`;
  if (a < 0.1 * AU) return L(`${big(km, sig)} de km`, `${big(km, sig)} km`);
  if (a < 0.2 * LY) return `${num(km / AU, sig)} ${L('ua', 'au')}`;
  const ly = km / LY;
  if (ly < 1e6) return count(num(ly, sig), L('año luz', 'light-year'), L('años luz', 'light-years'));
  return L(`${big(ly, sig)} de años luz`, `${big(ly, sig)} light-years`);
}

/** Velocidad (km/s): en veces la de la luz cuando se le acerca o la supera. */
export function speed(kms: number): string {
  const c = kms / 299_792.458;
  if (c < 0.1) return `${num(kms, 2)} km/s`;
  const n = big(c, 2);
  if (LANG === 'en') return n === '1' ? 'the speed of light' : `${n} times the speed of light`;
  return `${n} ${/ill/.test(n) ? 'de ' : ''}${n === '1' ? 'vez' : 'veces'} la luz`;
}

/** Tiempo que tarda la luz en recorrer una distancia. */
export function lightTime(km: number): string {
  const s = km / 299_792.458;
  if (s < 1) return `${num(s * 1000, 3)} ms`;
  if (s < 90) return `${num(s, 3)} s`;
  if (s < 5400) return `${num(s / 60, 3)} min`;
  if (s < 172_800) return `${num(s / 3600, 3)} h`;
  if (s < 3.15576e7) return `${num(s / 86_400, 3)} ${L('días', 'days')}`;
  const y = s / 3.15576e7;
  if (y < 1e6) return count(num(y, 3), L('año', 'year'), L('años', 'years'));
  return L(`${big(y, 3)} de años`, `${big(y, 3)} years`);
}

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** smoothstep sobre el logaritmo: útil para fundidos que dependen de la distancia. */
export const logSmooth = (a: number, b: number, x: number) => smooth(Math.log(a), Math.log(b), Math.log(Math.max(x, 1e-30)));

/** Generador determinista (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r());
}
