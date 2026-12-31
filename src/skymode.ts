import { L } from './core/lang';
import { Vector3 } from 'three';
import type { Atlas } from './atlas';
import { CEL_NORTH } from './core/frames';
import { LENS } from './core/rig';
import type { Obj } from './core/types';
import { AU, PC, clamp } from './core/units';
import type { Engine } from './engine';
import { Sky, type Con } from './scene/sky';
import { SkyDock } from './ui/dock';
import { Charts } from './ui/charts';
import { reduced } from './ui/dom';

/** Distancia al Sol desde la que se mira el cielo: la cámara siempre le da la espalda. */
const POST = 3000 * AU;
const v = new Vector3();

/** Mirador de constelaciones: la cámara se queda junto al Sol y solo gira, como en un planetario. */
export class SkyMode {
  readonly dock: SkyDock;
  readonly charts: Charts;
  /** Teclas de giro pulsadas. */
  readonly keys = new Set<string>();
  /** Muestra la ficha de una constelación. */
  onSelect?: (o: Obj) => void;
  /** Se entra, se sale o cambia la tradición. */
  onChange?: () => void;
  /** Sale del mirador y vuelve a lo que se estaba viendo. */
  onBack?: (o: Obj, d: number) => void;
  onNotice?: (t: string) => void;
  /** Parte de la vista que deja libre la ficha: ancho y alto. */
  room = () => [1, 1];
  private back: { o: Obj; d: number } | null = null;
  private pending: Con | null | undefined;

  constructor(private e: Engine, private atlas: Atlas) {
    const { sky } = e;
    this.charts = new Charts(sky);
    this.dock = new SkyDock(sky);
    this.charts.onPick = (c) => void this.show(c);
    this.dock.onAll = () => void this.charts.show(sky.culture.id);
    this.dock.onExit = () => this.exit();
    this.dock.onCulture = (id) => void this.use(id);
  }
  get open() {
    return this.e.sky.open;
  }
  /** Constelación de un enlace, aunque su tradición no se haya cargado todavía. */
  async find(id: string): Promise<Con | undefined> {
    await this.e.sky.load(Sky.cultureOf(id));
    return this.e.sky.byId(id);
  }

