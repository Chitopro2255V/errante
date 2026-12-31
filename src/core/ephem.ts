/** Posiciones y orientaciones: astronomy-engine (VSOP87/NOVAS) para lo principal y órbitas keplerianas para el resto. */
import { Body, GeoMoon, HelioState, HelioVector, JupiterMoons, MakeTime, RotationAxis } from 'astronomy-engine';
import { Vector3 } from 'three';
import { eclToWorld, eqToWorld, iauAxes } from './frames';
import { AU, DAY } from './units';

const J2000 = Date.UTC(2000, 0, 1, 12);
const RAD = Math.PI / 180;

export interface Elements {
  /** Semieje mayor (km). */
  a: number;
  e: number;
  /** Inclinación, nodo, argumento del periastro y anomalía media en la época (grados). */
  i: number;
  node: number;
  peri: number;
  M: number;
  /** Periodo (días). */
  P: number;
  /** Época, en días desde J2000. */
  epoch?: number;
}

export function solveKepler(M: number, e: number): number {
  M = ((((M + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  let E = e > 0.8 ? Math.PI * Math.sign(M || 1) : M;
  for (let k = 0; k < 40; k++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-11) break;
  }
  return E;
}

/** Elipse descrita por vectores: r(E) = P (cos E − e) + Q sin E, en el marco del mundo. */
export interface Ellipse {
  P: Vector3;
  Q: Vector3;
  e: number;
  E: number;
}

/** Vectores P y Q en coordenadas planas (x hacia el equinoccio, z normal al plano de referencia). */
function pq(el: Elements): [number[], number[]] {
  const co = Math.cos(el.node * RAD), so = Math.sin(el.node * RAD);
  const cw = Math.cos(el.peri * RAD), sw = Math.sin(el.peri * RAD);
  const ci = Math.cos(el.i * RAD), si = Math.sin(el.i * RAD);
  const b = el.a * Math.sqrt(1 - el.e * el.e);
  return [
    [el.a * (co * cw - so * sw * ci), el.a * (so * cw + co * sw * ci), el.a * sw * si],
    [b * (-co * sw - so * cw * ci), b * (-so * sw + co * cw * ci), b * cw * si],
  ];
}

export class KeplerOrbit {
  readonly ell: Ellipse;
  readonly normal: Vector3;
  /** `basis`: ejes del plano de referencia en el mundo (X nodo de referencia, Y, Z polo). Por defecto, la eclíptica. */
  constructor(
    readonly el: Elements,
    basis?: [Vector3, Vector3, Vector3],
  ) {
    const [p, q] = pq(el);
    const map = (v: number[]) =>
      basis
        ? new Vector3().addScaledVector(basis[0], v[0]).addScaledVector(basis[1], v[1]).addScaledVector(basis[2], v[2])
        : eclToWorld(v[0], v[1], v[2]);
    this.ell = { P: map(p), Q: map(q), e: el.e, E: 0 };
    this.normal = new Vector3().crossVectors(this.ell.P, this.ell.Q).normalize();
  }
  at(d2000: number, out: Vector3): Vector3 {
    const { el, ell } = this;
    const M = el.M * RAD + ((d2000 - (el.epoch ?? 0)) / el.P) * 2 * Math.PI;
    ell.E = solveKepler(M, el.e);
    return out.set(0, 0, 0).addScaledVector(ell.P, Math.cos(ell.E) - el.e).addScaledVector(ell.Q, Math.sin(ell.E));
  }
}

/** Constante gravitacional heliocéntrica (ua³/día²). */
const GM_SUN = 0.0002959122082855911;

/** Elipse osculatriz a partir de posición (ua) y velocidad (ua/día) en el mundo. */
export function osculating(r: Vector3, v: Vector3, out: Ellipse, mu = GM_SUN): Ellipse {
  const R = r.length();
  const v2 = v.lengthSq();
  const a = 1 / (2 / R - v2 / mu);
  const h = new Vector3().crossVectors(r, v);
  const ev = new Vector3().crossVectors(v, h).multiplyScalar(1 / mu).addScaledVector(r, -1 / R);
  const e = ev.length();
  const p = ev.clone().normalize();
  const q = new Vector3().crossVectors(h, p).normalize();
  const b = a * Math.sqrt(1 - e * e);
  out.e = e;
  out.E = Math.atan2(r.dot(q) / b, r.dot(p) / a + e);
  out.P.copy(p).multiplyScalar(a * AU);
  out.Q.copy(q).multiplyScalar(b * AU);
  return out;
}

const time = (ms: number) => MakeTime(new Date(ms));
let lastMs = NaN;
let lastTime = time(0);
const T = (ms: number) => (ms === lastMs ? lastTime : ((lastMs = ms), (lastTime = time(ms))));

/** Posición heliocéntrica en km. */
export function helio(body: Body, ms: number, out: Vector3): Vector3 {
  const v = HelioVector(body, T(ms));
  return eqToWorld(v.x, v.y, v.z, out).multiplyScalar(AU);
}
const tr = new Vector3();
const tv = new Vector3();
export function helioEllipse(body: Body, ms: number, out: Ellipse): Ellipse {
  const s = HelioState(body, T(ms));
  eqToWorld(s.x, s.y, s.z, tr);
  eqToWorld(s.vx, s.vy, s.vz, tv);
  return osculating(tr, tv, out);
}
export function moonGeo(ms: number, out: Vector3): Vector3 {
  const v = GeoMoon(T(ms));
  return eqToWorld(v.x, v.y, v.z, out).multiplyScalar(AU);
}
/** Io, Europa, Ganímedes y Calisto respecto de Júpiter (km). */
export function galilean(ms: number, out: Vector3[], vel?: Vector3[]): Vector3[] {
  const j = JupiterMoons(T(ms));
  [j.io, j.europa, j.ganymede, j.callisto].forEach((s, k) => {
    eqToWorld(s.x, s.y, s.z, out[k]).multiplyScalar(AU);
    if (vel) eqToWorld(s.vx, s.vy, s.vz, vel[k]);
  });
  return out;
}
/** Polo norte y meridiano cero de un cuerpo en el marco del mundo. */
export function axes(body: Body, ms: number, north: Vector3, prime: Vector3) {
  const a = RotationAxis(body, time(ms));
  iauAxes(a.ra * 15, a.dec, a.spin, north, prime);
}
export const toD2000 = (ms: number) => (ms - J2000) / DAY;
export { Body };
