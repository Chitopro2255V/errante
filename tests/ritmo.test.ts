import { describe, expect, it } from 'vitest';
import { Pace } from '../src/core/pace';

/** Simula una gráfica que tarda `full` segundos a resolución completa, con pantalla de 60 Hz. */
function run(p: Pace, secs: number, cost: (scale: number) => number) {
  let changes = 0;
  for (let t = 0; t < secs; ) {
    const dt = Math.max(1 / 60, cost(p.scale));
    t += dt;
    if (p.push(dt)) changes++;
  }
  return changes;
}

describe('resolución dinámica', () => {
  it('no toca nada si el equipo va sobrado, aunque haya tirones sueltos', () => {
    const p = new Pace();
    let k = 0;
    expect(run(p, 60, () => (++k % 12 === 0 ? 0.3 : 0.01))).toBe(0);
    expect(p.scale).toBe(1);
  });
  it('encuentra pronto una escala fluida y no oscila', () => {
    const p = new Pace();
    const cost = (s: number) => 0.035 * s * s;
    run(p, 4, cost);
    expect(cost(p.scale)).toBeLessThan(1 / 42);
    expect(run(p, 300, cost)).toBeLessThan(12);
  });
  it('recupera la nitidez cuando la vista deja de ser pesada', () => {
    const p = new Pace();
    run(p, 5, (s) => 0.05 * s * s);
    expect(p.scale).toBeLessThan(0.8);
    run(p, 60, (s) => 0.008 * s * s);
    expect(p.scale).toBe(1);
  });
  it('si la pantalla va a 30 por segundo por otra causa, no sacrifica resolución', () => {
    const p = new Pace();
    run(p, 20, () => 1 / 30);
    expect(p.scale).toBe(1);
  });
});
