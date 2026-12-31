import { CULTURES } from '../data/skylore';
import type { Sky } from '../scene/sky';
import { h } from './dom';

/** Barra inferior del mirador de constelaciones. */
export class SkyDock {
  readonly el: HTMLElement;
  onAll?: () => void;
  onExit?: () => void;
  onCulture?: (id: string) => void;
  private select: HTMLSelectElement;
  private figs: HTMLButtonElement;
  private tip = h('p', { class: 'cielo-ayuda' });
  private t = 0;

  constructor(private sky: Sky) {
    this.select = h('select', { id: 'tradicion' }, ...CULTURES.map((c) => h('option', { value: c.id }, c.name)));
    this.select.addEventListener('change', () => this.onCulture?.(this.select.value));
    this.figs = h('button', { type: 'button', class: 'secundario', onclick: () => ((sky.figures = !sky.figures), this.sync()) }, 'Dibujos');
    this.el = h('section', { id: 'cielo', 'aria-label': 'Constelaciones', inert: true }, this.tip,
      h('div', { class: 'cielo-botones' },
        h('label', {}, h('span', { class: 'oculto' }, 'Tradición'), this.select),
        this.figs,
        h('button', { type: 'button', class: 'secundario', onclick: () => this.onAll?.() }, 'Ver todas'),
        h('button', { type: 'button', class: 'principal', title: 'Esc', onclick: () => this.onExit?.() }, 'Salir')));
  }
  start(coarse: boolean) {
    this.t = 0;
    this.el.inert = false;
    this.tip.textContent = coarse ? 'Arrastra para mirar alrededor, pellizca para acercarte y toca una constelación.' : 'Arrastra para mirar alrededor, acércate con la rueda y pulsa una constelación para conocerla.';
    this.tip.classList.add('visible');
    this.sync();
  }
  stop() {
    this.el.inert = true;
  }
  sync() {
    const { sky } = this;
    this.select.value = sky.culture.id;
    this.figs.hidden = !sky.cons.some((c) => c.fig);
    this.figs.setAttribute('aria-pressed', String(sky.figures));
  }
  update(dt: number) {
    if ((this.t += dt) > 11) this.tip.classList.remove('visible');
  }
}
