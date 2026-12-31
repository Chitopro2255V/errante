import { Quaternion, Vector3 } from 'three';
import type { Atlas } from './atlas';
import { crust } from './core/rig';
import type { Kind, Obj } from './core/types';
import { LY, MPC, PC, clamp } from './core/units';
import type { Engine } from './engine';

const v = new Vector3();
const w = new Vector3();
const q = new Quaternion();
/** Sin superficie ni lugar propio: no cuentan como «lo más cercano». */
const VAGUE = new Set<Kind>(['estructura', 'cosmos', 'cinturón', 'constelación']);
const REACH = 1.6 * 14260 * MPC;
export const GEAR = 2;

/**
 * Pilota la cámara en vuelo libre. La velocidad es proporcional al hueco que queda hasta lo más
 * próximo, así que el mismo mando sirve para rozar la Luna y para cruzar entre galaxias.
 */
export class Pilot {
  /** Códigos de tecla pulsados (posición física, no letra). */
  readonly keys = new Set<string>();
  /** Palanca táctil, −1…1. */
  readonly stick = { x: 0, y: 0 };
  /** Marcha: logaritmo decimal del multiplicador de velocidad. */
  gear = 0;
  /** Avanza solo, sin mantener ninguna tecla. */
  cruise = false;
  /** Velocidad en km/s. */
  speed = 0;
  /** Lo más cercano: nombre y distancia (km). */
  near = '';
  nearDist = Infinity;
  /** Lo que hay en el centro de la vista. */
  ahead: Obj | null = null;
  aheadDist = 0;
  /** Velocidad en huecos por segundo, en ejes de la cámara. */
  readonly u = new Vector3();
  private n = 0;
  private star = -1;
  private starPos = new Vector3();
  private gal = -1;
  private galPos = new Vector3();

  constructor(private e: Engine, private atlas: Atlas) {}

  start() {
    const { rig } = this.e;
    rig.release();
    this.keys.clear();
    this.stick.x = this.stick.y = 0;
    this.u.set(0, 0, 0);
    this.gear = 0;
    this.cruise = false;
    this.speed = 0;
    this.n = 0;
    this.near = rig.focus.name;
    this.star = this.gal = -1;
    this.ahead = null;
    return rig.free;
  }
  stop() {
    this.keys.clear();
    this.cruise = false;
    this.e.rig.settle();
  }
  shift(d: number) {
    this.gear = clamp(this.gear + d, -GEAR, GEAR);
  }

  update(dt: number) {
    const { rig } = this.e;
    if (!rig.free) return;
    const k = (c: string) => (this.keys.has(c) ? 1 : 0);
    const turn = 1.1 * dt;
    const yaw = k('ArrowLeft') - k('ArrowRight');
    const pitch = k('ArrowUp') - k('ArrowDown');
    if (yaw || pitch) rig.steer(yaw * turn, pitch * turn);
    const roll = k('KeyQ') - k('KeyE');
    if (roll) rig.roll(roll * turn);

    const room = this.survey();
    v.set(k('KeyD') - k('KeyA') + this.stick.x, k('KeyR') - k('KeyF'), k('KeyS') - k('KeyW') + this.stick.y - (this.cruise ? 1 : 0));
    if (v.lengthSq() > 1) v.normalize();
    const boost = k('ShiftLeft') || k('ShiftRight') ? 6 : 1;
    v.multiplyScalar(0.7 * boost * 10 ** this.gear);
    // Arranca con suavidad y frena un poco antes de lo que arranca.
    const slow = v.lengthSq() < this.u.lengthSq();
    this.u.lerp(v, 1 - Math.exp(-dt * (slow ? 5 : 3)));
    if (v.lengthSq() === 0 && this.u.lengthSq() < 1e-9) this.u.set(0, 0, 0);
    rig.vel.copy(this.u).applyQuaternion(q.copy(rig.cam.quaternion)).multiplyScalar(room);
    // En un solo cuadro nunca se recorre más de medio hueco: no se atraviesa nada.
    const max = (0.5 * room) / Math.max(dt, 1e-3);
    if (rig.vel.length() > max) rig.vel.setLength(max);
    if (rig.abs(w).length() > REACH && w.dot(rig.vel) > 0) rig.vel.set(0, 0, 0);
    this.speed = rig.vel.length();
    this.n++;
    if (this.n % 8 === 1) this.sight();
  }

