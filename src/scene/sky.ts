import { L, LANG, LOCALE, cap } from '../core/lang';
import { AdditiveBlending, BufferAttribute, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, BufferGeometry, Mesh, Scene, ShaderMaterial, Vector2, Vector3, type Texture } from 'three';
import { dataUrl } from '../core/data';
import { CEL_NORTH } from '../core/frames';
import type { Info, Obj } from '../core/types';
import { PC, clamp, dist, logSmooth, num, smooth } from '../core/units';
import { CULTURES, LORE, NEAR, STORY, type Culture } from '../data/skylore';
import type { Ctx } from './context';
import { BLACK } from './planet';
import type { StarField } from './starfield';
import type { StarSystems } from './systems';

/** Archivo, ancho, alto y tres anclas: x, y, estrella. */
type Fig = [string, number, number, ...number[]];
/** `n` español, `e` inglés (el significado, en las 88 oficiales), `l` nombre original, `p` pronunciación. */
interface Raw { id?: string; i?: string; n: string; e: string; l?: string; p?: string; s: number[]; f?: Fig }

export interface Con {
  id: string;
  /** Clave dentro de su tradición. */
  key: string;
  name: string;
  /** Cómo se llama en el otro idioma, para el buscador. */
  other: string;
  /** Nombre original: latín, chino, boorong… En inglés las oficiales ya van en latín, y aquí queda su significado. */
  native: string;
  said: string;
  culture: Culture;
  /** Pares de estrellas (índices del catálogo). */
  s: number[];
  /** Estrellas distintas, de la más brillante a la más débil. */
  stars: number[];
  dir: Vector3;
  /** Radio angular. */
  size: number;
  /** Distancia (pc) dentro de la que están casi todas sus estrellas. */
  far: number;
  fig?: Fig;
  obj: Obj;
}

const COLOR = '#9db8ec';
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2001, i, 15).toLocaleString(LOCALE, { month: 'long' }));
const v = new Vector3();
const a = new Vector3();
const b = new Vector3();
const n = new Vector3();

/** Ascensión recta (horas) y declinación (grados) de una dirección del mundo. */
export function equatorial(d: Vector3): { ra: number; dec: number } {
  const E = (23.4392911 * Math.PI) / 180;
  const ye = -d.z;
  const ze = d.y;
  const y = Math.cos(E) * ye - Math.sin(E) * ze;
  const z = Math.sin(E) * ye + Math.cos(E) * ze;
  return { ra: ((Math.atan2(y, d.x) * 12) / Math.PI + 24) % 24, dec: (Math.asin(clamp(z, -1, 1)) * 180) / Math.PI };
}
/** Mes en que pasa por lo más alto hacia las diez de la noche. */
export function bestMonth(ra: number): string {
  // El Sol está a 0 h el 20 de marzo y avanza 24 h en un año; a las 22 h culmina lo que está 10 h por delante.
  const day = (79 + (((ra - 10 + 24) % 24) / 24) * 365.25) % 365.25;
  return MONTHS[Math.floor(day / 30.44) % 12];
}
/** Desde qué latitudes se ve entera, con diez grados de margen sobre el horizonte. */
export function whereSeen(dec: number, size: number): string {
  const s = Math.min(size, 18);
  const lat = (x: number) => {
    const n = Math.round(Math.abs(x) / 5) * 5;
    if (Math.abs(x) < 2.5) return L('l ecuador', ' the equator');
    return x > 0 ? L(` los ${n}° norte`, ` ${n}° north`) : L(` los ${n}° sur`, ` ${n}° south`);
  };
  const lo = dec + s - 80;
  const hi = dec - s + 80;
  if (lo <= -45 && hi >= 55) return L('Desde casi todo el mundo', 'From almost anywhere on Earth');
  return dec > 0 ? L(`Al norte de${lat(lo)}`, `North of${lat(lo)}`) : L(`Al sur de${lat(hi)}`, `South of${lat(hi)}`);
}

