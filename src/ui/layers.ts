import { L } from '../core/lang';
import type { Options } from '../scene/context';
import { h } from './dom';

const ROWS: [keyof Options, string, string][] = [
  ['orbits', L('Órbitas', 'Orbits'), ''],
  ['labels', L('Nombres', 'Names'), ''],
  ['enlarge', L('Ampliar planetas y estrellas', 'Enlarge planets and stars'), L('A escala real casi todos serían puntos invisibles', 'At true scale almost all of them would be invisible dots')],
  ['belts', L('Asteroides y nube de Oort', 'Asteroids and Oort cloud'), ''],
  ['constellations', L('Constelaciones', 'Constellations'), L('Sus trazos, vistos desde el entorno del Sol', 'Their lines, seen from around the Sun')],
  ['deepsky', L('Nebulosas y cielo profundo', 'Nebulae and deep sky'), ''],
];
const CATS: [keyof Options, string, string, string][] = [
  ['exoplanets', L('Sistemas con exoplanetas', 'Systems with exoplanets'), L('3,803 estrellas con planetas confirmados', '3,803 stars with confirmed planets'), '#5fe0a8'],
  ['pulsars', L('Púlsares', 'Pulsars'), L('4,293 estrellas de neutrones', '4,293 neutron stars'), '#d38cff'],
  ['clusters', L('Cúmulos abiertos', 'Open clusters'), L('6,476 familias de estrellas', '6,476 families of stars'), '#7cc4ff'],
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
    this.el = h('div', { id: 'capas', popover: 'auto', 'aria-label': L('Qué se muestra', 'What to show') },
      h('h2', {}, L('Qué se muestra', 'What to show')), ...ROWS.map(([k, n, s]) => row(k, n, s)),
      h('h3', {}, L('Catálogos sobre la Vía Láctea', 'Catalogs over the Milky Way')), ...CATS.map(([k, n, s, c]) => row(k, n, s, c)));
  }
  toggle(k: keyof Options, v = !this.opt[k]) {
    this.opt[k] = v;
    this.boxes.get(k)!.checked = v;
    this.onChange?.();
  }
}
