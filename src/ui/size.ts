import type { Obj } from '../core/types';
import { R_EARTH, R_SUN, num } from '../core/units';

const NS = 'http://www.w3.org/2000/svg';
const el = (t: string, a: Record<string, string | number>) => {
  const n = document.createElementNS(NS, t);
  for (const [k, v] of Object.entries(a)) n.setAttribute(k, String(v));
  return n;
};

/** Dos discos a la misma escala: el objeto y una referencia conocida (la Tierra o el Sol). */
export function sizeFigure(o: Obj): HTMLElement | null {
  const star = o.kind === 'estrella' || o.kind === 'sol';
  if (!star && !['planeta', 'enano', 'luna', 'exoplaneta'].includes(o.kind)) return null;
  if (o.id === 'tierra') return null;
  const [ref, name, color] = o.kind === 'sol' || !star ? [R_EARTH, 'la Tierra', '#6ea8ff'] : [R_SUN, 'el Sol', '#ffd08a'];
  const of = name === 'el Sol' ? 'del Sol' : `de ${name}`;
  const k = o.radius / ref;
  if (k < 0.012) return null;
  const W = 330;
  const H = 108;
  const big = Math.max(1, k);
  // Si la diferencia es enorme, el mayor se sale del recuadro y se ve solo su borde.
  let r = 46;
  if (r / big < 1.6 || r / (big / Math.min(1, k)) < 1.6) r = 1.6 * (big / Math.min(1, k));
  const ro = k >= 1 ? r : r * k;
  const rr = k >= 1 ? r / k : r;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'talla-dibujo', 'aria-hidden': 'true' });
  const edge = Math.min(ro * 2, 150);
  svg.append(el('circle', { cx: edge - ro, cy: ro > 54 ? H / 2 : H - 6 - ro, r: ro, fill: o.color, opacity: 0.92 }));
  svg.append(el('circle', { cx: edge + 26 + Math.min(rr, 60), cy: ro > 54 ? H / 2 : H - 6 - rr, r: rr, fill: color, opacity: 0.92 }));
  const text = k >= 1 ? `${num(k, 3)} veces más ancho que ${name}` : k > 0.1 ? `${num(k * 100, 2)} % del diámetro ${of}` : `Caben ${num(1 / k, 2)} a lo ancho ${of}`;
  const f = document.createElement('figure');
  f.className = 'talla';
  const cap = document.createElement('figcaption');
  cap.textContent = Math.abs(k - 1) < 0.02 ? `Casi del mismo tamaño que ${name}` : text;
  f.append(svg, cap);
  return f;
}
