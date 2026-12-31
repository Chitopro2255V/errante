import { DAY } from './units';

/** Reloj de simulación. `rate` = segundos simulados por segundo real. */
export class Clock {
  t = Date.now();
  rate = 1;
  paused = false;
  /** Tiempo usado para la rotación propia: limitado para que los planetas no parpadeen a velocidades altas. */
  spinT = this.t;
  /** Segundos reales transcurridos, para animaciones de shader. */
  real = 0;
  static readonly SPIN_CAP = 5400;
  static readonly MIN = Date.UTC(1000, 0, 1);
  static readonly MAX = Date.UTC(2999, 11, 31);

  tick(dt: number) {
    this.real += dt;
    if (this.paused) return;
    const step = this.rate * dt * 1000;
    this.t = Math.min(Clock.MAX, Math.max(Clock.MIN, this.t + step));
    if (Math.abs(this.rate) <= Clock.SPIN_CAP) this.spinT = this.t;
    else this.spinT += Math.sign(this.rate) * Clock.SPIN_CAP * dt * 1000;
  }
  set(t: number) {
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
