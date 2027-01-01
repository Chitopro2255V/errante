import { Quaternion, Vector3, type PerspectiveCamera, type Vector4 } from 'three';
import { VIEW_SHIFT } from './post';

const q = new Quaternion();
const c = new Vector3();

/** Pendientes entre las que se ve una esfera en un eje: `x`, desplazamiento lateral; `z`, distancia al frente. */
function slopes(x: number, z: number, R: number): [number, number] {
  // Toca el plano de la cámara: en ese eje puede llegar a cualquier parte.
  if (z <= R) return [-Infinity, Infinity];
  const s = R * Math.sqrt(Math.max(0, x * x + z * z - R * R));
  const k = z * z - R * R;
  return [(x * z - s) / k, (x * z + s) / k];
}

/**
 * Recuadro de la vista que ocupa una esfera, como (x0, y0, x1, y1) de 0 a 1, o `null` si queda fuera.
 * Los volúmenes se calculan rayo a rayo: dibujar solo este recuadro da la misma imagen por una fracción del trabajo.
 */
export function sphereRect(rel: Vector3, R: number, cam: PerspectiveCamera, out: Vector4): Vector4 | null {
  if (rel.lengthSq() <= R * R * 1.0001) return out.set(0, 0, 1, 1);
  c.copy(rel).applyQuaternion(q.copy(cam.quaternion).invert());
  const z = -c.z;
  if (z <= -R) return null;
  const t = Math.tan((cam.fov * Math.PI) / 360);
  const [x0, x1] = slopes(c.x, z, R);
  const [y0, y1] = slopes(c.y, z, R);
  const to = (s: number, k: number, shift: number) => Math.min(1, Math.max(0, (s / k - shift + 1) / 2));
  const { x: sx, y: sy } = VIEW_SHIFT.value;
  out.set(to(x0, t * cam.aspect, sx), to(y0, t, sy), to(x1, t * cam.aspect, sx), to(y1, t, sy));
  return out.z > out.x && out.w > out.y ? out : null;
}
