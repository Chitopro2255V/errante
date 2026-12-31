/**
 * Marcos de referencia. El mundo usa la eclíptica J2000 con Y hacia el polo norte eclíptico:
 *   (x, y, z)_mundo = (x_ecl, z_ecl, −y_ecl)
 */
import { Matrix4, Quaternion, Vector3 } from 'three';

const EPS = (23.4392911 * Math.PI) / 180;
const CE = Math.cos(EPS);
const SE = Math.sin(EPS);
const RAD = Math.PI / 180;

/** Vector ecuatorial J2000 → mundo. */
export function eqToWorld(x: number, y: number, z: number, out = new Vector3()): Vector3 {
  return out.set(x, -SE * y + CE * z, -(CE * y + SE * z));
}
/** Vector eclíptico J2000 → mundo. */
export function eclToWorld(x: number, y: number, z: number, out = new Vector3()): Vector3 {
  return out.set(x, z, -y);
}
/** Ascensión recta y declinación (grados) → dirección unitaria del mundo. */
export function radec(ra: number, dec: number, out = new Vector3()): Vector3 {
  const r = ra * RAD;
  const d = dec * RAD;
  return eqToWorld(Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d), out);
}

export const ECL_NORTH = new Vector3(0, 1, 0);
/** Polo norte del cielo, visto desde la Tierra. */
export const CEL_NORTH = radec(0, 90);
export const GAL_NORTH = radec(192.85948, 27.12825);
export const GAL_CENTER = radec(266.4051, -28.936175);
/** Dirección l = 90°, b = 0°: sentido de la rotación galáctica en el Sol. */
export const GAL_ROT = new Vector3().crossVectors(GAL_NORTH, GAL_CENTER).normalize();
export const SGAL_NORTH = radec(283.75420, 15.70894);

/** Coordenadas galácticas (l, b en grados) → dirección del mundo. */
export function galactic(l: number, b: number, out = new Vector3()): Vector3 {
  const cb = Math.cos(b * RAD);
  return out
    .set(0, 0, 0)
    .addScaledVector(GAL_CENTER, cb * Math.cos(l * RAD))
    .addScaledVector(GAL_ROT, cb * Math.sin(l * RAD))
    .addScaledVector(GAL_NORTH, Math.sin(b * RAD));
}

const m = new Matrix4();
/**
 * Orientación de un cuerpo a partir de su polo norte y la dirección del meridiano cero.
 * Local: +X meridiano cero, +Y polo norte, −Z longitud 90° este.
 */
export function bodyQuat(north: Vector3, prime: Vector3, out = new Quaternion()): Quaternion {
  const z = new Vector3().crossVectors(prime, north).normalize();
  const x = new Vector3().crossVectors(north, z).normalize();
  return out.setFromRotationMatrix(m.makeBasis(x, north, z));
}

/** Polo y meridiano cero según el convenio de la UAI (grados, ecuatorial J2000). */
export function iauAxes(ra: number, dec: number, w: number, north: Vector3, prime: Vector3) {
  const a = ra * RAD;
  const d = dec * RAD;
  const cw = Math.cos(w * RAD);
  const sw = Math.sin(w * RAD);
  const nx = Math.cos(d) * Math.cos(a);
  const ny = Math.cos(d) * Math.sin(a);
  const nz = Math.sin(d);
  const qx = -Math.sin(a);
  const qy = Math.cos(a);
  // n × q, con q = nodo ascendente del ecuador del cuerpo
  const cx = ny * 0 - nz * qy;
  const cy = nz * qx - nx * 0;
  const cz = nx * qy - ny * qx;
  eqToWorld(nx, ny, nz, north);
  eqToWorld(qx * cw + cx * sw, qy * cw + cy * sw, cz * sw, prime);
}

/** Dos vectores perpendiculares a n. */
export function basisFor(n: Vector3): [Vector3, Vector3] {
  const a = Math.abs(n.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  const u = new Vector3().crossVectors(a, n).normalize();
  return [u, new Vector3().crossVectors(n, u)];
}