  /** Abre el mirador, o gira hacia otra constelación si ya está abierto. */
  async show(c?: Con | null) {
    const { rig, sky, solar, ready } = this.e;
    if (!ready) return this.onNotice?.(L('Los catálogos aún se están cargando. Prueba en unos segundos.', 'The catalogs are still loading. Try again in a few seconds.'));
    if (c && c.culture !== sky.culture) await sky.use(c.culture.id);
    else if (!sky.cons.length) await sky.use(sky.culture.id);
    sky.sel = c ?? null;
    if (!sky.open) {
      if (rig.focus.kind !== 'constelación') this.back = { o: rig.focus, d: rig.dist };
      sky.open = true;
      this.keys.clear();
      rig.north = CEL_NORTH;
      // Sin elegir ninguna se mira al lado opuesto al Sol: el cielo que hay en lo alto a medianoche.
      const look = c?.dir ?? v.copy(this.atlas.get('tierra')!.loc).normalize().clone();
      this.frameUp(c);
      if (reduced()) {
        rig.stand(solar.sunObj, look, POST);
        this.landed();
      } else {
        rig.flyTo(solar.sunObj, { dist: POST, dir: look, aim: look });
        this.pending = undefined;
      }
      this.dock.start(matchMedia('(pointer: coarse)').matches);
      this.onChange?.();
    } else if (rig.flight) this.pending = c;
    else if (c) this.aim(c), history.replaceState(null, '', `#${c.id}`);
    this.dock.sync();
    if (c) this.onSelect?.(c.obj);
  }
  private aim(c: Con) {
    if (reduced()) this.e.rig.turnTo(c.dir, 0);
    else this.e.rig.turnTo(c.dir);
    this.frameUp(c);
  }
  private frameUp(c?: Con | null) {
    const [fw, fh] = this.room();
    // Un poco de cielo alrededor ayuda a situarse: ninguna figura se acerca del todo.
    this.e.rig.lensGoal = c ? this.e.rig.fit(Math.max(c.size, 0.11), fw, fh) : 1.5;
  }
  /** Vuelve a encuadrar la elegida cuando cambia el sitio libre. */
  refit() {
    if (this.open && this.e.sky.sel && !this.e.rig.flight) this.frameUp(this.e.sky.sel);
  }
  /** La cámara ha llegado: desde aquí solo gira. */
  landed() {
    const { rig, sky } = this.e;
    rig.release();
    if (this.pending) this.aim(this.pending);
    else if (sky.sel) this.frameUp(sky.sel);
    this.pending = undefined;
    history.replaceState(null, '', `#${sky.sel?.id ?? 'cielo'}`);
    document.title = sky.sel ? L(`${sky.sel.name} en Errante`, `${sky.sel.name} on Errante`) : L('Constelaciones en Errante', 'Constellations on Errante');
  }
  select(c: Con) {
    const { sky } = this.e;
    if (sky.sel === c) this.onSelect?.(c.obj);
    else void this.show(c);
  }
  /** Se ha cerrado la ficha. */
  clear() {
    if (this.e.sky.aside) return;
    this.e.sky.sel = null;
    if (this.open) history.replaceState(null, '', '#cielo');
  }
  /** Mira la constelación elegida desde un lado: se ve a qué distancia está cada estrella. */
  async aside(c: Con) {
    const { rig, sky } = this.e;
    if (c.culture !== sky.culture || !sky.cons.length) await sky.use(c.culture.id);
    if (rig.focus.kind !== 'constelación' && !this.open) this.back = { o: rig.focus, d: rig.dist };
    this.leave();
    sky.sel = c;
    // Que quepan el Sol y casi todas las estrellas en la parte libre de la vista.
    const [fw, fh] = this.room();
    const half = 0.62 * c.far * PC;
    const dist = Math.max(half / (rig.baseTan * fw * (this.e.cssW / this.e.cssH)), (0.5 * half) / (rig.baseTan * fh));
    if (reduced()) rig.place(c.obj, c.obj.arrive!.dir!, dist);
    else rig.flyTo(c.obj, { dist });
  }
  private async use(id: string) {
    const { sky } = this.e;
    await sky.use(id);
    this.dock.sync();
    this.onChange?.();
    history.replaceState(null, '', '#cielo');
  }
  /** Cierra el mirador sin mover la cámara. */
  leave() {
    const { rig, sky } = this.e;
    sky.sel = sky.hover = null;
    if (!sky.open) return;
    sky.open = false;
    rig.north = null;
    rig.lensGoal = 1;
    this.keys.clear();
    this.dock.stop();
    rig.settle();
    this.onChange?.();
  }
  exit() {
    if (!this.open) return;
    this.leave();
    const b = this.back ?? { o: this.atlas.get('tierra')!, d: NaN };
    this.back = null;
    this.onBack?.(b.o, Number.isFinite(b.d) ? b.d : b.o.radius * b.o.view);
  }

  zoom(d: number) {
    const { rig } = this.e;
    rig.lensGoal = clamp(rig.lensGoal * Math.exp(-d), LENS[0], LENS[1]);
  }
  /** Antes de mover la cámara: giro con las flechas y sitio de espaldas al Sol. */
  steer(dt: number) {
    const { rig } = this.e;
    if (!rig.free) return;
    const k = (c: string) => (this.keys.has(c) ? 1 : 0);
    const turn = 1.1 * dt * Math.min(1, rig.lens);
    const yaw = k('ArrowLeft') - k('ArrowRight');
    const pitch = k('ArrowUp') - k('ArrowDown');
    if (yaw || pitch) rig.steer(yaw * turn, pitch * turn);
    rig.vel.set(0, 0, 0);
    rig.offset.set(0, 0, -POST).applyQuaternion(rig.q);
  }
  /** Constelación bajo un punto de la pantalla (píxeles CSS). */
  at(x: number, y: number, coarse: boolean): Con | null {
    const { rig, cssW, cssH, sky } = this.e;
    return sky.at(rig.ray(x, y, cssW, cssH, v).clone(), clamp((coarse ? 46 : 34) / rig.px, 0.012, 0.09));
  }
}
