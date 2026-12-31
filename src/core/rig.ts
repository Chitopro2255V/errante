import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { ECL_NORTH, GAL_NORTH, SGAL_NORTH } from './frames';
import { ZoomPath, type PathPoint } from './flight';
import { VIEW_SHIFT } from './post';
import type { Obj } from './types';
import { AU, KPC, LY, MPC, PC, clamp } from './units';

const v1 = new Vector3();
const v2 = new Vector3();
const v3 = new Vector3();
const qa = new Quaternion();
const m4 = new Matrix4();
const Y = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
export const MAX_DIST = 1.15e24;

interface Flight {
  from: { sys: Vector3; loc: Vector3; obj: Obj };
  to: Obj;
  path: ZoomPath;
  q0: Quaternion;
  q1: Quaternion;
  t: number;
  dur: number;
  p: PathPoint;
  done?: () => void;
}

/**
 * Cámara orbital sobre un origen flotante. La posición se guarda como
 * (origen del sistema + posición local + desplazamiento) en doble precisión, de modo
 * que el mismo código sirve a 100 km de un cráter y a 16 Mpc de casa.
 */
export class Rig {
  readonly cam = new PerspectiveCamera(42, 1, 0.01, 10);
  readonly sys = new Vector3();
  readonly loc = new Vector3();
  readonly q = new Quaternion();
  readonly offset = new Vector3();
  readonly up = new Vector3(0, 1, 0);
  dist = 1e5;
  goal = 1e5;
  focus!: Obj;
  flight: Flight | null = null;
  /** Mirada libre: giro añadido a la vista sin mover la cámara. */
  lookYaw = 0;
  lookPitch = 0;
  private vy = 0;
  private vp = 0;
  private lookReset = false;
  /** Segundos sin interacción. */
  idle = 0;
  drift = true;
  /** Píxeles por radián en el centro de la vista. */
  px = 1000;
  onArrive?: (o: Obj) => void;
  /** Dónde cae el centro de la vista (NDC): deja sitio a la ficha sin tapar el objeto. */
  readonly shift = { x: 0, y: 0 };
  readonly shiftGoal = { x: 0, y: 0 };

  resize(w: number, h: number) {
    const portrait = clamp(h / w - 1, 0, 1);
    this.cam.fov = 42 + portrait * 18;
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.cam.projectionMatrix.elements[8] = NaN;
    // Plano lejano en el infinito: ninguna capa se recorta.
    const e = this.cam.projectionMatrix.elements;
    e[10] = -1;
    e[14] = -2e-3;
    this.applyShift();
    this.px = h / 2 / Math.tan((this.cam.fov * Math.PI) / 360);
  }

  private applyShift() {
    const e = this.cam.projectionMatrix.elements;
    if (e[8] === -this.shift.x && e[9] === -this.shift.y) return;
    e[8] = -this.shift.x;
    e[9] = -this.shift.y;
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    VIEW_SHIFT.value.set(e[8], e[9]);
  }
  /** Rayo unitario que pasa por un píxel CSS. */
  ray(x: number, y: number, w: number, h: number, out: Vector3) {
    const t = Math.tan((this.cam.fov * Math.PI) / 360);
    return out.set(((2 * x) / w - 1 - this.shift.x) * t * (w / h), (1 - (2 * y) / h - this.shift.y) * t, -1).normalize().applyQuaternion(this.cam.quaternion);
  }

  minDist(o = this.focus) {
    return o.radius * (o.near ?? 1.12);
  }
  /** Norte de referencia según la escala. */
  private refUp(o: Obj, d: number, out: Vector3) {
    if (d > 4 * MPC) return out.copy(SGAL_NORTH);
    if (d > 250 * PC && o.kind !== 'galaxia' && o.sys.length() < 100 * KPC) return out.copy(GAL_NORTH);
    if (d < o.radius * 60 || o.kind === 'galaxia') return out.copy(o.up);
    return out.copy(o.sys.lengthSq() < LY * LY ? ECL_NORTH : o.up);
  }

  /** Vector cámara → punto (km). */
  rel(sys: Vector3, loc: Vector3 | null, out: Vector3): Vector3 {
    out.subVectors(sys, this.sys);
    if (loc) out.x += loc.x - this.loc.x, (out.y += loc.y - this.loc.y), (out.z += loc.z - this.loc.z);
    else out.sub(this.loc);
    return out.sub(this.offset);
  }
  relObj(o: Obj, out: Vector3) {
    return this.rel(o.sys, o.loc, out);
  }
  /** Posición de la cámara respecto del Sol (km). */
  abs(out: Vector3) {
    return out.copy(this.sys).add(this.loc).add(this.offset);
  }