  /** Mide lo que hay alrededor: fija el ancla y la escala, y devuelve el hueco disponible (km). */
  private survey(): number {
    const { rig, cosmos } = this.e;
    let room = Infinity;
    let near = Infinity;
    let name = '';
    let solid: Obj | null = null;
    let sm = Infinity;
    let soft: Obj | null = null;
    let sd = Infinity;
    for (const o of this.atlas.candidates()) {
      if (VAGUE.has(o.kind)) continue;
      const d = rig.relObj(o, v).length();
      const c = crust(o);
      room = Math.min(room, c ? Math.max(0, d - rig.minDist(o)) + c * 0.02 : Math.max(d, o.radius * 0.15));
      if (d < near) (near = d), (name = o.name);
      if (c && d < 0.5 * LY) {
        // Un planeta pesa más que su luna aunque esta quede algo más cerca.
        const m = d * o.radius ** -0.35;
        if (m < sm) (sm = m), (solid = o);
      } else if (d < sd) (sd = d), (soft = o);
    }
    const s = this.nearStar();
    if (s < near) {
      near = s;
      name = this.e.systems.starName(this.star);
      if (s < 0.3 * PC) solid = this.e.systems.byStar(this.star);
    }
    room = Math.min(room, s);
    const g = this.nearGalaxy();
    if (g && (g.d < near || g.d < g.o.radius * 30) && !solid) {
      if (g.d < near) (near = g.d), (name = g.o.name);
      room = Math.min(room, Math.max(g.d, g.o.radius * 0.15));
      if (g.d < sd) (soft = g.o), (sd = g.d);
    }
    // Dentro de un disco de estrellas se va más despacio: hay mucho que ver.
    const host = cosmos.host;
    if (host) room = Math.min(room, (host.R * 0.012) / Math.max(cosmos.localDensity, 0.12));

    const want = solid ?? soft;
    if (want && want !== rig.focus) {
      const now = rig.relObj(rig.focus, v).length();
      if (solid || sd < now * 0.7) rig.anchor(want);
    }
    rig.gauge = near;
    this.near = name;
    this.nearDist = near;
    return Number.isFinite(room) ? room : rig.dist;
  }
  /** Distancia a la estrella de catálogo más próxima (km). Se busca de vez en cuando y se mide siempre. */
  private nearStar(): number {
    const { stars, rig, ctx } = this.e;
    if (!stars.visible) return Infinity;
    rig.abs(w).multiplyScalar(1 / PC);
    if (this.star < 0 || this.n % 10 === 0) {
      const p = stars.pos;
      let best = Infinity;
      for (let i = 0, n = Math.min(stars.count, ctx.q.stars); i < n; i++) {
        const x = p[i * 3] - w.x;
        const y = p[i * 3 + 1] - w.y;
        const z = p[i * 3 + 2] - w.z;
        const d = x * x + y * y + z * z;
        if (d < best) (best = d), (this.star = i);
      }
      if (this.star >= 0) this.starPos.fromArray(p, this.star * 3).multiplyScalar(PC);
    }
    return this.star < 0 ? Infinity : rig.rel(this.starPos, null, v).length();
  }
  /** Galaxia de catálogo más próxima; al acercarse pasa a ser un destino con volumen propio. */
  private nearGalaxy(): { o: Obj; d: number } | null {
    const { cosmos, rig } = this.e;
    if (cosmos.presence < 0.3 || !cosmos.n) return null;
    if (this.gal < 0 || this.n % 10 === 5) {
      rig.abs(w).multiplyScalar(1 / MPC);
      const p = cosmos.pos;
      let best = Infinity;
      for (let i = 0; i < cosmos.n; i++) {
        const x = p[i * 3] - w.x;
        const y = p[i * 3 + 1] - w.y;
        const z = p[i * 3 + 2] - w.z;
        const d = x * x + y * y + z * z;
        if (d < best) (best = d), (this.gal = i);
      }
      this.galPos.fromArray(p, this.gal * 3).multiplyScalar(MPC);
    }
    const d = rig.rel(this.galPos, null, v).length();
    return d < 3 * MPC && d < cosmos.diam[this.gal] * 500 * PC * 30 ? { o: cosmos.byIndex(this.gal), d } : null;
  }
  private sight() {
    const { rig, cssW: W, cssH: H } = this.e;
    this.ahead = this.atlas.pick((W / 2) * (1 + rig.shift.x), (H / 2) * (1 - rig.shift.y), 30);
    if (this.ahead) this.aheadDist = rig.relObj(this.ahead, v).length();
  }
}
