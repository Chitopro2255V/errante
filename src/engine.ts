import { Vector3, WebGLRenderer, type PerspectiveCamera, type Scene, type WebGLRenderTarget } from 'three';
import { Clock } from './core/clock';
import { Post } from './core/post';
import { pickQuality } from './core/quality';
import { Rig } from './core/rig';
import { Textures } from './core/textures';
import type { Obj } from './core/types';
import { clamp, lerp } from './core/units';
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
  /** Tamaño en píxeles CSS. */
  cssW = 1;
  cssH = 1;
  onFrame?: (dt: number) => void;
  /** Se llama antes de mover la cámara, con los astros ya en su sitio. */
  onSteer?: (dt: number) => void;
  private last = 0;
  private slow = 0;
  private fast = 0;
  private scale = 1;
  private manual = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const r = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false;
    r.setPixelRatio(1);
    const q = pickQuality(r.getContext() as WebGL2RenderingContext);
    const opt: Options = { orbits: true, labels: true, enlarge: true, constellations: false, exoplanets: false, pulsars: false, clusters: false, deepsky: true, belts: true };
    this.post = new Post(q.samples, q.volScale);
    this.ctx = { renderer: r, rig: this.rig, clock: this.clock, tex: new Textures(r, q.texBudget), opt, q, dt: 0, w: 1, h: 1, dpr: 1, px: 1, starDim: 1 };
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
    this.resize();
    addEventListener('resize', () => this.resize());
    // En el teléfono, el lienzo cambia de tamaño al girarlo o al esconderse la barra, a veces después del aviso de `resize`.
    new ResizeObserver(() => (canvas.clientWidth !== this.cssW || canvas.clientHeight !== this.cssH) && this.resize()).observe(canvas);
    // El sistema puede quitarle la gráfica a una pestaña en segundo plano. Lo ya calculado se pierde: se vuelve a cargar la misma vista.
    canvas.addEventListener('webglcontextrestored', () => location.reload());
  }

  /** Carga los catálogos. La Tierra ya se ve mientras tanto. */
  async load() {
    void this.solar.preload();
    await Promise.all([this.stars.load(), this.cosmos.load(), this.systems.load(), this.pulsars.load(), this.sky.load('moderna')]);
    void this.markers.load(this.systems, this.pulsars);
    this.holes.build();
    const m31 = this.cosmos.gals.get('andromeda');
    if (m31) this.swarm.setBeacons(settleAndromeda(m31, this.systems, this.nebulae));
    this.ready = true;
    // Las demás tradiciones pesan poco y así el buscador las encuentra.
    void Promise.allSettled(CULTURES.map((c) => this.sky.load(c.id))).then(() => this.onSky?.());
  }
  /** Todas las tradiciones están cargadas. */
  onSky?: () => void;
  ready = false;

  resize() {
    this.cssW = this.canvas.clientWidth || innerWidth;
    this.cssH = this.canvas.clientHeight || innerHeight;
    const c = this.ctx;
    c.dpr = c.q.dpr * this.scale;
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
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.adapt(dt);
      this.step(dt);
    };
    requestAnimationFrame(loop);
  }
  /** Para pruebas: detiene el bucle y deja avanzar cuadro a cuadro. */
  freeze() {
    this.manual = true;
  }

  /** Resolución dinámica: baja si no se sostienen ~40 fps y se recupera si sobra tiempo. */
  private adapt(dt: number) {
    if (document.hidden || this.frame < 90) return;
    this.slow = dt > 1 / 38 ? this.slow + 1 : Math.max(0, this.slow - 2);
    this.fast = dt < 1 / 57 ? this.fast + 1 : 0;
    if (this.slow > 40 && this.scale > 0.5) (this.scale = Math.max(0.5, this.scale * 0.85)), (this.slow = 0), this.resize();
    else if (this.fast > 420 && this.scale < 1) (this.scale = Math.min(1, this.scale * 1.12)), (this.fast = 0), this.resize();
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
    this.render();
    this.onFrame?.(dt);
  }

  /** Cielo profundo: panorama, cosmos, volúmenes y estrellas. `direct` dibuja los volúmenes sin búfer intermedio. */
  private background(cam: PerspectiveCamera, target: WebGLRenderTarget, direct: boolean) {
    const { renderer: r } = this.ctx;
    const { post } = this;
    this.stars.renderSky(target, cam);
    r.setRenderTarget(target);
    r.render(this.cosmos.scene, cam);
    const compose = (grains: Scene | null, soft = 0) => {
      if (!direct) post.compositeVolumes(r, soft);
      r.setRenderTarget(target);
      if (grains) r.render(grains, cam);
      if (!direct) post.clearVolumes(r);
    };
    const vol = direct ? target : post.vol;
    this.cosmos.renderVolumes(vol, cam, (g, inside) => compose(g.view!.pts.visible ? g.view!.scene : null, inside));
    this.nebulae.render(vol, cam, compose);
    r.setRenderTarget(target);
    r.render(this.stars.scene, cam);
    if (this.swarm.scene.visible) r.render(this.swarm.scene, cam);
  }

  private render() {
    const { renderer: r } = this.ctx;
    const cam = this.rig.cam;
    const { hdr } = this.post;
    this.post.clearVolumes(r);
    r.setRenderTarget(hdr);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, false);
    // Un agujero negro a pantalla completa ya incluye su propio fondo.
    if (this.holes.fade < 0.999) {
      this.background(cam, hdr, false);
      r.setRenderTarget(hdr);
      r.render(this.sky.scene, cam);
      r.render(this.markers.scene, cam);
      if (this.systems.scene.visible) r.render(this.systems.scene, cam);
      if (this.pulsars.scene.visible) r.render(this.pulsars.scene, cam);
      if (this.solar.scene.visible) r.render(this.solar.scene, cam);
      if (this.streaks.scene.visible) r.render(this.streaks.scene, cam);
    }
    this.holes.render(this.post, (c, t) => {
      this.background(c, t, true);
      r.setRenderTarget(t);
      this.systems.renderFor(c);
    });
    this.post.finish(r, (this.frame % 64) * 5.588);
  }

  /** Dirección hacia la estrella que ilumina un objeto. */
  starDir(o: Obj): Vector3 | null {
    if ((o.sys.lengthSq() === 0 && o.kind !== 'sol') || o.kind === 'exoplaneta') return o.loc.clone().negate().normalize();
    return null;
  }
}