const LINE_VERT = /* glsl */ `
attribute vec3 aA,aB; attribute float aK; uniform vec3 uCam; uniform vec2 uRes; uniform float uW,uGap,uSel,uHov,uPick,uRest,uSelI; varying vec2 vP; varying float vT,vA,vRing,vW;
void main(){
  float sel=1.-step(.5,abs(aK-uSel)), hov=1.-step(.5,abs(aK-uHov));
  vA=mix(mix(1.,uRest,uPick),mix(1.,uSelI,uPick),sel)+hov*1.6*(1.-sel*uPick); vW=uW*(1.+.5*sel*uPick+.3*hov);
  vec4 a=viewMatrix*vec4(aA-uCam,1.), b=viewMatrix*vec4(aB-uCam,1.); float near=-1e-3*max(length(a.xyz),length(b.xyz));
  vRing=step(distance(aA,aB),1e-7); vP=position.xy; vT=position.x;
  if((a.z>near&&b.z>near)||vA<.002){ gl_Position=vec4(0.,0.,2.,1.); return; }
  if(a.z>near) a=mix(b,a,(near-b.z)/(a.z-b.z)); else if(b.z>near) b=mix(a,b,(near-a.z)/(b.z-a.z));
  vec4 p=projectionMatrix*a, q=projectionMatrix*b; vec2 s=p.xy/p.w*uRes*.5, e=q.xy/q.w*uRes*.5;
  if(vRing>.5){ gl_Position=vec4((s+(position.xy*vec2(2.,1.)-vec2(1.,0.))*uGap*1.7)/(uRes*.5),0.,1.); vP=position.xy*vec2(2.,1.)-vec2(1.,0.); return; }
  vec2 d=e-s; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
  // Los trazos no tocan las estrellas: dejan un hueco a cada lado.
  float g=min(uGap,l*.28); s+=d*g; e-=d*g;
  vec2 c=mix(s,e,position.x)+vec2(-d.y,d.x)*position.y*(vW+1.);
  gl_Position=vec4(c/(uRes*.5),0.,1.);
}`;
const LINE_FRAG = /* glsl */ `
uniform vec3 uC; uniform float uA,uRay; varying vec2 vP; varying float vT,vA,vRing,vW;
void main(){
  float k;
  if(vRing>.5){ float r=length(vP); k=smoothstep(.62,.74,r)*(1.-smoothstep(.86,1.,r)); }
  else { k=1.-smoothstep(vW-1.,vW+1.,abs(vP.y)*(vW+1.)); if(uRay>.5) k*=mix(.75,.22,vT); }
  gl_FragColor=vec4(uC*uA*vA*k,0.);
}`;
const FIG_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const FIG_FRAG = /* glsl */ `uniform sampler2D tFig; uniform vec3 uC; uniform float uA; varying vec2 vUv;
void main(){ vec2 e=smoothstep(vec2(0.),vec2(.04),vUv)*smoothstep(vec2(0.),vec2(.04),1.-vUv); float g=texture2D(tFig,vUv).r; gl_FragColor=vec4(uC*g*(.35+.65*g)*uA*e.x*e.y,0.); }`;

/** Constelaciones de varias tradiciones: trazos, figuras y fichas. */
export class Sky {
  readonly scene = new Scene();
  readonly sets = new Map<string, Con[]>();
  culture: Culture = CULTURES[0];
  /** Constelación elegida y señalada. */
  sel: Con | null = null;
  hover: Con | null = null;
  /** Dibujar las figuras sobre los trazos. */
  figures = true;
  /** El modo de cielo está abierto. */
  open = false;
  private pending = new Map<string, Promise<Con[]>>();
  private lines: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private rays: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private figs: { con: Con; mesh: Mesh; u: { tFig: { value: Texture }; uA: { value: number } }; asked: boolean }[] = [];
  private figU = { uC: { value: new Color('#7f9fe6') } };
  private cam = new Vector3();
  private raysOf: Con | null = null;
  private pick = 0;
  private on = 0;
  /** Cuánto se está en el mirador (0…1). */
  gaze = 0;
  /** Cuánto se ven los hilos de la vista lateral (0…1). */
  show = 0;

