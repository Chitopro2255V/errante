/**
 * Trayectoria óptima de zoom y desplazamiento de van Wijk y Nuij (2003), escrita con
 * identidades hiperbólicas que no pierden precisión cuando la separación es 10¹⁵ veces
 * mayor que la distancia inicial (de la Tierra a otra galaxia).
 */
export interface PathPoint {
  /** Distancia de la cámara al punto de interés. */
  w: number;
  /** Fracción recorrida desde el origen; exacta cerca de 0. */
  fromA: number;
  /** Fracción restante hasta el destino; exacta cerca de 0. */
  toB: number;
}

const RHO = 1.25;
const R2 = RHO * RHO;

export class ZoomPath {
  readonly length: number;
  private r0 = 0;
  private r1 = 0;
  private flat = false;

  constructor(
    readonly w0: number,
    readonly w1: number,
    readonly D: number,
  ) {
    if (D < 1e-9 * Math.max(w0, w1)) {
      this.flat = true;
      this.length = Math.abs(Math.log(w1 / w0)) / RHO;
      return;
    }
    const dw = (w1 - w0) * (w1 + w0);
    const b0 = (dw + R2 * R2 * D * D) / (2 * w0 * R2 * D);
    const b1 = (dw - R2 * R2 * D * D) / (2 * w1 * R2 * D);
    this.r0 = -Math.asinh(b0);
    this.r1 = -Math.asinh(b1);
    this.length = (this.r1 - this.r0) / RHO;
  }

  at(f: number, out: PathPoint): PathPoint {
    const s = f * this.length;
    if (this.flat) {
      out.w = this.w0 * (this.w1 / this.w0) ** f;
      out.fromA = f;
      out.toB = 1 - f;
      return out;
    }
    const x = RHO * s;
    const y = RHO * (this.length - s);
    out.w = (this.w0 * Math.cosh(this.r0)) / Math.cosh(x + this.r0);
    out.fromA = ((this.w0 / R2) * Math.sinh(x)) / Math.cosh(x + this.r0) / this.D;
    out.toB = ((this.w1 / R2) * Math.sinh(y)) / Math.cosh(y - this.r1) / this.D;
    return out;
  }

  /** Duración en segundos: crece con el logaritmo de lo recorrido y se mantiene agradable. */
  get duration() {
    return Math.min(15, Math.max(2.2, 1.6 + this.length * 0.2));
  }
}
