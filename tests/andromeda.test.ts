import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { basisFor, radec } from '../src/core/frames';
import { M31_STARS, M31_NEBULAE } from '../src/data/andromeda';
import { besideCenter, onDisk } from '../src/scene/andromeda';

const D = 765;
const C = radec(10.68471, 41.26875).multiplyScalar(D); // kpc
const los = C.clone().normalize();
const north = radec(0, 90).projectOnPlane(los).normalize();
const east = radec(12, 41.26875).sub(los).projectOnPlane(los).normalize();
const at = (pa: number) => north.clone().multiplyScalar(Math.cos(pa)).addScaledVector(east, Math.sin(pa));
const rad = Math.PI / 180;
const N = los.clone().multiplyScalar(-Math.cos(77.5 * rad)).addScaledVector(at(128 * rad), Math.sin(77.5 * rad));

describe('lugares de Andrómeda', () => {
  it('quedan sobre el plano del disco y en la dirección observada', () => {
    for (const s of M31_STARS) {
      const p = onDisk(...s.sky, C, N);
      expect(Math.abs(p.clone().sub(C).dot(N))).toBeLessThan(1e-6);
      expect(p.clone().normalize().angleTo(radec(...s.sky))).toBeLessThan(1e-7);
    }
  });
  it('caen a distancias del centro propias de un disco de 20 kpc', () => {
    const r = Object.fromEntries([...M31_STARS, ...M31_NEBULAE.filter((n) => n.off === undefined)].map((s) => [s.id, onDisk(...s.sky, C, N).sub(C).length()]));
    for (const [id, x] of Object.entries(r)) expect(x, id).toBeGreaterThan(5), expect(x, id).toBeLessThan(24);
    expect(r['ngc-206']).toBeGreaterThan(7);
    expect(r['ngc-206']).toBeLessThan(13);
  });
  it('el lado noroeste es el cercano', () => {
    const nw = onDisk(10.5, 41.35, C, N).length();
    const se = onDisk(10.87, 41.19, C, N).length();
    expect(nw).toBeLessThan(D);
    expect(se).toBeGreaterThan(D);
  });
  it('Mayall II queda a unos 40 kpc del centro', () => {
    const g = M31_NEBULAE.find((n) => n.id === 'mayall-ii')!;
    const d = besideCenter(...g.sky, C, 0).sub(C).length();
    expect(d).toBeGreaterThan(30);
    expect(d).toBeLessThan(45);
  });
  it('dos ejes de una normal son perpendiculares a ella', () => {
    const [a, b] = basisFor(new Vector3(0.3, 0.9, 0.1).normalize());
    expect(Math.abs(a.dot(b))).toBeLessThan(1e-12);
  });
});
