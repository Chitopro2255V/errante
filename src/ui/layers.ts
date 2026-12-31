import type { Options } from '../scene/context';
import { h } from './dom';

const ROWS: [keyof Options, string, string][] = [
  ['orbits', 'Órbitas', ''],
  ['labels', 'Nombres', ''],
  ['enlarge', 'Ampliar planetas y estrellas', 'A escala real casi todos serían puntos invisibles'],
  ['belts', 'Asteroides y nube de Oort', ''],
  ['constellations', 'Constelaciones', 'Las 88 oficiales, vistas desde el entorno del Sol'],
  ['deepsky', 'Nebulosas y cielo profundo', ''],
];
const CATS: [keyof Options, string, string, string][] = [
  ['exoplanets', 'Sistemas con exoplanetas', '3,803 estrellas con planetas confirmados', '#5fe0a8'],
  ['pulsars', 'Púlsares', '4,293 estrellas de neutrones', '#d38cff'],
  ['clusters', 'Cúmulos abiertos', '6,476 familias de estrellas', '#7cc4ff'],
];

export class Layers {
  readonly el: HTMLElement;
  onChange?: () => void;
  private boxes = new Map<keyof Options, HTMLInputElement>();
  constructor(private opt: Options) {
    const row = (k: keyof Options, name: string, sub: string, c?: string) => {
      const i = h('input', { type: 'checkbox', role: 'switch' });
      i.checked = opt[k];
      i.addEventListener('change', () => ((opt[k] = i.checked), this.onChange?.()));
      this.boxes.set(k, i);
      return h('label', {}, h('span', {}, c ? h('i', { style: `--c:${c}` }) : null, name, sub ? h('small', {}, sub) : null), i);
    };
    this.el = h('div', { id: 'capas', popover: 'auto', 'aria-label': 'Qué se muestra' },
      h('h2', {}, 'Qué se muestra'), ...ROWS.map(([k, n, s]) => row(k, n, s)),
      h('h3', {}, 'Catálogos sobre la Vía Láctea'), ...CATS.map(([k, n, s, c]) => row(k, n, s, c)));
  }
  toggle(k: keyof Options, v = !this.opt[k]) {
    this.opt[k] = v;
    this.boxes.get(k)!.checked = v;
    this.onChange?.();
  }
}