  drag(dx: number, dy: number) {
    this.idle = 0;
    if (this.flight) return;
    const alt = clamp((this.dist - this.focus.radius) / this.focus.radius, 0.03, 1);
    const k = (1.35 / this.px) * alt * 1.6;
    this.vy = -dx * k;
    this.vp = -dy * k;
    this.applyRotation(this.vy, this.vp);
  }
  look(dx: number, dy: number) {
    this.idle = 0;
    this.lookReset = false;
    this.lookYaw += dx / this.px;
    this.lookPitch = clamp(this.lookPitch + dy / this.px, -1.5, 1.5);
  }
  resetLook() {
    this.lookReset = true;
  }
  zoom(f: number) {
    this.idle = 0;
    if (this.flight) return;
    const r = this.focus.radius;
    const min = this.minDist();
    const alt = Math.max(this.goal - r, (min - r) * 0.98);
    this.goal = clamp(r + alt * Math.exp(f), min, MAX_DIST);
  }
  private applyRotation(yaw: number, pitch: number) {
    v1.set(0, 0, 1).applyQuaternion(this.q);
    const a = Math.acos(clamp(v1.dot(this.up), -1, 1));
    pitch = clamp(pitch, -(a - 0.05), Math.PI - 0.05 - a);
    this.q.premultiply(qa.setFromAxisAngle(this.up, yaw));
    v2.set(1, 0, 0).applyQuaternion(this.q);
    this.q.premultiply(qa.setFromAxisAngle(v2, pitch)).normalize();
  }

  /** Orientación que mira al origen desde la dirección dada. */
  static facing(dir: Vector3, up: Vector3, out = new Quaternion()) {
    v3.copy(up);
    if (Math.abs(dir.dot(up)) > 0.999) v3.set(up.y, up.z, up.x);
    return out.setFromRotationMatrix(m4.lookAt(dir, v1.set(0, 0, 0), v3));
  }

  arrival(o: Obj, star: Vector3 | null): Vector3 {
    const a = o.arrive ?? {};
    if (a.dir) return a.dir.clone().normalize();
    const up = o.up;
    const el = ((a.elev ?? 14) * Math.PI) / 180;
    if (star && a.phase !== undefined) {
      // Dirección hacia la estrella proyectada sobre el ecuador, girada por el ángulo de fase.
      const s = v1.copy(star).projectOnPlane(up);
      if (s.lengthSq() > 1e-12) {
        s.normalize().applyAxisAngle(up, (a.phase * Math.PI) / 180);
        return s.multiplyScalar(Math.cos(el)).addScaledVector(up, Math.sin(el)).normalize().clone();
      }
    }
    // Sin estrella: conserva el rumbo actual y solo ajusta la elevación.
    const h = v2.set(0, 0, 1).applyQuaternion(this.q).projectOnPlane(up);
    if (h.lengthSq() < 1e-6) h.set(1, 0, 0).projectOnPlane(up);
    return h.normalize().multiplyScalar(Math.cos(el)).addScaledVector(up, Math.sin(el)).normalize().clone();
  }

  /** Coloca la cámara sin animación. */
  place(o: Obj, dir: Vector3, d = o.radius * o.view) {
    this.focus = o;
    this.flight = null;
    this.sys.copy(o.sys);
    this.loc.copy(o.loc);
    this.dist = this.goal = d;
    this.refUp(o, d, this.up);
    Rig.facing(dir, this.up, this.q);
    this.offset.set(0, 0, d).applyQuaternion(this.q);
    this.lookYaw = this.lookPitch = 0;
  }

  flyTo(o: Obj, opts: { dir?: Vector3; star?: Vector3 | null; dist?: number; dur?: number; done?: () => void } = {}) {
    const d1 = opts.dist ?? o.radius * o.view;
    const from = { sys: this.sys.clone(), loc: this.loc.clone(), obj: this.focus };
    v1.subVectors(o.sys, from.sys).add(o.loc).sub(from.loc);
    const path = new ZoomPath(this.dist, d1, v1.length());
    const dir = opts.dir ?? this.arrival(o, opts.star ?? null);
    this.refUp(o, d1, v2);
    const q1 = Rig.facing(dir, v2.clone());
    this.flight = { from, to: o, path, q0: this.q.clone(), q1, t: 0, dur: opts.dur ?? path.duration, p: { w: 0, fromA: 0, toB: 1 }, done: opts.done };
    this.focus = o;
    this.vy = this.vp = 0;
    this.idle = 0;
    this.lookReset = true;
  }
  skip() {
    if (this.flight) this.flight.t = Math.max(this.flight.t, this.flight.dur - 0.35);
  }

