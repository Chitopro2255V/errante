import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Rig } from '../src/core/rig';
import type { Obj } from '../src/core/types';
import { AU, KPC, LY } from '../src/core/units';

const obj = (o: Partial<Obj>): Obj => ({ id: 'x', name: 'X', kind: 'planeta', sys: new Vector3(), loc: new Vector3(), radius: 6000, view: 3, up: new Vector3(0, 1, 0), color: '#fff', info: () => ({ tagline: '', body: [], facts: [] }), ...o });
const run = (r: Rig, s: number, dt = 1 / 30) => { for (let i = 0; i < s / dt; i++) r.update(dt); };
const rig = (o: Obj, d: number) => {
  const r = new Rig();
  r.drift = false;
  r.resize(1280, 720);
  r.place(o, new Vector3(0, 0.3, 1).normalize(), d);
  r.update(0.016);
  return r;
};
const forward = (r: Rig) => new Vector3(0, 0, -1).applyQuaternion(r.cam.quaternion);

describe('acercamiento', () => {
  it('se puede entrar en una galaxia, que no tiene superficie', () => {
    const g = obj({ kind: 'galaxia', radius: 23 * KPC, near: 0.03 });
    const r = rig(g, 60 * KPC);
    r.zoom(-20);
    run(r, 6);
    expect(r.dist / KPC).toBeLessThan(0.8);
    expect(r.dist).toBeGreaterThanOrEqual(r.minDist() * 0.99);
  });
  it('nunca atraviesa la superficie de un planeta', () => {
    const r = rig(obj({ near: 1.02 }), 30000);
    r.zoom(-50);
    run(r, 6);
    expect(r.dist).toBeGreaterThan(6000 * 1.01);
    expect(r.dist).toBeLessThan(6000 * 1.05);
  });
});

describe('vuelo libre', () => {
  it('al soltarse no salta ni gira', () => {
    const r = rig(obj({}), 30000);
    r.look(200, -80);
    r.update(0.016);
    const p = r.abs(new Vector3());
    const q = r.cam.quaternion.clone();
    r.release();
    r.update(0.016);
    expect(r.free).toBe(true);
    expect(r.abs(new Vector3()).distanceTo(p)).toBeLessThan(1e-3);
    // Solo se nota el primer paso, muy suave, de la nivelación del horizonte.
    expect(r.cam.quaternion.angleTo(q)).toBeLessThan(5e-3);
  });
  it('avanza a la velocidad pedida y hacia donde se mira', () => {
    const r = rig(obj({}), 30000);
    r.release();
    const f = forward(r);
    const p = r.abs(new Vector3());
    r.vel.copy(f).multiplyScalar(-1000);
    run(r, 2, 0.05);
    const d = r.abs(new Vector3()).sub(p);
    expect(d.length()).toBeCloseTo(2000, 0);
    expect(d.normalize().dot(f)).toBeCloseTo(-1, 5);
    expect(r.dist).toBeGreaterThan(30000);
  });
  it('cambiar de ancla conserva la posición con precisión de metros a años luz de casa', () => {
    const a = obj({ sys: new Vector3(8 * LY, 1 * LY, -3 * LY) });
    const b = obj({ id: 'y', sys: a.sys, loc: new Vector3(2 * AU, 0, AU) });
    const r = rig(a, 20000);
    r.release();
    const before = r.relObj(b, new Vector3());
    r.anchor(b);
    r.update(0);
    expect(r.focus).toBe(b);
    expect(r.relObj(b, new Vector3()).distanceTo(before)).toBeLessThan(1e-3);
    expect(r.relObj(a, new Vector3()).length()).toBeCloseTo(20000, 2);
  });
  it('acompaña al cuerpo que tiene de ancla', () => {
    const o = obj({});
    const r = rig(o, 30000);
    r.release();
    const before = r.relObj(o, new Vector3()).clone();
    o.loc.set(5e6, 1e5, 0);
    r.update(0.016);
    expect(r.relObj(o, new Vector3()).distanceTo(before)).toBeLessThan(1e-3);
  });
  it('no se hunde en el suelo', () => {
    const r = rig(obj({ near: 1.02 }), 20000);
    r.release();
    for (let i = 0; i < 100; i++) {
      r.vel.copy(r.relObj(r.focus, new Vector3())).normalize().multiplyScalar(5000);
      r.update(0.1);
    }
    expect(r.offset.length()).toBeGreaterThanOrEqual(6000 * 1.0199);
  });
  it('al terminar gira suavemente hacia el objeto y queda en órbita', () => {
    const r = rig(obj({}), 30000);
    r.release();
    r.steer(1.2, 0.4);
    run(r, 1);
    const p = r.abs(new Vector3());
    const q = r.cam.quaternion.clone();
    r.settle();
    r.update(0.001);
    expect(r.free).toBe(false);
    expect(r.abs(new Vector3()).distanceTo(p) / 30000).toBeLessThan(1e-3);
    expect(r.cam.quaternion.angleTo(q)).toBeLessThan(0.02);
    run(r, 5);
    expect(forward(r).dot(r.relObj(r.focus, new Vector3()).normalize())).toBeGreaterThan(0.9999);
  });
  it('viajar desde el vuelo libre llega al destino', () => {
    const o = obj({ id: 'z', loc: new Vector3(3 * AU, 0, 0), radius: 60000 });
    const r = rig(obj({}), 30000);
    r.release();
    r.steer(2, -0.5);
    run(r, 0.5);
    let done = false;
    r.flyTo(o, { done: () => (done = true) });
    run(r, 20, 0.05);
    expect(done).toBe(true);
    expect(r.free).toBe(false);
    expect(r.relObj(o, new Vector3()).length() / (60000 * 3)).toBeCloseTo(1, 2);
    expect(forward(r).dot(r.relObj(o, new Vector3()).normalize())).toBeGreaterThan(0.999);
  });
  it('el horizonte se nivela solo salvo que se ladee a propósito', () => {
    const r = rig(obj({}), 30000);
    r.release();
    r.q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.6));
    run(r, 6);
    const right = () => new Vector3(1, 0, 0).applyQuaternion(r.cam.quaternion);
    expect(Math.abs(right().dot(r.up))).toBeLessThan(0.02);
    r.roll(0.7);
    run(r, 6);
    expect(Math.abs(right().dot(r.up))).toBeGreaterThan(0.4);
  });
});

