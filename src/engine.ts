import { Vector3, WebGLRenderer, type PerspectiveCamera, type Scene, type Vector4, type WebGLRenderTarget } from 'three';
import { Clock } from './core/clock';
import { Post, draw } from './core/post';
import { pickQuality } from './core/quality';
import { Rig } from './core/rig';
import { Textures } from './core/textures';
import type { Obj } from './core/types';
import { clamp, lerp } from './core/units';
import { Pace } from './core/pace';
import { Warmer } from './core/warm';
import { noise } from './scene/noise3d';
import type { Ctx, Options } from './scene/context';
import { SolarSystem } from './scene/solar';
import { StarField } from './scene/starfield';
import { Cosmos } from './scene/cosmos';
import { StarSystems } from './scene/systems';
import { BlackHoles } from './scene/blackhole';
import { Nebulae } from './scene/nebula';
import { Pulsars } from './scene/pulsar';
import { Markers } from './scene/markers';
import { Sky } from './scene/sky';
import { Streaks } from './scene/streaks';
import { Swarm } from './scene/swarm';
import { CULTURES } from './data/skylore';
import { settleAndromeda } from './scene/andromeda';

export class Engine {
  readonly ctx: Ctx;
  readonly post: Post;
  readonly rig = new Rig();
  readonly clock = new Clock();
  readonly solar: SolarSystem;
  readonly stars: StarField;
  readonly cosmos: Cosmos;
  readonly systems: StarSystems;
  readonly holes: BlackHoles;
  readonly nebulae: Nebulae;
  readonly pulsars: Pulsars;
  readonly markers: Markers;
  readonly streaks: Streaks;
  readonly swarm: Swarm;
  readonly sky: Sky;
  readonly canvas: HTMLCanvasElement;
  frame = 0;
  /** La imagen de la portada tapa la escena y aún no puede sustituirla: se prepara todo sin dibujarlo. */
  hidden = false;
  /** Cuadros dibujados. */
  drawn = 0;
  /** Tamaño en píxeles CSS. */
  cssW = 1;
  cssH = 1;
  onFrame?: (dt: number) => void;
  /** Se llama antes de mover la cámara, con los astros ya en su sitio. */
  onSteer?: (dt: number) => void;
  private last = 0;
  private pace = new Pace();
  private manual = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const r = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false;
    r.setPixelRatio(1);
    // Revisar cada sombreador obliga a esperar a que termine de compilarse.
    r.debug.checkShaderErrors = import.meta.env.DEV;
    const q = pickQuality(r.getContext() as WebGL2RenderingContext);
    const opt: Options = { orbits: true, labels: true, enlarge: true, constellations: false, exoplanets: false, pulsars: false, clusters: false, deepsky: true, belts: true };
    this.post = new Post(q.samples, q.volScale);
    const warm = new Warmer(r, this.rig.cam, this.post.hdr);
    this.ctx = { renderer: r, rig: this.rig, clock: this.clock, tex: new Textures(r, q.texBudget), warm, opt, q, dt: 0, w: 1, h: 1, dpr: 1, px: 1, starDim: 1 };
    this.solar = new SolarSystem(this.ctx);
    this.stars = new StarField(this.ctx);
    this.cosmos = new Cosmos(this.ctx);
    this.systems = new StarSystems(this.ctx, this.stars);
    this.holes = new BlackHoles(this.ctx, this.cosmos, this.systems);
    this.nebulae = new Nebulae(this.ctx);
    this.pulsars = new Pulsars(this.ctx);
    this.markers = new Markers(this.ctx);
    this.streaks = new Streaks(this.ctx);
    this.swarm = new Swarm(this.ctx);
    this.sky = new Sky(this.ctx, this.stars, this.systems);
    this.systems.constellationName = (c) => this.cosmos.constellations.get(c) ?? c;
    for (const o of this.solar.home) warm.watch(o, 0, true);
    for (const p of [this.stars.sky, ...this.post.passes]) warm.pass(p, 0);
    warm.pass(this.post.pOut, 0, true);
    warm.watch(noise.scene);
    for (const p of [...this.cosmos.passes, this.nebulae.pass, this.holes.pass]) warm.pass(p, 2);
    this.resize();
    addEventListener('resize', () => this.resize());
    // En el teléfono, el lienzo cambia de tamaño al girarlo o al esconderse la barra, a veces después del aviso de `resize`.
    new ResizeObserver(() => (canvas.clientWidth !== this.cssW || canvas.clientHeight !== this.cssH) && this.resize()).observe(canvas);
    // El sistema puede quitarle la gráfica a una pestaña en segundo plano. Lo ya calculado se pierde: se vuelve a cargar la misma vista.
    canvas.addEventListener('webglcontextrestored', () => location.reload());
  }

  /** La Tierra de la portada, completa. */
  home: Promise<unknown> = Promise.resolve();
  /** Carga los catálogos. Lo primero es lo que se ve al entrar; lo que pesa y queda lejos, al final. */
  async load() {
    const direct = location.hash.length > 1;
    this.home = this.solar.preload('tierra', direct ? 'low' : 'high');
    const stars = this.stars.load();
    if (!direct) await Promise.race([Promise.all([this.home, stars]), new Promise((r) => setTimeout(r, 1500))]);
    await Promise.all([stars, this.cosmos.load(), this.systems.load(), this.pulsars.load(), this.sky.load('moderna')]);
    this.holes.build();
    const m31 = this.cosmos.gals.get('andromeda');
    if (m31) this.swarm.setBeacons(settleAndromeda(m31, this.systems, this.nebulae));
    this.ready = true;
    void this.rest();
  }
  private async rest() {
    await Promise.race([this.home, new Promise((r) => setTimeout(r, 8000))]);
    void this.stars.sharpen();
    // Las demás tradiciones del cielo pesan poco y así el buscador las encuentra.
    await Promise.allSettled([this.markers.load(this.systems, this.pulsars), ...CULTURES.map((c) => this.sky.load(c.id))]);
    this.onSky?.();
    void this.cosmos.loadWeb();
  }
  /** Todas las tradiciones están cargadas. */
  onSky?: () => void;
  ready = false;

  resize() {
    this.cssW = this.canvas.clientWidth || innerWidth;
    this.cssH = this.canvas.clientHeight || innerHeight;
    const c = this.ctx;
    c.dpr = c.q.dpr * this.pace.scale;
    c.w = Math.max(1, Math.round(this.cssW * c.dpr));
    c.h = Math.max(1, Math.round(this.cssH * c.dpr));
    c.renderer.setSize(c.w, c.h, false);
    this.post.resize(c.w, c.h);
    this.rig.resize(this.cssW, this.cssH);
    c.px = this.rig.px * c.dpr;
  }

  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.manual) requestAnimationFrame(loop);
      const dt = (now - this.last) / 1000;
      this.last = now;
      this.adapt(dt);
      this.step(Math.min(0.1, dt));
    };
    requestAnimationFrame(loop);
  }
  /** Para pruebas: detiene el bucle y deja avanzar cuadro a cuadro. */
  freeze() {
    this.manual = true;
  }

  /** Mientras se trabaja por adelantado, los cuadros largos no dicen nada del equipo. */
  private adapt(dt: number) {
    if (document.hidden || this.drawn < 30 || dt > 0.5 || !this.complete || !noise.texture || this.cosmos.growing) return;
    if (this.pace.push(dt)) this.resize();
  }
  /** Está preparado todo lo que ocupa un buen trozo de la vista. */
  get complete() {
    return !(this.ctx.warm.pending(1) || this.cosmos.missing || this.nebulae.missing || this.holes.waiting);
  }

  step(dt: number) {
    const c = this.ctx;
    c.dt = dt;
    this.frame++;
    c.tex.frame = this.frame;
    this.clock.tick(dt);
    this.solar.tick();
    this.systems.tick();
    this.onSteer?.(dt);
    this.rig.update(dt);
    c.px = this.rig.px * c.dpr;
    this.solar.update();
    this.cosmos.update();
    this.systems.update();
    this.sky.update();
    this.stars.veil = 1 - 0.5 * this.sky.gaze;
    this.stars.update();
    this.swarm.update(this.cosmos);
    this.holes.update();
    this.nebulae.update();
    this.pulsars.update();
    this.markers.update();
    this.streaks.update(this.rig.dist);
    c.starDim = lerp(c.starDim, 1 - 0.72 * clamp(this.solar.glow), 1 - Math.exp(-dt * 3));
    this.prepare();
    // Detrás de la portada basta un ensayo: el primer dibujo de cada sombreador es el más lento.
    const wait = c.warm.pending(0);
    if (this.hidden ? !this.drawn && !wait && this.solar.homeReady : this.drawn || !wait) this.render(), this.drawn++;
    this.onFrame?.(dt);
  }

  /** Trabajo por adelantado, un poco en cada cuadro: sombreadores, ruido y modelos de galaxias. */
  private prepare() {
    const { renderer: r, warm } = this.ctx;
    warm.watch(this.stars.scene, 0);
    for (const { scene } of [this.cosmos, this.solar, this.systems, this.nebulae, this.pulsars, this.markers, this.streaks, this.swarm, this.sky]) warm.watch(scene);
    warm.tick();
    // Un paso no empieza hasta que la gráfica ha terminado el anterior: así el trabajo no se acumula delante de la imagen.
    const gl = r.getContext() as WebGL2RenderingContext;
    if (this.fence && gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED) return;
    gl.deleteSync(this.fence);
    this.fence = null;
    const did = noise.texture ? this.cosmos.grow() : warm.ready(noise) && noise.grow(r);
    if (!did) return;
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }
  private fence: WebGLSync | null = null;

  /** Cielo profundo: panorama, cosmos, volúmenes y estrellas. `vol`, búfer de paso de los volúmenes. */
  private background(cam: PerspectiveCamera, target: WebGLRenderTarget, vol: WebGLRenderTarget) {
    const { renderer: r } = this.ctx;
    const { post } = this;
    this.stars.renderSky(target, cam);
    draw(r, this.cosmos.scene, cam, target);
    const compose = (grains: Scene | null, soft: number, rect: Vector4) => {
      post.compositeVolumes(r, soft, rect, vol, target);
      if (grains) draw(r, grains, cam, target);
      post.clearVolumes(r, vol);
    };
    this.cosmos.renderVolumes(vol, cam, (g, inside, rect) => compose(g.view!.pts.visible ? g.view!.scene : null, inside, rect));
    this.nebulae.render(vol, cam, compose);
    draw(r, this.stars.scene, cam, target);
    if (this.swarm.scene.visible) draw(r, this.swarm.scene, cam, target);
  }

  private render() {
    const { renderer: r } = this.ctx;
    const cam = this.rig.cam;
    const { hdr } = this.post;
    this.cosmos.missing = this.nebulae.missing = false;
    this.post.clearVolumes(r);
    r.setRenderTarget(hdr);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, false);
    // Un agujero negro a pantalla completa ya incluye su propio fondo.
    if (this.holes.fade < 0.999) {
      this.background(cam, hdr, this.post.vol);
      draw(r, this.sky.scene, cam, hdr);
      draw(r, this.markers.scene, cam, hdr);
      for (const { scene } of [this.systems, this.pulsars, this.solar, this.streaks]) if (scene.visible) draw(r, scene, cam, hdr);
    }
    this.holes.render(this.post, (c, t, vol) => {
      this.background(c, t, vol);
      this.systems.renderFor(c, t);
    });
    this.post.finish(r, (this.frame % 64) * 5.588);
  }

  /** Dirección hacia la estrella que ilumina un objeto. */
  starDir(o: Obj): Vector3 | null {
    if ((o.sys.lengthSq() === 0 && o.kind !== 'sol') || o.kind === 'exoplaneta') return o.loc.clone().negate().normalize();
    return null;
  }
}
