import { describe, expect, it } from 'vitest';
import { ZoomPath } from '../src/core/flight';
import { AU, KPC, LY, MPC, dist, lightTime, num, big } from '../src/core/units';

const p = { w: 0, fromA: 0, toB: 0 };

describe('ZoomPath', () => {
  const cases: [string, number, number, number][] = [
    ['Tierra → Luna', 2e4, 6e3, 384_400],
    ['Tierra → Neptuno', 2e4, 8e4, 30 * AU],
    ['Tierra → Betelgeuse', 2e4, 2e9, 548 * LY],
    ['Tierra → M87*', 2e4, 4e11, 16.8 * MPC],
    ['galaxia → planeta', 60 * KPC, 2e4, 8 * KPC],
    ['alejamiento puro', 1e4, 1e12, 0],
  ];
  for (const [name, w0, w1, D] of cases) {
    it(`${name}: extremos exactos y sin NaN`, () => {
      const z = new ZoomPath(w0, w1, D);
      z.at(0, p);
      expect(p.w / w0).toBeCloseTo(1, 6);
      expect(p.fromA).toBeCloseTo(0, 12);
      expect(p.toB).toBeCloseTo(1, 5);
      z.at(1, p);
      expect(p.w / w1).toBeCloseTo(1, 6);
      expect(p.toB).toBeCloseTo(0, 12);
      expect(p.fromA).toBeCloseTo(1, 5);
      let last = -1;
      for (let i = 0; i <= 200; i++) {
        z.at(i / 200, p);
        expect(Number.isFinite(p.w) && p.w > 0).toBe(true);
        expect(p.fromA + p.toB).toBeCloseTo(1, 4);
        expect(p.fromA).toBeGreaterThanOrEqual(last - 1e-9);
        last = p.fromA;
      }
      expect(z.duration).toBeLessThanOrEqual(15);
    });
  }
  it('se aleja lo suficiente para ver ambos extremos a la vez', () => {
    const D = 16.8 * MPC;
    const z = new ZoomPath(2e4, 4e11, D);
    let max = 0;
    for (let i = 0; i <= 400; i++) max = Math.max(max, z.at(i / 400, p).w);
    expect(max).toBeGreaterThan(D * 0.3);
    expect(max).toBeLessThan(D * 3);
  });
});

describe('formato', () => {
  it('elige la unidad según la escala', () => {
    expect(dist(6371)).toMatch(/km$/);
    expect(dist(5.2 * AU)).toBe('5.2 ua');
    expect(dist(4.24 * LY)).toBe('4.24 años luz');
    expect(dist(2.5e6 * LY)).toBe('2.5 millones de años luz');
    expect(lightTime(AU)).toBe('8.32 min');
  });
  it('números grandes', () => {
    expect(num(1234567, 3)).toBe('1,230,000');
    expect(big(4.6e9)).toBe('4,600 millones');
    expect(big(1e6)).toBe('1 millón');
  });
});