describe('mirador del cielo', () => {
  const NORTH = new Vector3(0, 0.917, -0.398).normalize();
  const look = new Vector3(0.4, 0.2, -0.6).normalize();
  it('llega mirando hacia fuera y al soltarse no da un salto', () => {
    const r = rig(obj({}), 30000);
    const sun = obj({ kind: 'sol', radius: 7e5, sys: new Vector3(), loc: new Vector3(1e8, 0, 0) });
    r.north = NORTH;
    r.flyTo(sun, { dist: 3000 * AU, dir: look, aim: look, dur: 2 });
    run(r, 2.2);
    expect(r.flight).toBeNull();
    const before = r.cam.quaternion.clone();
    r.release();
    r.update(1e-3);
    expect(r.free).toBe(true);
    expect(r.cam.quaternion.angleTo(before)).toBeLessThan(0.05);
    r.turnTo(look, 0.5);
    run(r, 1);
    expect(forward(r).angleTo(look)).toBeLessThan(1e-3);
  });
  it('gira hacia otra constelación con el norte arriba, y la mano lo interrumpe', () => {
    const r = rig(obj({}), 30000);
    r.north = NORTH;
    r.stand(r.focus, look, 3000 * AU);
    r.update(0.016);
    expect(forward(r).angleTo(look)).toBeLessThan(1e-3);
    const other = new Vector3(-0.7, -0.3, 0.2).normalize();
    r.turnTo(other);
    run(r, 2);
    expect(forward(r).angleTo(other)).toBeLessThan(1e-3);
    expect(new Vector3(1, 0, 0).applyQuaternion(r.cam.quaternion).dot(NORTH)).toBeCloseTo(0, 3);
    r.turnTo(look);
    run(r, 0.2);
    r.steer(0.1, 0);
    run(r, 2);
    expect(forward(r).angleTo(look)).toBeGreaterThan(0.2);
  });
  it('el aumento cambia el campo sin mover la cámara', () => {
    const r = rig(obj({}), 30000);
    const px = r.px;
    r.lensGoal = 0.5;
    run(r, 3);
    expect(r.px / px).toBeCloseTo(2, 2);
    expect(r.fit(0.1)).toBeLessThan(r.fit(0.4));
  });
});