  constructor(private ctx: Ctx, private stars: StarField, private systems: StarSystems) {
    const strip = (uRay: number, color: string) => {
      const m = new ShaderMaterial({
        vertexShader: LINE_VERT, fragmentShader: LINE_FRAG,
        uniforms: { uCam: { value: new Vector3() }, uRes: { value: new Vector2(1, 1) }, uW: { value: 1 }, uGap: { value: 8 }, uSel: { value: -9 }, uHov: { value: -9 }, uPick: { value: 0 }, uRest: { value: 0.34 }, uSelI: { value: 3 }, uC: { value: new Color(color) }, uA: { value: 0 }, uRay: { value: uRay } },
        transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true, side: DoubleSide,
      });
      const mesh = new Mesh(new InstancedBufferGeometry(), m);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    };
    this.lines = strip(0, '#7f9fd8');
    this.rays = strip(1, '#d9c79a');
  }

  /** Carga y prepara una tradición. Las 88 oficiales se cargan con el resto de los catálogos. */
  load(id: string): Promise<Con[]> {
    const c = CULTURES.find((x) => x.id === id) ?? CULTURES[0];
    let p = this.pending.get(c.id);
    if (!p) {
      p = (async () => {
        const [raw] = await Promise.all([fetch(dataUrl(c.id === 'moderna' ? 'constellations.json' : `cielos/${c.id}.json`)).then((r) => r.json() as Promise<Raw[]>), this.systems.ready]);
        const set = raw.map((r) => this.make(r, c));
        this.sets.set(c.id, set);
        return set;
      })();
      this.pending.set(c.id, p);
      p.catch(() => this.pending.delete(c.id));
    }
    return p;
  }
  get cons(): Con[] {
    return this.sets.get(this.culture.id) ?? [];
  }
  byId(id: string): Con | undefined {
    for (const s of this.sets.values()) for (const c of s) if (c.id === id) return c;
    return undefined;
  }
  /** Tradición a la que pertenece un identificador como «con-chinese-026». */
  static cultureOf(id: string): string {
    return CULTURES.find((c) => id.startsWith(`con-${c.id}-`))?.id ?? 'moderna';
  }
  async use(id: string) {
    await this.load(id);
    this.culture = CULTURES.find((c) => c.id === id) ?? CULTURES[0];
    if (this.sel && this.sel.culture !== this.culture) this.sel = null;
    this.hover = null;
    this.build();
  }

  star(i: number, out: Vector3) {
    return out.fromArray(this.stars.pos, i * 3);
  }
  /** Magnitud aparente desde el Sol. */
  mag(i: number) {
    return this.stars.mag[i] + 5 * Math.log10(this.star(i, v).length()) - 5;
  }

