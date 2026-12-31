import { L } from '../core/lang';
import { TOUR } from '../data/tour';
import { h, icon, reduced } from './dom';

/** Recorrido guiado: avanza solo, y se puede pausar o llevar a mano. */
export class Tour {
  readonly el: HTMLElement;
  active = false;
  i = 0;
  onStop?: (i: number) => void;
  onEnd?: () => void;
  private title = h('h2', { tabindex: -1 });
  private text = h('p', { class: 'recorrido-texto' });
  private count = h('p', { class: 'recorrido-cuenta' });
  private next = h('button', { type: 'button', class: 'principal' });
  private prev: HTMLButtonElement;
  private hold: HTMLButtonElement;
  private auto = !reduced();
  private t = 0;
  private arrived = false;
  constructor() {
    this.next.addEventListener('click', () => this.go(this.i + 1));
    this.prev = h('button', { type: 'button', class: 'texto', onclick: () => this.go(this.i - 1) }, L('Anterior', 'Previous'));
    this.hold = h('button', { type: 'button', class: 'icono', onclick: () => this.setAuto(!this.auto) });
    this.el = h('section', { id: 'recorrido', 'aria-label': L('Recorrido guiado', 'Guided tour'), inert: true }, this.count, this.title, this.text,
      h('div', { class: 'recorrido-botones' }, this.next, this.prev, this.hold, h('button', { type: 'button', class: 'texto', onclick: () => this.stop() }, L('Salir', 'Exit'))));
    this.setAuto(this.auto);
  }
  private setAuto(v: boolean) {
    this.auto = v;
    this.hold.replaceChildren(icon(v ? 'pausa' : 'seguir'));
    this.hold.title = v ? L('Dejar de avanzar solo', 'Stop advancing automatically') : L('Avanzar solo', 'Advance automatically');
    this.hold.setAttribute('aria-label', this.hold.title);
  }
  start(i = 0) {
    this.active = true;
    this.el.inert = false;
    this.el.classList.add('visible');
    this.go(i);
  }
  stop() {
    if (!this.active) return;
    this.active = false;
    this.el.inert = true;
    this.el.classList.remove('visible');
    this.onEnd?.();
  }
  go(i: number) {
    if (!this.active) return;
    if (i >= TOUR.length) return this.stop();
    this.i = Math.max(0, i);
    const s = TOUR[this.i];
    this.t = 0;
    this.arrived = false;
    this.title.textContent = s.title;
    this.text.textContent = s.text;
    this.count.textContent = L(`Parada ${this.i + 1} de ${TOUR.length}`, `Stop ${this.i + 1} of ${TOUR.length}`);
    this.next.textContent = this.i === TOUR.length - 1 ? L('Explorar por mi cuenta', 'Explore on my own') : L(`Seguir a ${TOUR[this.i + 1].title.replace(/^(La|El|Los|Las|Lo) /, (x) => x.toLowerCase())}`, `Next: ${TOUR[this.i + 1].title.replace(/^The /, 'the ')}`).replace(' a el ', ' al ');
    this.prev.disabled = this.i === 0;
    this.el.classList.remove('entra');
    void this.el.offsetWidth;
    this.el.classList.add('entra');
    this.onStop?.(this.i);
  }
  arrive() {
    this.arrived = true;
  }
  update(dt: number) {
    if (!this.active) return;
    const need = 6 + TOUR[this.i].text.length / 17;
    if (this.auto && this.arrived && this.i < TOUR.length - 1) this.t += dt;
    this.next.style.setProperty('--avance', this.auto ? String(Math.min(1, this.t / need)) : '0');
    if (this.t >= need) this.go(this.i + 1);
  }
}