  update(dt: number) {
    this.idle += dt;
    const f = this.flight;
    if (f) {
      f.t = Math.min(f.dur, f.t + dt);
      const x = f.t / f.dur;
      const s = x * x * x * (x * (x * 6 - 15) + 10);
      f.path.at(s, f.p);
      const o = f.to;
      if (f.p.fromA < f.p.toB) {
        // Mitad de ida: anclada al origen (que también puede moverse).
        this.sys.copy(f.from.sys);
        this.loc.copy(f.from.loc);
        v1.subVectors(o.sys, f.from.sys);
        this.loc.addScaledVector(v1, f.p.fromA);
        v1.subVectors(o.loc, f.from.loc);
        this.loc.addScaledVector(v1, f.p.fromA);
      } else {
        this.sys.copy(o.sys);
        this.loc.copy(o.loc);
        v1.subVectors(f.from.sys, o.sys);
        this.loc.addScaledVector(v1, f.p.toB);
        v1.subVectors(f.from.loc, o.loc);
        this.loc.addScaledVector(v1, f.p.toB);
      }
      this.dist = this.goal = f.p.w;
      this.q.slerpQuaternions(f.q0, f.q1, s);
      if (f.t >= f.dur) {
        this.flight = null;
        this.sys.copy(o.sys);
        this.loc.copy(o.loc);
        this.refUp(o, this.dist, this.up);
        f.done?.();
        this.onArrive?.(o);
      }
    } else {
      this.sys.copy(this.focus.sys);
      this.loc.copy(this.focus.loc);
      const r = this.focus.radius;
      const k = 1 - Math.exp(-dt * 7);
      const la = Math.log(Math.max(this.dist - r * 0.999, r * 1e-3));
      const lb = Math.log(Math.max(this.goal - r * 0.999, r * 1e-3));
      this.dist = r * 0.999 + Math.exp(la + (lb - la) * k);
      const damp = Math.exp(-dt * 4.5);
      this.vy *= damp;
      this.vp *= damp;
      if (this.idle > 0 && Math.abs(this.vy) + Math.abs(this.vp) > 1e-6) this.applyRotation(this.vy * dt * 60 * 0.9, this.vp * dt * 60 * 0.9);
      if (this.drift && this.idle > 6) {
        const e = clamp((this.idle - 6) / 4);
        this.q.premultiply(qa.setFromAxisAngle(this.up, 0.006 * e * dt));
      }
      // Nivelado: el norte de referencia cambia con la escala y la cámara rueda hacia él.
      this.refUp(this.focus, this.dist, v1);
      const a = this.up.angleTo(v1);
      if (a > 1e-4) {
        v2.crossVectors(this.up, v1);
        if (v2.lengthSq() < 1e-12) v2.set(1, 0, 0);
        this.up.applyAxisAngle(v2.normalize(), a * (1 - Math.exp(-dt * 1.4))).normalize();
      }
      v1.set(0, 0, -1).applyQuaternion(this.q);
      v2.crossVectors(v1, this.up);
      if (v2.lengthSq() > 1e-4) {
        v2.normalize();
        v3.copy(X).applyQuaternion(this.q);
        const roll = Math.atan2(v3.clone().cross(v2).dot(v1), v3.dot(v2));
        this.q.premultiply(qa.setFromAxisAngle(v1, roll * (1 - Math.exp(-dt * 2.2)))).normalize();
      }
    }
    if (this.lookReset) {
      const k = Math.exp(-dt * 3);
      this.lookYaw *= k;
      this.lookPitch *= k;
      if (Math.abs(this.lookYaw) + Math.abs(this.lookPitch) < 1e-4) (this.lookYaw = this.lookPitch = 0), (this.lookReset = false);
    }
    const ks = 1 - Math.exp(-dt * 3.6);
    this.shift.x += (this.shiftGoal.x - this.shift.x) * ks;
    this.shift.y += (this.shiftGoal.y - this.shift.y) * ks;
    this.applyShift();
    this.offset.set(0, 0, this.dist).applyQuaternion(this.q);
    this.cam.quaternion.copy(this.q);
    if (this.lookYaw || this.lookPitch) this.cam.quaternion.multiply(qa.setFromAxisAngle(Y, this.lookYaw)).multiply(qa.setFromAxisAngle(X, this.lookPitch));
    this.cam.position.set(0, 0, 0);
    this.cam.updateMatrixWorld(true);
  }

  /** Proyecta un vector relativo a la cámara a píxeles CSS. Devuelve la profundidad (negativa si está detrás). */
  project(rel: Vector3, w: number, h: number, out: { x: number; y: number }): number {
    v1.copy(rel).applyQuaternion(qa.copy(this.cam.quaternion).invert());
    const z = -v1.z;
    if (z <= 0) return -1;
    const k = h / 2 / Math.tan((this.cam.fov * Math.PI) / 360);
    out.x = (w / 2) * (1 + this.shift.x) + (v1.x / z) * k;
    out.y = (h / 2) * (1 - this.shift.y) - (v1.y / z) * k;
    return z;
  }
}
export { AU };