  private make(r: Raw, culture: Culture): Con {
    const key = r.id ?? r.i!;
    const stars = [...new Set(r.s)].sort((x, y) => this.mag(x) - this.mag(y));
    const dir = new Vector3();
    for (const i of stars) dir.add(this.star(i, v).normalize());
    dir.normalize();
    let size = 0;
    for (const i of stars) size = Math.max(size, this.star(i, v).normalize().angleTo(dir));
    const ds = stars.map((i) => this.star(i, v).length()).sort((x, y) => x - y);
    const far = Math.min(ds[Math.floor((ds.length - 1) * 0.88)], ds[Math.floor((ds.length - 1) * 0.5)] * 3.2);
    const modern = culture.id === 'moderna';
    const en = modern ? r.l! : r.e;
    const [name, other] = LANG === 'es' ? [r.n, en] : [en, r.n];
    const c = { id: `con-${modern ? '' : `${culture.id}-`}${key.toLowerCase()}`, key, name, other, native: modern && LANG === 'en' ? r.e : r.l === name ? '' : r.l ?? '', said: r.p === name ? '' : r.p ?? '', culture, s: r.s, stars, dir, size, far, fig: r.f } as Con;
    c.obj = {
      id: c.id, name: c.name, kind: 'constelación', sys: dir.clone().multiplyScalar(far * 0.5 * PC), loc: new Vector3(), radius: far * 0.6 * PC, view: 2.5, near: 0.02, up: CEL_NORTH, color: COLOR, alias: `${c.other} ${c.native} ${c.said} constelación constellation`,
      arrive: { dir: this.side(dir) }, info: () => this.info(c),
    };
    return c;
  }
  /** Punto de vista lateral: perpendicular a la mirada desde la Tierra y un poco por delante. */
  private side(dir: Vector3) {
    const right = new Vector3().crossVectors(CEL_NORTH, dir);
    if (right.lengthSq() < 0.02) right.set(1, 0, 0).projectOnPlane(dir);
    return right.normalize().addScaledVector(dir, -0.24).addScaledVector(CEL_NORTH, 0.2).normalize();
  }

