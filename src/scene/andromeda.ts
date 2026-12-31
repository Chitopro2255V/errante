import { Vector3 } from 'three';
import { radec } from '../core/frames';
import type { Obj } from '../core/types';
import { KPC, PC } from '../core/units';
import { M31_NEBULAE, M31_STARS } from '../data/andromeda';
import type { Gal } from './cosmos';
import type { Nebulae } from './nebula';
import type { StarSystems } from './systems';

/** Punto del disco que se ve en la dirección (RA, Dec): corte de la línea de visión con el plano de la galaxia. */
export function onDisk(ra: number, dec: number, center: Vector3, normal: Vector3): Vector3 {
  const d = radec(ra, dec);
  return d.multiplyScalar(center.dot(normal) / d.dot(normal));
}
/** Punto que está a la distancia del centro de la galaxia, adelantado `off` km hacia nosotros. */
export function besideCenter(ra: number, dec: number, center: Vector3, off: number): Vector3 {
  const d = radec(ra, dec);
  const c = center.clone().normalize();
  return d.multiplyScalar((center.length() - off) / d.dot(c));
}

export interface Beacon { obj: Obj; M: number; T: number }

/** Coloca en Andrómeda los lugares que se han estudiado uno a uno. Devuelve las estrellas, que además brillan a distancia. */
export function settleAndromeda(m31: Gal, systems: StarSystems, nebulae: Nebulae): Beacon[] {
  const { sys: C, up: N } = m31.obj;
  for (const { sky, off, ...d } of M31_NEBULAE) {
    const pos = off === undefined ? onDisk(...sky, C, N) : besideCenter(...sky, C, off * PC);
    const o = nebulae.add({ ...d, at: [...sky, pos.length() / PC] }, pos);
    o.parent = m31.obj.id;
  }
  return M31_STARS.map(({ sky, Mv, ...d }) => {
    const root = systems.addHost(d, onDisk(...sky, C, N)).root;
    root.parent = m31.obj.id;
    root.label = { prio: d.prio ?? 50, max: 24 * KPC };
    systems.guests.push(root);
    return { obj: root, M: Mv, T: d.T! };
  });
}
