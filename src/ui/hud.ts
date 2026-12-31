import { L } from '../core/lang';
import { dist, speed } from '../core/units';
import type { Engine } from '../engine';
import { GEAR, type Pilot } from '../pilot';
import { h, icon } from './dom';

/** Mandos e instrumentos del vuelo libre. */
export class Hud {
  readonly el: HTMLElement;
  readonly sight: HTMLElement;
  readonly stick: HTMLElement;
  onExit?: () => void;
  onAhead?: () => void;
  private v = h('output', { class: 'mando-velocidad' });
  private n = h('p', { class: 'mando-cerca' });
  private gear = h('input', { type: 'range', min: -GEAR, max: GEAR, step: 0.05, 'aria-label': L('Potencia', 'Power') });
  private auto = h('button', { type: 'button', class: 'secundario', 'aria-pressed': 'false', title: L('Espacio', 'Space') }, L('Avanzar solo', 'Keep moving forward'));
  private tip = h('p', { class: 'mando-ayuda' });
  private label = h('button', { type: 'button', class: 'mira-nombre' });
  private knob = h('i');
  private t = 0;

  constructor(private e: Engine, private p: Pilot) {
    this.gear.addEventListener('input', () => (p.gear = +this.gear.value));
    this.auto.addEventListener('click', () => (p.cruise = !p.cruise));
    this.label.addEventListener('click', () => this.onAhead?.());
    const step = (d: number, name: string, g: 'menos' | 'mas') => h('button', { type: 'button', class: 'icono', 'aria-label': name, title: name, onclick: () => p.shift(d) }, icon(g));
    this.el = h('section', { id: 'mando', 'aria-label': L('Vuelo libre', 'Free flight') }, this.tip,
      h('div', { class: 'mando-lectura' }, this.v, this.n),
      h('div', { class: 'mando-botones' },
        h('div', { class: 'mando-marcha' }, step(-0.25, L('Más despacio', 'Slower'), 'menos'), this.gear, step(0.25, L('Más rápido', 'Faster'), 'mas')),
        this.auto, h('button', { type: 'button', class: 'principal', title: 'Esc', onclick: () => this.onExit?.() }, L('Terminar vuelo', 'End flight'))));
    this.sight = h('div', { id: 'mira' }, this.label);
    this.stick = h('div', { id: 'palanca', 'aria-hidden': 'true' }, this.knob);
    this.bindStick();
  }
  start(coarse: boolean) {
    this.t = 0;
    this.tip.textContent = coarse
      ? L('Mueve la palanca para avanzar y arrastra el cielo para girar.', 'Move the stick to go forward and drag the sky to turn.')
      : L('Muévete con W A S D, sube y baja con R y F, y arrastra o usa las flechas para girar. Mayús acelera; la rueda cambia la potencia.', 'Move with W A S D, go up and down with R and F, and drag or use the arrows to turn. Shift speeds you up; the wheel changes the power.');
    this.tip.classList.add('visible');
  }
  private bindStick() {
    const { stick, p, knob } = this;
    let id = -1;
    const set = (x: number, y: number) => {
      const l = Math.hypot(x, y);
      const k = l > 1 ? 1 / l : 1;
      p.stick.x = x * k;
      p.stick.y = y * k;
      knob.style.transform = `translate(${(p.stick.x * 34).toFixed(1)}px,${(p.stick.y * 34).toFixed(1)}px)`;
    };
    const move = (ev: PointerEvent) => {
      const b = stick.getBoundingClientRect();
      set((ev.clientX - b.left - b.width / 2) / 46, (ev.clientY - b.top - b.height / 2) / 46);
    };
    stick.addEventListener('pointerdown', (ev) => {
      id = ev.pointerId;
      stick.setPointerCapture(id);
      move(ev);
    });
    stick.addEventListener('pointermove', (ev) => ev.pointerId === id && move(ev));
    const end = (ev: PointerEvent) => ev.pointerId === id && ((id = -1), set(0, 0));
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
  }
  update(dt: number) {
    const { p, e } = this;
    this.t += dt;
    if (this.t > 12) this.tip.classList.remove('visible');
    this.sight.style.transform = `translate(${((e.cssW / 2) * (1 + e.rig.shift.x)).toFixed(1)}px,${((e.cssH / 2) * (1 - e.rig.shift.y)).toFixed(1)}px)`;
    if (e.frame % 5) return;
    this.v.textContent = p.speed > 1e-3 ? speed(p.speed) : L('Detenida', 'Stopped');
    this.n.textContent = p.near ? L(`Lo más cercano: ${p.near}, a ${dist(p.nearDist)}`, `Closest: ${p.near}, ${dist(p.nearDist)} away`) : '';
    if (document.activeElement !== this.gear) this.gear.value = String(p.gear);
    this.auto.setAttribute('aria-pressed', String(p.cruise));
    this.label.textContent = p.ahead ? L(`${p.ahead.name}, a ${dist(p.aheadDist)}`, `${p.ahead.name}, ${dist(p.aheadDist)} away`) : '';
    this.sight.classList.toggle('apunta', !!p.ahead);
  }
}
