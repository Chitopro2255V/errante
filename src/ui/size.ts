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
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'talla-dibujo', 'aria-hidden': 'true' });
  const disc = (cx: number, cy: number, r: number, fill: string) => svg.append(el('circle', { cx, cy, r, fill, opacity: 0.92 }));
  const [cBig, cSmall] = k >= 1 ? [o.color, color] : [color, o.color];
  const ratio = Math.max(k, 1 / k);
  if (ratio < 22) {
    // Los dos discos completos, apoyados en la misma línea.
    const R = 46;
    if (k >= 1) disc(R, H - 6 - R, R, cBig), disc(2 * R + 26 + R / ratio, H - 6 - R / ratio, R / ratio, cSmall);
    else disc(R / ratio, H - 6 - R / ratio, R / ratio, cSmall), disc((2 * R) / ratio + 26 + R, H - 6 - R, R, cBig);
  } else {
    // Diferencia enorme: del mayor solo cabe el borde, como un horizonte.
    const r = 1.7;
    disc(W / 2, 34 + r * ratio, r * ratio, cBig);
    disc(W / 2, 18, r, cSmall);
  }
  const text = k >= 1 ? `${num(k, 3)} veces más ancho que ${name}` : k > 0.1 ? `${num(k * 100, 2)} % del diámetro ${of}` : `Caben ${num(1 / k, 2)} a lo ancho ${of}`;
  const f = document.createElement('figure');
  f.className = 'talla';
  const cap = document.createElement('figcaption');
  cap.textContent = Math.abs(k - 1) < 0.02 ? `Casi del mismo tamaño que ${name}` : text;
  f.append(svg, cap);
  return f;
}
