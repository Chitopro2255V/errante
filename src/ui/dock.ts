import { L } from '../core/lang';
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
    this.figs = h('button', { type: 'button', class: 'secundario', onclick: () => ((sky.figures = !sky.figures), this.sync()) }, L('Dibujos', 'Drawings'));
    this.el = h('section', { id: 'cielo', 'aria-label': L('Constelaciones', 'Constellations'), inert: true }, this.tip,
      h('div', { class: 'cielo-botones' },
        h('label', {}, h('span', { class: 'oculto' }, L('Tradición', 'Tradition')), this.select),
        this.figs,
        h('button', { type: 'button', class: 'secundario', onclick: () => this.onAll?.() }, L('Ver todas', 'See all')),
        h('button', { type: 'button', class: 'principal', title: 'Esc', onclick: () => this.onExit?.() }, L('Salir', 'Exit'))));
  }
  start(coarse: boolean) {
    this.t = 0;
    this.el.inert = false;
    this.tip.textContent = coarse ? L('Arrastra para mirar alrededor, pellizca para acercarte y toca una constelación.', 'Drag to look around, pinch to zoom in and tap a constellation.') : L('Arrastra para mirar alrededor, acércate con la rueda y pulsa una constelación para conocerla.', 'Drag to look around, zoom in with the wheel and click a constellation to learn about it.');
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
