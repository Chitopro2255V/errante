import { HalfFloatType, WebGLRenderTarget, type Camera, type Material, type Mesh, type Object3D, type WebGLRenderer } from 'three';
import type { FullPass } from './post';

/** Urgencia: 0, hace falta para el primer cuadro; 1, está a la vista; 2, se verá más adelante. */
type Rank = 0 | 1 | 2;
interface Job { o: Object3D; m: Material; rank: Rank; ready: boolean; screen: boolean; pass?: FullPass }
interface Program { isReady(): boolean; getUniforms(): unknown }

/**
 * Prepara los sombreadores en segundo plano. Compilar uno al dibujarlo por primera vez detiene la página, y los de
 * nebulosas, galaxias y agujeros negros son largos: aquí se encargan con tiempo y nada se dibuja hasta que el suyo está listo.
 */
export class Warmer {
  private jobs = new WeakMap<Material, Job>();
  private queue: Job[] = [];
  private busy: Job[] = [];
  constructor(
    private r: WebGLRenderer,
    private cam: Camera,
    private target: WebGLRenderTarget,
  ) {}
  /** Donde se estrenan los pases a pantalla completa. */
  private probe = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });

  /** Apunta lo que haya de nuevo en una escena; lo que está a la vista pasa delante. */
  watch(o: Object3D, rank: Rank = 1, shown = true) {
    shown &&= o.visible;
    const m = (o as Mesh).material as Material | undefined;
    if (m) {
      const j = this.jobs.get(m) ?? this.add({ o, m, rank: 2, ready: false, screen: false });
      if (shown && !j.ready && j.rank > rank) j.rank = rank;
    }
    for (const c of o.children) this.watch(c, rank, shown);
  }
  /** Lo mismo con un pase a pantalla completa. screen: dibuja en el lienzo y no en un búfer. */
  pass(pass: FullPass, rank: Rank, screen = false) {
    this.add({ o: pass.scene, m: pass.mat, rank, ready: false, screen, pass });
  }
  private add(j: Job) {
    j.m.visible = false;
    this.jobs.set(j.m, j);
    this.queue.push(j);
    return j;
  }
  ready(p: { mat: Material }) {
    return !!this.jobs.get(p.mat)?.ready;
  }
  /** Igual, para algo que ya hace falta en la vista: si no está, pasa delante. */
  need(p: { mat: Material }) {
    const j = this.jobs.get(p.mat);
    if (j && !j.ready && j.rank > 1) j.rank = 1;
    return !!j?.ready;
  }
  /** ¿Queda algo por preparar con esta urgencia o más? */
  pending(rank: Rank) {
    return this.busy.some((j) => j.rank <= rank) || this.queue.some((j) => j.rank <= rank);
  }

  /** Una vez por cuadro: enseña lo que ya está y encarga lo siguiente. Lo que no corre prisa va de dos en dos, para no acaparar el equipo. */
  tick() {
    this.busy = this.busy.filter((j) => !this.show(j));
    const t = performance.now();
    while (this.queue.length) {
      const j = this.queue.reduce((a, b) => (b.rank < a.rank ? b : a));
      if ((j.rank === 2 && this.busy.length > 1) || (j.rank && performance.now() - t > 2)) break;
      this.queue.splice(this.queue.indexOf(j), 1);
      this.r.setRenderTarget(j.screen ? null : this.target);
      this.r.compile(j.o, this.cam);
      // Los que repiten un sombreador ya preparado quedan listos en el acto.
      if (!this.show(j)) this.busy.push(j);
    }
  }
  private show(j: Job): boolean {
    const p = (this.r.properties.get(j.m) as { currentProgram?: Program }).currentProgram;
    if (p && !p.isReady()) return false;
    p?.getUniforms();
    j.m.visible = j.ready = true;
    // Algunos controladores terminan el trabajo con el primer uso: un punto basta para estrenarlo.
    if (j.pass && !j.screen) j.pass.render(this.r, this.probe);
    return true;
  }
}
