import { L, LANG } from '../core/lang';
import { Vector3 } from 'three';
import { CEL_NORTH } from '../core/frames';
import { CULTURES, type Culture } from '../data/skylore';
import type { Con, Sky } from '../scene/sky';
import { norm } from '../atlas';
import { h, icon } from './dom';

const v = new Vector3();
const NS = 'http://www.w3.org/2000/svg';
const f1 = (x: number) => x.toFixed(1);

/** Carta pequeña con las posiciones reales: norte arriba y este a la izquierda, como se ve en el cielo. */
export function chart(sky: Sky, c: Con): SVGSVGElement {
  const east = new Vector3().crossVectors(CEL_NORTH, c.dir);
  if (east.lengthSq() < 1e-4) east.set(1, 0, 0);
  east.normalize();
  const north = new Vector3().crossVectors(c.dir, east).normalize();
  const xy = new Map<number, [number, number]>();
  let R = 0.012;
  for (const i of c.stars) {
    sky.star(i, v).normalize();
    // Proyección estereográfica: conserva las formas incluso en las figuras enormes.
    const k = 2 / (1 + v.dot(c.dir));
    const p: [number, number] = [-v.dot(east) * k, -v.dot(north) * k];
    xy.set(i, p);
    R = Math.max(R, Math.hypot(...p));
  }
  const s = 42 / R;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-50 -50 100 100');
  svg.setAttribute('aria-hidden', 'true');
  let d = '';
  for (let i = 0; i < c.s.length; i += 2) {
    const a = xy.get(c.s[i])!;
    const b = xy.get(c.s[i + 1])!;
    if (c.s[i] !== c.s[i + 1]) d += `M${f1(a[0] * s)} ${f1(a[1] * s)}L${f1(b[0] * s)} ${f1(b[1] * s)}`;
  }
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  for (const [i, p] of xy) {
    const o = document.createElementNS(NS, 'circle');
    o.setAttribute('cx', f1(p[0] * s));
    o.setAttribute('cy', f1(p[1] * s));
    o.setAttribute('r', Math.max(0.8, 3.7 - sky.mag(i) * 0.55).toFixed(2));
    svg.append(o);
  }
  return svg;
}

/** Todas las constelaciones de cada tradición, dibujadas. */
export class Charts {
  readonly el: HTMLDialogElement;
  onPick?: (c: Con) => void;
  private tabs = h('nav', { class: 'cartas-tradiciones', 'aria-label': L('Tradiciones', 'Traditions') });
  private title = h('h2', { id: 'cartas-titulo' });
  private intro = h('p', { class: 'cartas-intro' });
  private credit = h('p', { class: 'cartas-credito' });
  private find: HTMLInputElement;
  private grid = h('ul', { class: 'cartas' });
  private none = h('p', { class: 'vacio', role: 'status' });
  private body: HTMLElement;
  private items: { c: Con; el: HTMLElement; key: string }[] = [];
  private culture: Culture = CULTURES[0];
  private seen: IntersectionObserver;

  constructor(private sky: Sky) {
    this.tabs.append(...CULTURES.map((c) => h('button', { type: 'button', 'data-c': c.id, onclick: () => void this.fill(c.id) }, c.name, ' ', h('small', {}, String(c.count)))));
    this.find = h('input', { type: 'search', placeholder: L('Filtrar por nombre', 'Filter by name'), 'aria-label': L('Filtrar por nombre', 'Filter by name'), autocomplete: 'off', spellcheck: 'false' });
    this.find.addEventListener('input', () => this.filter());
    this.body = h('div', { class: 'cartas-cuerpo' }, h('div', { class: 'cartas-cabeza' }, this.title, this.intro, this.find), this.grid, this.none, this.credit);
    this.el = h('dialog', { id: 'cartas', 'aria-labelledby': 'cartas-titulo' },
      h('button', { class: 'icono', type: 'button', 'aria-label': L('Cerrar', 'Close'), onclick: () => this.el.close() }, icon('cerrar')), this.tabs, this.body);
    this.el.addEventListener('click', (ev) => ev.target === this.el && this.el.close());
    // Cada carta se dibuja al asomar: China tiene más de trescientas.
    this.seen = new IntersectionObserver((es) => es.forEach((x) => {
      if (!x.isIntersecting) return;
      this.seen.unobserve(x.target);
      const it = this.items.find((i) => i.el === x.target);
      it?.el.firstElementChild!.prepend(chart(this.sky, it.c));
    }), { root: this.body, rootMargin: '300px' });
  }
  async show(id: string) {
    if (!this.el.open) this.el.showModal();
    await this.fill(id);
  }
  private async fill(id: string) {
    const c = CULTURES.find((x) => x.id === id) ?? CULTURES[0];
    this.culture = c;
    for (const b of this.tabs.children) {
      const on = (b as HTMLElement).dataset.c === c.id;
      b.setAttribute('aria-current', String(on));
      // Solo desplaza la lista de tradiciones, no el diálogo entero.
      if (on) this.tabs.scrollTo({ left: (b as HTMLElement).offsetLeft - 60, top: (b as HTMLElement).offsetTop - 120, behavior: 'smooth' });
    }
    this.title.textContent = c.name;
    this.intro.textContent = c.intro;
    this.credit.textContent = c.credit;
    this.find.hidden = c.count < 25;
    this.find.value = '';
    let set: Con[];
    try {
      set = await this.sky.load(c.id);
    } catch {
      this.grid.replaceChildren();
      this.none.hidden = false;
      this.none.textContent = L('No se ha podido cargar esta tradición. Comprueba la conexión y vuelve a elegirla.', 'This tradition could not be loaded. Check your connection and choose it again.');
      return;
    }
    if (this.culture !== c) return;
    this.seen.disconnect();
    const sorted = [...set];
    if (c.id === 'moderna') sorted.sort((a, b) => a.name.localeCompare(b.name, LANG));
    this.items = sorted.map((con) => ({
      c: con, key: norm(`${con.name} ${con.other} ${con.native} ${con.said}`),
      el: h('li', {}, h('button', { type: 'button', onclick: () => (this.el.close(), this.onPick?.(con)) }, h('span', {}, con.name), con.native || con.said ? h('small', {}, [con.native, con.said].filter(Boolean).join(', ')) : null)),
    }));
    this.grid.replaceChildren(...this.items.map((i) => i.el));
    this.items.forEach((i) => this.seen.observe(i.el));
    this.body.scrollTop = 0;
    this.filter();
  }
  private filter() {
    const k = norm(this.find.value);
    let n = 0;
    for (const i of this.items) {
      const ok = !k || i.key.includes(k);
      i.el.hidden = !ok;
      if (ok) n++;
    }
    this.none.hidden = n > 0;
    this.none.textContent = L(`Ninguna se llama así en esta tradición. Prueba con otra palabra o cambia de tradición.`, `Nothing in this tradition has that name. Try another word or switch traditions.`);
  }
}
