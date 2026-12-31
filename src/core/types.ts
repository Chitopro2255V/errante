import type { Vector3 } from 'three';

export type Kind =
  | 'sol' | 'planeta' | 'enano' | 'luna' | 'cometa' | 'sonda' | 'cinturón' | 'estrella' | 'exoplaneta' | 'agujero negro' | 'púlsar' | 'nebulosa' | 'cúmulo' | 'galaxia' | 'estructura' | 'cosmos' | 'constelación';

export type Fact = [label: string, value: string];
export interface Info {
  /** Qué es, en una línea. */
  tagline: string;
  body: string[];
  facts: Fact[];
  /** Enlaces a objetos relacionados. */
  related?: string[];
  /** Aviso sobre el origen de la representación visual. */
  note?: string;
}

/** Cualquier cosa a la que se puede viajar. */
export interface Obj {
  id: string;
  name: string;
  kind: Kind;
  /** Origen del sistema al que pertenece, km respecto del Sol. */
  sys: Vector3;
  /** Posición dentro del sistema (km). Se actualiza en cada cuadro si el cuerpo se mueve. */
  loc: Vector3;
  /** Radio característico (km): encuadre y límite de acercamiento. */
  radius: number;
  /** Distancia de llegada, en radios. */
  view: number;
  /** Acercamiento máximo, en radios. */
  near?: number;
  /** Norte del objeto, para orientar la cámara. */
  up: Vector3;
  color: string;
  parent?: string;
  /** Dirección preferida de llegada: ángulo de fase respecto de la estrella (grados) y elevación. */
  arrive?: { phase?: number; elev?: number; dir?: Vector3 };
  info: () => Info;
  /** Mirador interior de lo que se puede atravesar: distancia al centro (km) y dirección. */
  inside?: { dist: number; dir: Vector3 };
  /** Texto extra para la búsqueda. */
  alias?: string;
  /** Prioridad de la etiqueta (mayor gana) y rango de distancias a la cámara en que se muestra (km). */
  label?: { prio: number; min?: number; max?: number };
  /** Radio que se está dibujando (puede ser mayor que el real cuando los cuerpos se amplían). */
  drawn?: number;
  visible?: boolean;
}
