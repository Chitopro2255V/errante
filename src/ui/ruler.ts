import { L } from '../core/lang';
import { AU, LY, clamp, dist } from '../core/units';
import type { Engine } from '../engine';
import { h } from './dom';

export interface Mark { at: number; name: string; id: string; dist?: number }
/** Hitos de la regla: ancho de la vista (km) y a dónde lleva cada uno. */
export const MARKS: Mark[] = [
  { at: 1.75e4, name: L('Tierra', 'Earth'), id: 'tierra' },
  { at: 1.1e6, name: L('Órbita de la Luna', 'Moon\'s orbit'), id: 'tierra', dist: 1.35e6 },
  { at: 6e8, name: L('Planetas interiores', 'Inner planets'), id: 'sol', dist: 5.2 * AU },
  { at: 1e10, name: L('Sistema solar', 'Solar system'), id: 'sol', dist: 78 * AU },
  { at: 1.6 * LY, name: L('Nube de Oort', 'Oort cloud'), id: 'sol', dist: 0.95 * LY },
  { at: 60 * LY, name: L('Estrellas vecinas', 'Nearby stars'), id: 'sol', dist: 60 * LY },
  { at: 1.1e18, name: L('Vía Láctea', 'Milky Way'), id: 'via-lactea' },
  { at: 5e19, name: L('Grupo Local', 'Local Group'), id: 'grupo-local' },
  { at: 5e21, name: 'Laniakea', id: 'laniakea' },
  { at: 9e23, name: L('Universo observable', 'Observable universe'), id: 'universo-observable' },
];
const LO = 1.4;
const HI = 24.35;

/** Regla logarítmica: 23 órdenes de magnitud, del tamaño de una ciudad al horizonte cósmico. */
export class Ruler {
  readonly el: HTMLElement;
  onMark?: (m: Mark) => void;
  private hand = h('div', { class: 'regla-mano' });
  private value = h('span');
  private marks: { m: Mark; el: HTMLElement; y: number }[] = [];
  private bar: HTMLElement;
  private last = '';
  private drag = false;
  private live = 4;
  private lg = 0;
  constructor(private e: Engine) {
    this.hand.append(this.value);
    const ticks = h('div', { class: 'regla-marcas', 'aria-hidden': 'true' });
    for (let d = Math.ceil(LO); d <= HI; d++) ticks.append(h('i', { class: d % 3 === 0 ? 'mayor' : '', style: `top:${this.y(d)}%` }));
    this.bar = h('div', { class: 'regla-barra', role: 'slider', tabindex: 0, 'aria-orientation': 'vertical', 'aria-label': L('Escala de la vista', 'Scale of the view'), 'aria-valuemin': 0, 'aria-valuemax': 100 }, ticks, this.hand);
    this.el = h('nav', { id: 'regla', 'aria-label': L('Escalas del universo', 'Scales of the universe') }, this.bar);
    for (const m of MARKS) {
      const y = this.y(Math.log10(m.at));
      const b = h('button', { type: 'button', class: 'regla-hito', style: `top:${y}%`, onclick: () => this.onMark?.(m) }, m.name);
      this.marks.push({ m, el: b, y });
      this.el.append(b);
    }
    const at = (ev: PointerEvent) => {
      const r = this.bar.getBoundingClientRect();
      this.set(LO + (1 - clamp((ev.clientY - r.top) / r.height)) * (HI - LO));
    };
    this.bar.addEventListener('pointerdown', (ev) => {
      this.drag = true;
      this.bar.setPointerCapture(ev.pointerId);
            at(ev);
    });
    this.bar.addEventListener('pointermove', (ev) => this.drag && at(ev));
    const end = () => (this.drag = false);
    this.bar.addEventListener('pointerup', end);
    this.bar.addEventListener('pointercancel', end);
    this.bar.addEventListener('keydown', (ev) => {
      const s = { ArrowUp: 1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[ev.key];
      if (!s) return;
      ev.preventDefault();
      ev.stopPropagation();
      this.set(Math.log10(this.width) + s * 0.5);
    });
  }
  private y = (lg: number) => (1 - (lg - LO) / (HI - LO)) * 100;
  private get k() {
    return 2 * Math.tan((this.e.rig.cam.fov * Math.PI) / 360);
  }
  /** Alto de la vista a la distancia del objeto enfocado (km). */
  get width() {
    return this.e.rig.dist * this.k;
  }
  private set(lg: number) {
    const { rig } = this.e;
    if (rig.flight) return;
    rig.idle = 0;
    rig.goal = clamp(10 ** lg / this.k, rig.minDist(), 1.15e24);
  }
  update(dt: number) {
    // Los nombres aparecen mientras la escala cambia y se retiran después.
    const now = Math.log10(this.width);
    if (Math.abs(now - this.lg) > 0.004) this.live = 2.2;
    this.lg = now;
    this.live = Math.max(0, this.live - dt);
    this.el.classList.toggle('viva', this.live > 0 || this.drag);
    const lg = clamp(Math.log10(this.width), LO, HI);
    const y = this.y(lg);
    this.hand.style.top = `${y.toFixed(2)}%`;
    const t = dist(this.width, 2);
    if (t !== this.last) {
      this.last = t;
      this.value.textContent = t;
      this.bar.setAttribute('aria-valuetext', L(`La vista abarca ${t}`, `The view spans ${t}`));
      this.bar.setAttribute('aria-valuenow', (100 - y).toFixed(0));
    }
    for (const m of this.marks) m.el.classList.toggle('cerca', Math.abs(m.y - y) < 2.7);
  }
}
