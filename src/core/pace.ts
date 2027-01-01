/** Cuadros que forman una medida. */
const WINDOW = 30;

/**
 * Resolución dinámica. Cada medio segundo mira la duración típica de un cuadro (la mediana: un tirón suelto no cuenta),
 * baja en proporción a lo que falta y se recupera cuando sobra tiempo.
 */
export class Pace {
  scale = 1;
  private times: number[] = [];
  /** Segundos seguidos con margen, y los que hacen falta para volver a subir: el doble tras cada intento fallido. */
  private calm = 0;
  private patience = 6;
  /** Segundos desde la última subida. */
  private since = Infinity;
  /** Punto de partida de la bajada en curso: si bajar no ayuda, el límite es otro y se devuelve la nitidez. */
  private from: { scale: number; dt: number; steps: number } | null = null;
  private rest = 0;
  constructor(private min = 0.5) {}

  /** Recibe la duración de un cuadro, en segundos; devuelve `true` si ha cambiado la escala. */
  push(dt: number): boolean {
    this.times.push(dt);
    this.since += dt;
    this.rest -= dt;
    if (this.times.length < WINDOW) return false;
    const mid = this.times.sort((a, b) => a - b)[WINDOW >> 1];
    this.times = [];
    const was = this.scale;
    if (mid > 1 / 42) {
      this.calm = 0;
      if (this.rest > 0) return false;
      if (this.from && this.from.steps > 1 && mid > this.from.dt * 0.92) {
        // Ahorro de energía, otra pestaña, un procesador lento… Menos puntos no lo arreglan.
        this.scale = this.from.scale;
        this.from = null;
        this.rest = 60;
      } else if (this.scale > this.min) {
        if (this.since < 12) this.patience = Math.min(300, this.patience * 2);
        this.since = Infinity;
        this.from ??= { scale: this.scale, dt: mid, steps: 0 };
        this.from.steps++;
        this.scale = Math.max(this.min, this.scale * Math.max(0.72, Math.sqrt(1 / 55 / mid)));
      }
    } else {
      this.from = null;
      this.calm = mid < 1 / 56 ? this.calm + mid * WINDOW : 0;
      if (this.calm > this.patience && this.scale < 1) (this.scale = Math.min(1, this.scale * 1.15)), (this.calm = 0), (this.since = 0);
    }
    return this.scale !== was;
  }
}