  /** Constelaciones actuales a las que pertenecen las estrellas, de más a menos. */
  private codes(c: Con): string[] {
    const k = new Map<string, number>();
    for (const i of c.stars) {
      const code = this.systems.meta[i].split('|')[6];
      if (code) k.set(code, (k.get(code) ?? 0) + 1);
    }
    return [...k].sort((x, y) => y[1] - x[1]).map(([x]) => x);
  }
  private info(c: Con): Info {
    const modern = c.culture.id === 'moderna';
    const { systems } = this;
    const name = (i: number) => systems.nameOf(i);
    const d = (i: number) => this.star(i, v).length() * PC;
    const sure = c.stars.filter((i) => !systems.meta[i].split('|')[9]);
    const far = [...(sure.length ? sure : c.stars)].sort((x, y) => d(x) - d(y));
    const { ra, dec } = equatorial(c.dir);
    const codes = this.codes(c);
    const names = codes.slice(0, 4).map((k) => systems.constellationName(k));
    if (codes.length > 4) names.push(L('otras', 'others'));
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} ${L('y', 'and')} ${names[names.length - 1]}` : names[0] ?? '';
    const away = (i: number) => L(`${name(i)}, a ${dist(d(i))}`, `${name(i)}, ${dist(d(i))} away`);
    const story = modern ? STORY[c.key] : LORE[`${c.culture.id}/${c.key}`];
    const one = c.stars.length === 1;
    const body = story ? [story] : [];
    if (!modern && list) body.push(one ? L(`Es una sola estrella, ${name(c.stars[0])}, que hoy pertenece a ${list}.`, `It is a single star, ${name(c.stars[0])}, which today belongs to ${list}.`) : L(`Une ${c.stars.length} estrellas que hoy pertenecen a ${list}.`, `It joins ${c.stars.length} stars that today belong to ${list}.`));
    const first = c.stars[0];
    const facts: Info['facts'] = [[one ? L('Estrella', 'Star') : L('Estrella más brillante', 'Brightest star'), L(`${name(first)}, magnitud ${num(this.mag(first), 3)}`, `${name(first)}, magnitude ${num(this.mag(first), 3)}`)]];
    if (one) facts.push([L('Distancia', 'Distance'), dist(d(first))]);
    else facts.push([L('La más cercana', 'The closest'), away(far[0])], [L('La más lejana', 'The farthest'), away(far[far.length - 1])]);
    const m = bestMonth(ra);
    facts.push([L('Mejor momento', 'Best time'), L(`${cap(m)}, hacia las diez de la noche`, `${m}, around ten at night`)], [L('Se ve', 'Visible'), whereSeen(dec, (c.size * 180) / Math.PI)]);
    const related = modern ? NEAR[c.key] ?? [] : codes.slice(0, 3).map((k) => `con-${k.toLowerCase()}`);
    return {
      tagline: modern ? L(`En latín, ${c.native}`, c.native) : `${c.native || c.said ? `${[c.native, c.said].filter(Boolean).join(', ')}. ` : ''}${cap(c.culture.what)}`,
      body, facts, related, note: one ? c.culture.credit : L(`Sus estrellas solo parecen juntas vistas desde aquí. ${c.culture.credit}`, `Its stars only look close together from here. ${c.culture.credit}`),
    };
  }

  // ————— Geometría —————
  private strip(mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>, A: number[], B: number[], K: number[]) {
    mesh.geometry.dispose();
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(A), 3));
    g.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(B), 3));
    g.setAttribute('aK', new InstancedBufferAttribute(new Float32Array(K), 1));
    g.instanceCount = K.length;
    mesh.geometry = g;
  }
  private build() {
    const A: number[] = [];
    const B: number[] = [];
    const K: number[] = [];
    this.cons.forEach((c, k) => {
      for (let i = 0; i < c.s.length; i += 2) A.push(...this.star(c.s[i], v).toArray()), B.push(...this.star(c.s[i + 1], v).toArray()), K.push(k);
    });
    this.strip(this.lines, A, B, K);
    for (const f of this.figs) f.mesh.removeFromParent(), f.mesh.geometry.dispose(), (f.mesh.material as ShaderMaterial).dispose();
    this.figs = [];
    for (const con of this.cons) {
      if (!con.fig) continue;
      const u = { tFig: { value: BLACK as Texture }, uA: { value: 0 }, uC: this.figU.uC };
      const mesh = new Mesh(this.figure(con.fig), new ShaderMaterial({ vertexShader: FIG_VERT, fragmentShader: FIG_FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true, side: DoubleSide }));
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);
      this.figs.push({ con, mesh, u, asked: false });
    }
  }
  /** Malla que pega el dibujo a la esfera celeste: tres estrellas fijan la transformación afín. */
  private figure(f: Fig): BufferGeometry {
    const [, W, H, x1, y1, s1, x2, y2, s2, x3, y3, s3] = f as [string, ...number[]];
    const p1 = this.star(s1, new Vector3()).normalize();
    const p2 = this.star(s2, new Vector3()).normalize().sub(p1);
    const p3 = this.star(s3, new Vector3()).normalize().sub(p1);
    const det = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
    const N = 14;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const dx = (i / N) * W - x1;
        const dy = (j / N) * H - y1;
        const k = (dx * (y3 - y1) - (x3 - x1) * dy) / det;
        const l = ((x2 - x1) * dy - dx * (y2 - y1)) / det;
        pos.push(...v.copy(p1).addScaledVector(p2, k).addScaledVector(p3, l).normalize().toArray());
        uv.push(i / N, 1 - j / N);
        if (i < N && j < N) {
          const q = j * (N + 1) + i;
          idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx);
    return g;
  }

  /** Vista lateral: la cámara se ha alejado del Sol con una constelación elegida. */
  get aside() {
    return !!this.sel && this.ctx.rig.focus === this.sel.obj;
  }

  update() {
    const { rig, opt, w, h, dpr, dt } = this.ctx;
    if (!this.lines.geometry.attributes.aA && this.cons.length) this.build();
    rig.abs(this.cam);
    const D = this.cam.length();
    const u = this.lines.material.uniforms;
    const aside = this.aside;
    const ease = (from: number, to: number, k: number) => from + (to - from) * (1 - Math.exp(-dt * k));
    const near = 1 - logSmooth(120 * PC, 900 * PC, D);
    const ki = this.sel ? this.cons.indexOf(this.sel) : -1;
    this.pick = ease(this.pick, ki >= 0 ? 1 : 0, 5);
    this.on = ease(this.on, opt.constellations || this.open || aside ? 1 : 0, 3);
    this.gaze = ease(this.gaze, this.open ? 1 : 0, 2);
    u.uCam.value.copy(this.cam).multiplyScalar(1 / PC);
    u.uRes.value.set(w, h);
    u.uW.value = 0.62 * dpr;
    u.uGap.value = 8 * dpr;
    if (ki >= 0) u.uSel.value = ki;
    u.uHov.value = this.hover ? this.cons.indexOf(this.hover) : -9;
    u.uPick.value = this.pick;
    u.uRest.value = ease(u.uRest.value, aside ? 0 : 0.34, 3);
    u.uSelI.value = ease(u.uSelI.value, aside ? 1.5 : 3, 3);
    u.uA.value = this.on * (this.open || aside ? 0.3 : 0.19) * (aside ? 1 : near);
    this.lines.visible = u.uA.value > 0.002 && !!this.cons.length;

    // Hilos desde el Sol: enseñan a qué distancia está cada estrella.
    this.show = aside ? smooth(Math.log(2 * PC), Math.log(25 * PC), Math.log(Math.max(D, 1))) : 0;
    if (this.show > 0.01 && this.raysOf !== this.sel) {
      this.raysOf = this.sel;
      const s = this.sel!.stars;
      const at = s.map((i) => this.star(i, v).toArray());
      // Un hilo y un aro por estrella: el aro es un trazo de longitud cero.
      this.strip(this.rays, [...s.flatMap(() => [0, 0, 0]), ...at.flat()], [...at.flat(), ...at.flat()], [...s, ...s].map(() => 0));
    }
    const r = this.rays.material.uniforms;
    r.uCam.value.copy(u.uCam.value);
    r.uRes.value.copy(u.uRes.value);
    r.uW.value = 0.5 * dpr;
    r.uGap.value = 6 * dpr;
    r.uA.value = 0.62 * this.show;
    this.rays.visible = this.show > 0.01;

    // Las figuras se encienden hacia donde se mira.
    const sky = this.open && this.figures ? 1 - logSmooth(0.4 * PC, 5 * PC, D) : 0;
    a.set(0, 0, -1).applyQuaternion(rig.cam.quaternion);
    const half = (rig.cam.fov * Math.PI) / 360;
    for (const f of this.figs) {
      const ang = f.con.dir.angleTo(a);
      const on = f.con === this.sel ? 0.5 : f.con === this.hover ? 0.42 : (this.sel ? 0.06 : 0.17) * Math.exp(-((ang / (half * 0.95 + f.con.size * 0.4)) ** 2));
      const goal = ang < half * 2.6 + f.con.size * 1.6 ? sky * on : 0;
      f.u.uA.value += (goal - f.u.uA.value) * (1 - Math.exp(-dt * 6));
      if (sky < 0.001) f.u.uA.value = 0;
      if (goal > 0.02) {
        const name = `cielo/${f.con.fig![0]}`;
        const t = this.ctx.tex.peek(name);
        if (t) f.u.tFig.value = t;
        else if (!f.asked) (f.asked = true), void this.ctx.tex.load(name, 'gray');
      }
      f.mesh.visible = f.u.uA.value > 0.004 && f.u.tFig.value !== BLACK;
    }
  }

  /** Constelación bajo una dirección de la vista. tol: radianes. */
  at(dir: Vector3, tol: number): Con | null {
    let best: Con | null = null;
    let score = 1;
    for (const c of this.cons) {
      const off = c.dir.angleTo(dir);
      if (off > c.size + tol * 2) continue;
      let m = Infinity;
      for (let i = 0; i < c.s.length; i += 2) {
        this.star(c.s[i], a).normalize();
        this.star(c.s[i + 1], b).normalize();
        n.subVectors(b, a);
        const l = n.lengthSq();
        const t = l > 0 ? clamp(v.subVectors(dir, a).dot(n) / l) : 0;
        m = Math.min(m, v.copy(a).addScaledVector(n, t).normalize().angleTo(dir));
      }
      const s = Math.min(m / tol, 0.35 + (off / Math.max(c.size, 0.02)) * 0.9);
      if (s < score) (score = s), (best = c);
    }
    return best;
  }
}
