import type { Atlas, Entry } from '../atlas';
import { h, icon } from './dom';

export const GROUPS: [string, string[]][] = [
  ['Sistema solar', ['sol', 'tierra', 'luna', 'marte', 'jupiter', 'saturno', 'pluton', 'europa', 'titan', 'voyager1']],
  ['Estrellas', ['alfa-centauri', 'sirio', 'betelgeuse', 'rigel', 'polaris', 'eta-carinae', 'stephenson-2-18']],
  ['Constelaciones', ['con-ori', 'con-uma', 'con-cas', 'con-sco', 'con-cru', 'con-cyg', 'con-leo']],
  ['Otros mundos', ['trappist-1', 'proxima-centauri', 'kepler-90', 'kepler-16', 'hd-189733', '55-cancri', 'hr-8799']],
  ['Nebulosas y cúmulos', ['nebulosa-de-orion', 'nebulosa-de-carina', 'nebulosa-del-aguila', 'nebulosa-del-cangrejo', 'nebulosa-del-anillo', 'nebulosa-de-la-helice', 'ojo-de-gato', 'pleyades']],
  ['Agujeros negros y púlsares', ['sgr-a', 'm87-agujero', 'cygnus-x-1', 'gaia-bh1', 'ton-618', 'pulsar-del-cangrejo', 'magnetar-sgr-1806']],
  ['Galaxias', ['via-lactea', 'andromeda', 'remolino', 'sombrero', 'ngc1300', 'cigarro', 'centaurus-a', 'antennae', 'm87']],
  ['Lo más grande', ['grupo-local', 'cumulo-de-virgo', 'laniakea', 'vacio-de-bootes', 'universo-observable']],
];

/** Buscador y catálogo de destinos en un solo diálogo. */
export class Search {
  readonly el: HTMLDialogElement;
  onPick?: (e: Entry) => void;
  onId?: (id: string) => void;
  private input: HTMLInputElement;
  private list = h('ul', { id: 'resultados', role: 'listbox', 'aria-label': 'Resultados' });
  private home = h('div', { class: 'destinos' });
  private none = h('p', { class: 'vacio', role: 'status' });
  private hits: Entry[] = [];
  private cur = 0;
  private built = false;
  constructor(private atlas: Atlas, private ready: () => boolean) {
    this.input = h('input', { type: 'search', placeholder: 'Un planeta, una estrella, NGC 1300…', 'aria-label': 'Buscar en el universo', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'resultados', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    this.input.addEventListener('input', () => this.run());
    this.input.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        this.mark(this.cur + (ev.key === 'ArrowDown' ? 1 : -1));
      } else if (ev.key === 'Enter' && this.hits[this.cur]) {
        ev.preventDefault();
        this.pick(this.hits[this.cur]);
      }
    });
    this.el = h('dialog', { id: 'buscador', 'aria-label': 'Buscar' },
      h('div', { class: 'buscador-linea' }, icon('buscar'), this.input, h('button', { class: 'icono', type: 'button', 'aria-label': 'Cerrar el buscador', onclick: () => this.el.close() }, icon('cerrar'))),
      h('div', { class: 'buscador-cuerpo' }, this.list, this.none, this.home));
    this.el.addEventListener('click', (ev) => ev.target === this.el && this.el.close());
  }
  open() {
    if (this.el.open) return;
    if (!this.built && this.ready()) this.build();
    this.input.value = '';
    this.run();
    this.el.showModal();
    this.input.focus();
  }
  private build() {
    this.built = true;
    this.home.replaceChildren(...GROUPS.map(([t, ids]) => h('section', {}, h('h3', {}, t), h('div', {}, ...ids.map((id) => {
      const o = this.atlas.get(id);
      return o ? h('button', { type: 'button', onclick: () => (this.el.close(), this.onId?.(id)) }, h('i', { style: `--c:${o.color}` }), o.name) : null;
    })))));
  }
  private pick(e: Entry) {
    this.el.close();
    this.onPick?.(e);
  }
  private run() {
    const q = this.input.value.trim();
    this.hits = q ? this.atlas.search(q) : [];
    this.home.hidden = !!q;
    this.list.hidden = !this.hits.length;
    this.input.setAttribute('aria-expanded', String(!!this.hits.length));
    this.none.hidden = !q || !!this.hits.length;
    this.none.textContent = !this.ready() ? 'Los catálogos aún se están cargando. Por ahora puedes buscar en el sistema solar.' : `Nada en el catálogo coincide con «${q}». Prueba con un nombre común, o con un número como HIP 11767 o NGC 1300.`;
    this.list.replaceChildren(...this.hits.map((e, i) => h('li', { role: 'option', id: `r-${i}`, onclick: () => this.pick(e), onpointermove: () => this.mark(i, false) }, h('i', { style: `--c:${e.color}` }), h('span', {}, e.name), h('small', {}, e.sub))));
    this.mark(0);
  }
  private mark(i: number, scroll = true) {
    if (!this.hits.length) return;
    const items = this.list.children;
    items[this.cur]?.removeAttribute('aria-selected');
    this.cur = (i + this.hits.length) % this.hits.length;
    const li = items[this.cur];
    li.setAttribute('aria-selected', 'true');
    this.input.setAttribute('aria-activedescendant', li.id);
    if (scroll) li.scrollIntoView({ block: 'nearest' });
  }
}
