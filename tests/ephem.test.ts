import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Body, KeplerOrbit, axes, galilean, helio, helioEllipse, moonGeo, solveKepler, toD2000, type Ellipse } from '../src/core/ephem';
import { GAL_CENTER, GAL_NORTH, bodyQuat, galactic, radec } from '../src/core/frames';
import { AU } from '../src/core/units';

const v = () => new Vector3();
const deg = (a: Vector3, b: Vector3) => (a.angleTo(b) * 180) / Math.PI;

describe('efemérides', () => {
  it('la elipse osculatriz pasa exactamente por el planeta', () => {
    const t = Date.UTC(2026, 11, 31);
    for (const b of [Body.Mercury, Body.Earth, Body.Jupiter, Body.Neptune, Body.Pluto]) {
      const p = helio(b, t, v());
      const e: Ellipse = { P: v(), Q: v(), e: 0, E: 0 };
      helioEllipse(b, t, e);
      const q = v().addScaledVector(e.P, Math.cos(e.E) - e.e).addScaledVector(e.Q, Math.sin(e.E));
      expect(q.distanceTo(p) / p.length()).toBeLessThan(1e-5);
    }
  });
  it('eclipse total del 2 de agosto de 2027: Luna alineada con el Sol', () => {
    const t = Date.UTC(2027, 7, 2, 10, 7);
    const sun = helio(Body.Earth, t, v()).negate();
    const moon = moonGeo(t, v());
    expect(deg(sun, moon)).toBeLessThan(0.3);
    expect(moon.length()).toBeGreaterThan(356_000);
    expect(moon.length()).toBeLessThan(407_000);
  });
  it('el meridiano de Greenwich mira al Sol al mediodía UTC', () => {
    const t = Date.UTC(2027, 2, 20, 12, 7);
    const n = v(), p = v();
    axes(Body.Earth, t, n, p);
    const sun = helio(Body.Earth, t, v()).negate().normalize();
    expect(deg(p, sun)).toBeLessThan(2.5);
    expect(deg(n, v().set(0, 1, 0))).toBeCloseTo(23.44, 0);
    // +90° este debe ver el amanecer 6 h antes: local −Z apunta al este
    const q = bodyQuat(n, p);
    const east = new Vector3(0, 0, -1).applyQuaternion(q);
    const sun6 = helio(Body.Earth, t - 6 * 3.6e6, v()).negate().normalize();
    const n2 = v(), p2 = v();
    axes(Body.Earth, t - 6 * 3.6e6, n2, p2);
    const east2 = new Vector3(0, 0, -1).applyQuaternion(bodyQuat(n2, p2));
    expect(deg(east2, sun6)).toBeLessThan(3);
    expect(deg(east, sun)).toBeGreaterThan(85);
  });
  it('lunas galileanas a sus distancias medias', () => {
    const m = galilean(Date.UTC(2026, 0, 1), [v(), v(), v(), v()]);
    [421_700, 671_000, 1_070_400, 1_882_700].forEach((a, i) => expect(Math.abs(m[i].length() / a - 1)).toBeLessThan(0.015));
  });
  it('Kepler converge también para cometas', () => {
    for (const e of [0, 0.2, 0.85, 0.967]) for (let M = -3; M <= 3; M += 0.37) {
      const E = solveKepler(M, e);
      expect(E - e * Math.sin(E)).toBeCloseTo(M, 9);
    }
    const halley = new KeplerOrbit({ a: 17.941 * AU, e: 0.96728, i: 162.242, node: 58.42, peri: 111.33, M: 0, P: 75.32 * 365.25, epoch: 2446470.95 - 2451545 });
    const r = halley.at(toD2000(Date.UTC(1986, 1, 9, 11)), v()).length() / AU;
    expect(r).toBeCloseTo(0.587, 2);
  });
  it('coordenadas galácticas', () => {
    expect(deg(galactic(0, 0), GAL_CENTER)).toBeLessThan(0.01);
    expect(deg(GAL_NORTH, GAL_CENTER)).toBeCloseTo(90, 1);
    // Deneb: l = 84.28°, b = 2.0°
    expect(deg(galactic(84.28, 2.0), radec(310.358, 45.2803))).toBeLessThan(0.1);
  });
});
