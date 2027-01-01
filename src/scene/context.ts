import type { WebGLRenderer } from 'three';
import type { Clock } from '../core/clock';
import type { Rig } from '../core/rig';
import type { Textures } from '../core/textures';
import type { Warmer } from '../core/warm';

export interface Options {
  orbits: boolean;
  labels: boolean;
  /** Amplía planetas y estrellas para que siempre se vean. */
  enlarge: boolean;
  constellations: boolean;
  exoplanets: boolean;
  pulsars: boolean;
  clusters: boolean;
  deepsky: boolean;
  belts: boolean;
}
export interface Quality {
  tier: 'alta' | 'media' | 'baja';
  dpr: number;
  samples: number;
  volScale: number;
  steps: number;
  maxTex: 2 | 4 | 8;
  stars: number;
  points: number;
  texBudget: number;
}
/** Estado compartido por todas las capas en cada cuadro. */
export interface Ctx {
  renderer: WebGLRenderer;
  rig: Rig;
  clock: Clock;
  tex: Textures;
  warm: Warmer;
  opt: Options;
  q: Quality;
  dt: number;
  /** Tamaño del búfer en píxeles reales. */
  w: number;
  h: number;
  dpr: number;
  /** Píxeles reales por radián. */
  px: number;
  /** Atenuación de las estrellas de fondo cuando un planeta iluminado llena la vista. */
  starDim: number;
}
