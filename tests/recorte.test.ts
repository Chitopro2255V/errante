import { PerspectiveCamera, Vector3, Vector4 } from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { sphereRect } from '../src/core/clip';
import { VIEW_SHIFT } from '../src/core/post';
import { rng } from '../src/core/units';

const box = new Vector4();
/** Punto de la vista (0…1) por el que pasa una dirección, con el mismo cálculo que los sombreadores. */
function project(p: Vector3, cam: PerspectiveCamera): [number, number] | null {
  const v = p.clone().applyQuaternion(cam.quaternion.clone().invert());
  if (v.z >= 0) return null;
  const t = Math.tan((cam.fov * Math.PI) / 360);
  return [(v.x / -v.z / (t * cam.aspect) - VIEW_SHIFT.value.x + 1) / 2, (v.y / -v.z / t - VIEW_SHIFT.value.y + 1) / 2];
}
const ball = (r: () => number) => new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();

describe('Recorte de los volúmenes a la pantalla', () => {
  afterAll(() => void VIEW_SHIFT.value.set(0, 0));

  it('nunca deja fuera un punto visible de la esfera, y se ajusta a ella', () => {
    const r = rng(42);
    let seen = 0;
    let culled = 0;
    for (let n = 0; n < 1500; n++) {
      const cam = new PerspectiveCamera(5 + r() * 100, 0.4 + r() * 2.4);
      cam.quaternion.setFromAxisAngle(ball(r), r() * 6.28);
      VIEW_SHIFT.value.set((r() - 0.5) * 1.2, (r() - 0.5) * 1.2);
      const R = 10 ** (r() * 20);
      const c = ball(r).multiplyScalar(R * (r() < 0.2 ? r() * 1.3 : 1 + 20 * r() ** 3));
      const rect = sphereRect(c, R, cam, box)?.clone();
      const lim = [1, 1, 0, 0];
      let any = false;
      for (let k = 0; k < 400; k++) {
        const p = project(ball(r).multiplyScalar(R).add(c), cam);
        if (!p || p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) continue;
        any = true;
        expect(rect, `visible y descartada: ${c.length() / R}`).toBeTruthy();
        expect(p[0]).toBeGreaterThanOrEqual(rect!.x - 1e-6);
        expect(p[0]).toBeLessThanOrEqual(rect!.z + 1e-6);
        expect(p[1]).toBeGreaterThanOrEqual(rect!.y - 1e-6);
        expect(p[1]).toBeLessThanOrEqual(rect!.w + 1e-6);
        lim[0] = Math.min(lim[0], p[0]); lim[1] = Math.min(lim[1], p[1]); lim[2] = Math.max(lim[2], p[0]); lim[3] = Math.max(lim[3], p[1]);
      }
      if (any) seen++;
      if (!rect) culled++;
    }
    expect(seen).toBeGreaterThan(100);
    expect(culled).toBeGreaterThan(300);
  });
  it('un objeto pequeño ocupa un recuadro pequeño y lo que queda detrás no se dibuja', () => {
    VIEW_SHIFT.value.set(0, 0);
    const cam = new PerspectiveCamera(42, 1.6);
    const s = sphereRect(new Vector3(0, 0, -100), 1, cam, box)!;
    expect((s.z - s.x) * (s.w - s.y)).toBeLessThan(0.001);
    expect((s.x + s.z) / 2).toBeCloseTo(0.5, 6);
    expect(sphereRect(new Vector3(0, 0, 100), 1, cam, box)).toBeNull();
    expect(sphereRect(new Vector3(0, 0, 0.5), 1, cam, box)!.toArray()).toEqual([0, 0, 1, 1]);
  });
});
