import { DAY } from './units';

/** Reloj de simulación. `rate` = segundos simulados por segundo real. */
export class Clock {
  t = Date.now();
  rate = 1;
  paused = false;
  /** Tiempo usado para la rotación propia: limitado para que los planetas no parpadeen a velocidades altas. */
  spinT = this.t;
  /** Diferencia de giro (ms) con la que se abre la portada, para casar con su imagen; `release` la deshace poco a poco. */
  lag = 0;
  private lag0 = 0;
  private lagT = 1;
  /** Segundos reales transcurridos, para animaciones de shader. */
  real = 0;
  static readonly SPIN_CAP = 5400;
  static readonly MIN = Date.UTC(1000, 0, 1);
  static readonly MAX = Date.UTC(2999, 11, 31);

  tick(dt: number) {
    this.real += dt;
    if (this.lagT < 1) {
      const x = (this.lagT = Math.min(1, this.lagT + dt / 7));
      this.lag = this.lag0 * (1 - x * x * x * (x * (x * 6 - 15) + 10));
    }
    if (this.paused) return;
    const step = this.rate * dt * 1000;
    this.t = Math.min(Clock.MAX, Math.max(Clock.MIN, this.t + step));
    if (Math.abs(this.rate) <= Clock.SPIN_CAP) this.spinT = this.t;
    else this.spinT += Math.sign(this.rate) * Clock.SPIN_CAP * dt * 1000;
  }
  release() {
    this.lag0 = this.lag;
    this.lagT = 0;
  }
  set(t: number) {
    this.lag = this.lag0 = 0;
    this.t = this.spinT = Math.min(Clock.MAX, Math.max(Clock.MIN, t));
  }
  now() {
    this.set(Date.now());
    this.rate = 1;
    this.paused = false;
  }
  get date() {
    return new Date(this.t);
  }
  /** Días julianos desde J2000.0 (aprox. TT ≈ UTC). */
  get d2000() {
    return (this.t - Date.UTC(2000, 0, 1, 12)) / DAY;
  }
}
