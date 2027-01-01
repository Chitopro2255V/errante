import { L, cap } from '../core/lang';
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, DoubleSide, FrontSide, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix3, Mesh, PerspectiveCamera, Points, RGBAFormat, Scene, ShaderMaterial, SphereGeometry, Vector3, Vector4, WebGLRenderTarget, type Texture } from 'three';
import { sphereRect } from '../core/clip';
import { catalog } from '../core/data';
import { CEL_NORTH, GAL_CENTER, GAL_NORTH, GAL_ROT, basisFor, radec } from '../core/frames';
import { FullPass } from '../core/post';
import type { Fact, Info, Obj } from '../core/types';
import { KPC, MPC, PC, clamp, dist, hash, lightTime, logSmooth, num, rng, smooth } from '../core/units';
import { GALAXIES, MILKY_WAY, STRUCTURES, TYPE_BODY, hubbleName, type GalaxyData } from '../data/galaxies';
import type { Ctx } from './context';
import { GalaxyView, galaxyMap, look, lookFromType, mapPass, volPass, type GalaxyLook } from './galaxy';
import { noise } from './noise3d';
import { BLACK } from './planet';

const v1 = new Vector3();
const v2 = new Vector3();
const v3 = new Vector3();
const O = new Vector3();
/** Lado de cada dibujo del atlas. */
const CELL = 256;
const box = new Vector4();

/** El catálogo trae el nombre español de estas galaxias; las demás ya vienen en inglés. */
const GALAXY_NAMES = new Map([
  ['Galaxia Medusa', L('Galaxia Medusa', 'Medusa Galaxy')],
  ['Galaxia Remolino', L('Galaxia Remolino', 'Whirlpool Galaxy')],
  ['Galaxia de Andrómeda', L('Galaxia de Andrómeda', 'Andromeda Galaxy')],
  ['Galaxia de Barnard', L('Galaxia de Barnard', 'Barnard\'s Galaxy')],
  ['Galaxia de Bode', L('Galaxia de Bode', 'Bode\'s Galaxy')],
  ['Galaxia de la Aguja', L('Galaxia de la Aguja', 'Needle Galaxy')],
  ['Galaxia de la Ballena', L('Galaxia de la Ballena', 'Whale Galaxy')],
  ['Galaxia de los Fuegos Artificiales', L('Galaxia de los Fuegos Artificiales', 'Fireworks Galaxy')],
  ['Galaxia del Capullo', L('Galaxia del Capullo', 'Cocoon Galaxy')],
  ['Galaxia del Cigarro', L('Galaxia del Cigarro', 'Cigar Galaxy')],
  ['Galaxia del Girasol', L('Galaxia del Girasol', 'Sunflower Galaxy')],
  ['Galaxia del Huso', L('Galaxia del Huso', 'Spindle Galaxy')],
  ['Galaxia del Ojo Negro', L('Galaxia del Ojo Negro', 'Black Eye Galaxy')],
  ['Galaxia del Paraguas', L('Galaxia del Paraguas', 'Umbrella Galaxy')],
  ['Galaxia del Sombrero', L('Galaxia del Sombrero', 'Sombrero Galaxy')],
  ['Galaxia del Triángulo', L('Galaxia del Triángulo', 'Triangulum Galaxy')],
  ['Galaxias Antennae', L('Galaxias Antennae', 'Antennae Galaxies')],
  ['Galaxias Mariposa', L('Galaxias Mariposa', 'Butterfly Galaxies')],
  ['Los Ojos', L('Los Ojos', 'The Eyes')],
  ['Molinete Austral', L('Molinete Austral', 'Southern Pinwheel')],
  ['Molinete de Coma', L('Molinete de Coma', 'Coma Pinwheel')],
  ['Pequeña Nube de Magallanes', L('Pequeña Nube de Magallanes', 'Small Magellanic Cloud')],
]);

export const HORIZON = 14260; // Mpc: radio comóvil del universo observable
export const TILE = 500 / 0.674; // Mpc: lado de la caja simulada

export interface Gal {
  obj: Obj;
  basis: Matrix3;
  R: number;
  look: GalaxyLook;
  idx: number;
  view?: GalaxyView;
  px: number;
  featured: boolean;
}

export class Cosmos {
  readonly scene = new Scene();
  readonly gals = new Map<string, Gal>();
  readonly structures: Obj[] = [];
  readonly mw: Gal;
  readonly horizon: Obj;
  /** Galaxia en la que está la cámara, si está dentro de alguna. */
  host: Gal | null = null;
  /** Densidad estelar en la posición de la cámara (0…1). */
  localDensity = 0;
  n = 0;
  pos = new Float32Array(0);
  diam = new Float32Array(0);
  private nrm = new Int8Array(0);
  private maj = new Int8Array(0);
  type = new Uint8Array(0);
  mag = new Uint8Array(0);
  meta: string[][] = [];
  private keyIdx = new Map<string, number>();
  constellations = new Map<string, string>();
  private quads?: Mesh;
  private fade?: InstancedBufferAttribute;
  private qu = { uCam: { value: new Vector3() }, uPx: { value: 1 }, uMin: { value: 1 }, uI: { value: 1 }, uAtlas: { value: BLACK as Texture }, uE: { value: 0 } };
  private webAsked = false;
  private webs: { pts: Points; u: Record<string, { value: number | Vector3 }> }[] = [];
  private cmb: { m: Mesh; u: { uA: { value: number }; uRim: { value: number }; tMap: { value: Texture } } }[] = [];
  private active: Gal[] = [];

  constructor(private ctx: Ctx) {
    const X = GAL_CENTER.clone().negate();
    this.mw = this.add({ ...MILKY_WAY }, GAL_CENTER.clone().multiplyScalar(8.178 * KPC), 17 * KPC, basisM(X, GAL_NORTH, GAL_ROT), look(MILKY_WAY.look!), -1, 'SBbc');
    this.mw.obj.view = 3.1;
    this.mw.obj.near = 0.02;
    this.mw.obj.arrive = { dir: X.clone().multiplyScalar(0.62).addScaledVector(GAL_NORTH, 0.62).addScaledVector(GAL_ROT, 0.25).normalize() };
    this.mw.obj.label = { prio: 100, min: 4 * KPC };
    for (const s of STRUCTURES) {
      const p = radec(s.at[0], s.at[1]).multiplyScalar(s.at[2] * MPC);
      this.structures.push({
        id: s.id, name: s.name, kind: 'estructura', sys: p, loc: O, radius: s.r * MPC, view: s.view ?? 3.2, near: 0.05, up: new Vector3(0, 1, 0), color: '#b9c8ff', alias: s.alias, arrive: { elev: 18 },
        label: { prio: s.prio, min: s.min * MPC, max: s.max * MPC },
        info: () => ({ tagline: s.tagline, body: s.body, facts: s.facts, related: s.related, note: s.note }),
      });
    }
    this.horizon = {
      id: 'universo-observable', name: L('Universo observable', 'Observable universe'), kind: 'cosmos', sys: O, loc: O, radius: HORIZON * MPC, view: 3.15, near: 0.0002, up: new Vector3(0, 1, 0), color: '#ffb27a', alias: 'cosmos big bang fondo cósmico microondas CMB horizonte cosmic microwave background horizon', arrive: { elev: 12 },
      label: { prio: 85, min: 3000 * MPC },
      info: () => ({
        tagline: L('Todo lo que la luz ha tenido tiempo de mostrarnos', 'Everything light has had time to show us'),
        body: [
          L('La esfera es el fondo cósmico de microondas: la luz más antigua que existe, emitida 380,000 años después del Big Bang, cuando el universo se volvió transparente. Más allá hay más universo, quizá infinito, pero su luz aún no llega.', 'The sphere is the cosmic microwave background: the oldest light there is, emitted 380,000 years after the Big Bang, when the universe became transparent. Beyond it there is more universe, perhaps infinite, but its light has not reached us yet.'),
          L('Estamos en el centro solo porque cada observador lo está del suyo. La esfera mide 46,500 millones de años luz de radio, más que la edad del universo en años luz, porque el espacio se ha estirado mientras la luz viajaba.', 'We are at the center only because every observer is at the center of their own. The sphere has a radius of 46.5 billion light-years, more than the age of the universe in light-years, because space has stretched while the light was traveling.'),
        ],
        facts: [[L('Radio', 'Radius'), L('46,500 millones de años luz', '46.5 billion light-years')], [L('Edad', 'Age'), L('13,800 millones de años', '13.8 billion years')], [L('Galaxias', 'Galaxies'), L('entre 200,000 millones y 2 billones', 'between 200 billion and 2 trillion')], [L('Temperatura del fondo', 'Background temperature'), '2.725 K'], [L('Composición', 'Composition'), L('5 % materia normal, 27 % materia oscura, 68 % energía oscura', '5% ordinary matter, 27% dark matter, 68% dark energy')]],
        related: ['laniakea', 'via-lactea', 'tierra'],
        note: L('La red de filamentos es una simulación estadística con el espectro de materia medido por Planck, no un mapa de galaxias reales. Las manchas del fondo tienen el espectro estadístico correcto, no el patrón exacto.', 'The web of filaments is a statistical simulation using the matter spectrum measured by Planck, not a map of real galaxies. The patches in the background have the right statistical spectrum, not the exact pattern.'),
      }),
    };
    this.buildCmb();
    volPass.mat.defines.STEPS = ctx.q.steps;
  }

  private add(d: GalaxyData, sys: Vector3, R: number, basis: Matrix3, k: GalaxyLook, idx: number, hub: string, extra: Fact[] = []): Gal {
    const up = new Vector3().setFromMatrix3Column(basis, 1);
    const obj: Obj = {
      id: d.id, name: d.name, kind: 'galaxia', sys, loc: O, radius: R, view: d.view ?? (k.kind === 1 ? 3 : 2.9), near: 0.03, up, color: k.kind === 1 ? '#ffd9a8' : '#a9c4ff', alias: d.alias, arrive: { elev: d.elev ?? 38 },
      label: { prio: d.prio ?? 30, min: R * 1.2, max: d.prio ? Math.max(30 * MPC, R * 700) * (d.prio > 70 ? 3 : 1) : undefined },
      info: (): Info => {
        const D = sys.length();
        const facts: Fact[] = [];
        if (d !== MILKY_WAY && d.id !== 'via-lactea') {
          facts.push([L('Tipo', 'Type'), hubbleName(hub)], [L('Distancia a la Tierra', 'Distance from Earth'), dist(D)], [L('La luz que vemos salió hace', 'The light we see left'), lightTime(D)], [L('Diámetro', 'Diameter'), dist(2 * R, 2)]);
        }
        return { tagline: d.tagline, body: d.body, facts: [...facts, ...(d.facts ?? []), ...extra], related: d.related ?? ['via-lactea'], note: d.id === 'via-lactea' ? L('Modelo volumétrico. Los brazos cercanos usan datos medidos; el detalle fino es procedimental.', 'Volumetric model. The nearby arms use measured data; the fine detail is procedural.') : L('Posición, tamaño, inclinación y tipo provienen de catálogos. El dibujo de brazos y polvo es un modelo, no una fotografía.', 'Position, size, tilt and type come from catalogs. The drawing of arms and dust is a model, not a photograph.') };
      },
    };
    // Mirador: a media distancia del centro, un poco por encima del disco.
    const X = new Vector3().setFromMatrix3Column(basis, 0);
    const Z = new Vector3().setFromMatrix3Column(basis, 2);
    const a = d.inside ?? 0.7;
    obj.inside = { dist: R * (k.kind === 1 ? 0.22 : 0.58), dir: X.multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a)).addScaledVector(up, 0.06).normalize() };
    const g: Gal = { obj, basis, R, look: k, idx, px: 0, featured: !!d.prio };
    this.gals.set(d.id, g);
    return g;
  }

  async load() {
    const [buf, meta, con] = await Promise.all([catalog('galaxies.bin').then((r) => r.arrayBuffer()), catalog('galaxies_meta.txt').then((r) => r.text()), catalog('constellations.json').then((r) => r.json())]);
    for (const c of con as { id: string; n: string; l: string }[]) this.constellations.set(c.id, L(c.n, c.l));
    this.meta = meta.split('\n').map((l) => l.split('|'));
    const n = (this.n = this.meta.length);
    const pad = (x: number) => (x + 3) & ~3;
    let o = 0;
    this.pos = new Float32Array(buf, o, n * 3); o += n * 12;
    this.diam = new Float32Array(buf, o, n); o += n * 4;
    this.nrm = new Int8Array(buf, o, n * 3); o += pad(n * 3);
    this.maj = new Int8Array(buf, o, n * 3); o += pad(n * 3);
    this.type = new Uint8Array(buf, o, n); o += pad(n);
    this.mag = new Uint8Array(buf, o, n);
    this.meta.forEach((m, i) => this.keyIdx.set(m[0], i));
    for (const g of GALAXIES) {
      if (g.key) {
        const i = this.keyIdx.get(g.key);
        if (i === undefined) continue;
        const k = g.look ? { ...lookFromType(this.type[i], hash(g.key)), ...g.look } : lookFromType(this.type[i], hash(g.key));
        this.add(g, this.position(i), (this.diam[i] / 2) * KPC, g.pole ? this.tilt(i, ...g.pole) : this.frame(i), look(k), i, this.meta[i][3], this.extra(i));
      } else if (g.at) {
        const dir = radec(g.at[0], g.at[1]);
        const N = dir.clone().multiplyScalar(-0.82).add(new Vector3(0.3, 0.5, 0.1)).normalize();
        const [a] = basisFor(N);
        this.add(g, dir.multiplyScalar(g.at[2] * MPC), g.at[3] * KPC, basisM(a, N, a.clone().cross(N)), look(g.look!), -1, g.hubble!);
      }
    }
    this.buildQuads();
  }
  private position(i: number) {
    return new Vector3(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]).multiplyScalar(MPC);
  }
  /** Orientación medida de una galaxia concreta; corrige también la del catálogo, que usan las vistas lejanas. */
  private tilt(i: number, pa: number, inc: number) {
    const los = this.position(i).normalize();
    const north = CEL_NORTH.clone().projectOnPlane(los).normalize();
    const east = north.clone().cross(los).negate();
    const sky = (deg: number) => north.clone().multiplyScalar(Math.cos((deg * Math.PI) / 180)).addScaledVector(east, Math.sin((deg * Math.PI) / 180));
    const N = los.clone().multiplyScalar(-Math.cos((inc * Math.PI) / 180)).addScaledVector(sky(pa), Math.sin((inc * Math.PI) / 180)).normalize();
    const X = sky(pa - 90).projectOnPlane(N).normalize();
    N.toArray().forEach((c, k) => (this.nrm[i * 3 + k] = Math.round(c * 127)));
    X.toArray().forEach((c, k) => (this.maj[i * 3 + k] = Math.round(c * 127)));
    return basisM(X, N, X.clone().cross(N));
  }
  private frame(i: number) {
    const N = new Vector3(this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]).normalize();
    const X = new Vector3(this.maj[i * 3], this.maj[i * 3 + 1], this.maj[i * 3 + 2]).projectOnPlane(N).normalize();
    return basisM(X, N, X.clone().cross(N));
  }
  private extra(i: number): Fact[] {
    const m = this.meta[i];
    const f: Fact[] = [];
    if (m[4]) f.push([L('Constelación', 'Constellation'), this.constellations.get(m[4]) ?? m[4]]);
    f.push([L('Magnitud aparente', 'Apparent magnitude'), num(+m[6], 3)], [L('Magnitud absoluta', 'Absolute magnitude'), num(this.mag[i] / 15 - 25, 3)]);
    if (+m[5]) f.push([L('Corrimiento al rojo', 'Redshift'), `z = ${num(+m[5], 3)}`]);
    f.push([L('Cómo se midió la distancia', 'How the distance was measured'), m[7] === '1' ? L('Indicadores independientes (cefeidas, supernovas…)', 'Independent indicators (Cepheids, supernovae…)') : L('A partir del corrimiento al rojo', 'From redshift')]);
    return f;
  }
  catName(i: number) {
    const m = this.meta[i];
    const cat = m[0].replace(/^([A-Z]+)0*(\d)/, '$1 $2').replace(' NED0', ' ');
    if (m[1]) return m[1];
    return m[2] && !/Filament/.test(m[2]) ? (GALAXY_NAMES.get(m[2]) ?? cap(m[2])) : cat;
  }
  /** Convierte una galaxia del catálogo en un destino visitable. */
  byIndex(i: number): Obj {
    for (const g of this.gals.values()) if (g.idx === i) return g.obj;
    const m = this.meta[i];
    const t = this.type[i];
    const cat = m[0].replace(/^([A-Z]+)0*(\d)/, '$1 $2');
    const id = m[0].toLowerCase().replace(/\s+/g, '-');
    return this.add(
      { id, name: this.catName(i), alias: cat, tagline: `${hubbleName(m[3])}${m[4] ? L(` en ${this.constellations.get(m[4]) ?? m[4]}`, ` in ${this.constellations.get(m[4]) ?? m[4]}`) : ''}`, body: [TYPE_BODY[t]], facts: cat !== this.catName(i) ? [[L('Catálogo', 'Catalog'), cat]] : [] },
      this.position(i), (this.diam[i] / 2) * KPC, this.frame(i), lookFromType(t, hash(m[0])), i, m[3], this.extra(i),
    ).obj;
  }
  byId(id: string): Obj | undefined {
    const g = this.gals.get(id);
    if (g) return g.obj;
    const s = this.structures.find((x) => x.id === id) ?? (id === this.horizon.id ? this.horizon : undefined);
    if (s) return s;
    const i = this.meta.findIndex((m) => m[0].toLowerCase().replace(/\s+/g, '-') === id);
    return i >= 0 ? this.byIndex(i) : undefined;
  }

  // ————— Trabajo de la gráfica repartido entre cuadros —————
  private atlasK = 0;
  private atlas = new WebGLRenderTarget(CELL * 4, CELL * 4, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  /** Revela un mapa de galaxia como dibujo pequeño. */
  private stamp = new FullPass(`uniform sampler2D tM; varying vec2 vUv; void main(){ vec4 m=vec4(0.); for(int i=0;i<4;i++) m+=texture2D(tM,vUv+(vec2(i%2,i/2)-.5)/512.)*.25;
      vec3 c=vec3(1.,.78,.55)*m.r*1.1+vec3(.55,.72,1.)*m.g*1.7+vec3(1.,.30,.42)*m.b*.9; c*=exp(-m.a*vec3(.75,1.,1.35)*.95); gl_FragColor=vec4(c,1.); }`, { tM: { value: null } });
  /** Galaxias a la vista, o a la que se viaja, cuyo modelo aún no está. */
  private want = new Set<Gal>();
  /** Cambia cuando aparece un modelo nuevo. */
  models = 0;
  /** A una galaxia bien visible le falta su modelo. */
  missing = false;
  /** ¿Queda algo por dibujar por adelantado? */
  get growing() {
    return this.atlasK < 16 || this.want.size > 0;
  }
  get passes() {
    return [mapPass, this.stamp, volPass];
  }
  /** Un paso: el modelo que ya hace falta, el atlas de las galaxias lejanas y los demás modelos, el más cercano antes. Devuelve si había algo que hacer. */
  grow(): boolean {
    const { renderer: r, warm, q } = this.ctx;
    if (!warm.ready(mapPass) || !warm.ready(this.stamp)) return false;
    if (this.atlasK < 16 && !(this.missing && this.want.size)) {
      // Atlas 4 × 4: nueve tipos y siete variantes de espirales.
      const k = this.atlasK++;
      const map = galaxyMap(r, { ...lookFromType(k < 9 ? k : [2, 3, 4, 7, 8, 3, 4][k - 9], 40 + k * 3), spin: 1 }, 512);
      this.stamp.mat.uniforms.tM.value = map.texture;
      this.atlas.viewport.set((k % 4) * CELL, Math.floor(k / 4) * CELL, CELL, CELL);
      this.stamp.render(r, this.atlas);
      map.dispose();
      if (k === 15) this.qu.uAtlas.value = this.atlas.texture;
      return true;
    }
    if (!noise.texture || !warm.ready(volPass)) return false;
    let g: Gal | undefined;
    for (const w of this.want) if (!g || w.px > g.px) g = w;
    if (!g) return false;
    if (!g.view) {
      const big = g.featured || g.obj === this.ctx.rig.focus;
      g.view = new GalaxyView(g.look, q.tier === 'alta' ? (big ? 1536 : 1024) : q.tier === 'media' ? 1024 : 768, Math.round(230000 * q.points));
      warm.watch(g.view.scene, 1);
    }
    g.view.used = this.ctx.tex.frame;
    g.view.grow(r);
    if (g.view.ready) this.want.delete(g), this.models++;
    return true;
  }

  // ————— Impostores: todas las galaxias del catálogo como cuadros orientados —————
  private buildQuads() {
    const extra = [...this.gals.values()].filter((g) => g.idx < 0);
    const n = this.n + extra.length;
    const P = new Float32Array(n * 3);
    const N = new Float32Array(n * 3);
    const A = new Float32Array(n * 3);
    const S = new Float32Array(n * 4);
    P.set(this.pos);
    const r = rng(5);
    const famous = new Set([...this.gals.values()].map((g) => g.idx));
    for (let i = 0; i < this.n; i++) {
      v1.set(this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]).normalize().toArray(N, i * 3);
      v1.set(this.maj[i * 3], this.maj[i * 3 + 1], this.maj[i * 3 + 2]).normalize().toArray(A, i * 3);
      const t = this.type[i];
      const vars = t === 2 ? [2, 9] : t === 3 ? [3, 10, 14] : t === 4 ? [4, 11, 15] : t === 7 ? [7, 12] : t === 8 ? [8, 13] : [t];
      S.set([this.diam[i] / 2000, vars[Math.floor(r() * vars.length)], t, famous.has(i) ? -26 : this.mag[i] / 15 - 25], i * 4);
    }
    extra.forEach((g, k) => {
      const i = this.n + k;
      g.idx = -2 - i;
      v1.copy(g.obj.sys).multiplyScalar(1 / MPC).toArray(P, i * 3);
      g.obj.up.toArray(N, i * 3);
      v1.setFromMatrix3Column(g.basis, 0).toArray(A, i * 3);
      S.set([g.R / MPC, g.look.kind === 3 ? 7 : 5, g.look.kind === 3 ? 7 : 5, -26], i * 4);
    });
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('iP', new InstancedBufferAttribute(P, 3));
    geo.setAttribute('iN', new InstancedBufferAttribute(N, 3));
    geo.setAttribute('iA', new InstancedBufferAttribute(A, 3));
    geo.setAttribute('iS', new InstancedBufferAttribute(S, 4));
    this.fade = new InstancedBufferAttribute(new Float32Array(n).fill(1), 1);
    // El modelo de las Antenas ya incluye a las dos galaxias.
    const twin = this.keyIdx.get('NGC4039');
    if (twin !== undefined) this.fade.array[twin] = 0;
    geo.setAttribute('iF', this.fade);
    geo.instanceCount = n;
    this.quads = new Mesh(geo, new ShaderMaterial({
      vertexShader: /* glsl */ `
      attribute vec3 iP,iN,iA; attribute vec4 iS; attribute float iF; uniform vec3 uCam; uniform float uPx,uMin,uI;
      varying vec2 vQ; varying vec3 vN,vA,vB; varying vec4 vS; varying float vI,vPx;
      void main(){
        vec3 r=iP-uCam; float d=length(r); vec3 f=r/d, e1=normalize(cross(abs(f.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.),f)), e2=cross(f,e1);
        float R=iS.x*1.2, px=R/d*uPx, k=max(1.,uMin*(iS.w<-25.5?1.9:1.)/px); vPx=px*k;
        vec3 B=cross(iA,iN); vN=vec3(dot(iN,e1),dot(iN,e2),dot(iN,f)); vA=vec3(dot(iA,e1),dot(iA,e2),dot(iA,f)); vB=vec3(dot(B,e1),dot(B,e2),dot(B,f));
        vQ=position.xy; vS=iS;
        // Bajo el tamaño mínimo el brillo cae con el área, con suelo para que el catálogo se siga leyendo.
        float lum=clamp(pow(10.,-.16*(iS.w+20.)),.35,2.4);
        vI=iF*uI*lum*clamp(pow(1./(k*k),.27),.0,1.)*smoothstep(0.,R*.6,d);
        if(vI<.002||px>4000.) { gl_Position=vec4(0.,0.,2.,1.); return; }
        gl_Position=projectionMatrix*viewMatrix*vec4(r+(e1*position.x+e2*position.y)*R*k,1.);
      }`,
      fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas; varying vec2 vQ; varying vec3 vN,vA,vB; varying vec4 vS; varying float vI,vPx;
      void main(){
        float rr=dot(vQ,vQ); if(rr>1.) discard; vec3 c;
        float el=vS.z<.5?1.:0.;
        float bulge=exp(-sqrt(rr)*(el>.5?7.5:15.))*(vS.z>4.5&&vS.z<5.5?.25:1.);
        vec3 warm=vec3(1.,.80,.58);
        float nd=vN.z<0.?min(vN.z,-.16):max(vN.z,.16);
        vec3 P=vec3(vQ,-(vQ.x*vN.x+vQ.y*vN.y)/nd);
        vec2 uv=vec2(dot(P,vA),dot(P,vB));
        float r=length(uv);
        vec2 cell=vec2(mod(vS.y,4.),floor(vS.y/4.));
        vec3 disk=r<1.?texture2D(uAtlas,(cell+clamp(uv*.5+.5,.01,.99))/4.).rgb:vec3(0.);
        float th=mix(.55,1.,abs(vN.z))/max(abs(vN.z),.3);
        vec3 full=el>.5?warm*bulge*2.2*(1.-smoothstep(.6,1.,rr)):disk*1.15*th*(1.-smoothstep(.8,1.,r))+warm*bulge*1.2;
        vec3 tint=el>.5?warm:mix(warm,vec3(.72,.82,1.),vS.z>3.5?.75:.42);
        vec3 pt=tint*exp(-rr*4.2)*.9;
        c=mix(pt,full,smoothstep(2.2,7.,vPx));
        gl_FragColor=vec4(c*vI,0.);
      }`,
      uniforms: this.qu, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    }));
    this.quads.frustumCulled = false;
    this.quads.renderOrder = 3;
    this.scene.add(this.quads);
  }

  // ————— Red cósmica simulada —————
  /** Red cósmica: solo se ve desde muy lejos, así que se pide al final o al acercarse a esa escala. */
  async loadWeb() {
    if (this.webAsked) return;
    this.webAsked = true;
    const buf = await (await catalog('web.bin')).arrayBuffer();
    const n = buf.byteLength / 7;
    const p16 = new Uint16Array(buf, 0, n * 3);
    const den = new Uint8Array(buf, n * 6, n);
    const q = this.ctx.q.points;
    const mk = (pos: Float32Array, d: Float32Array, box: number, gain: number, near: boolean) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('aD', new BufferAttribute(d, 1));
      const u = { uCam: { value: new Vector3() }, uC: { value: new Vector3() }, uRef: { value: 1 }, uA: { value: 0 }, uDpr: { value: 1 }, uGain: { value: gain }, uBox: { value: box }, uHole: { value: near ? 1 : 0 } };
      const m = new ShaderMaterial({
        vertexShader: /* glsl */ `
        attribute float aD; uniform vec3 uCam,uC; uniform float uRef,uA,uDpr,uGain,uBox,uHole; varying vec3 vC;
        void main(){
          vec3 p=position; float edge=1.;
          if(uBox>0.){ p=(fract((position-uC)/uBox+.5)-.5)*uBox; float e=length(p)/uBox; edge=1.-smoothstep(.33,.49,e); p+=uC; }
          float home=length(p);
          // Cerca de casa manda el catálogo real; la simulación entra a partir de unos 120 Mpc.
          float hole=mix(1.,smoothstep(95.,210.,home),uHole);
          edge*=1.-smoothstep(${(HORIZON * 0.965).toFixed(1)},${HORIZON.toFixed(1)},home);
          vec3 r=p-uCam; float d=length(r);
          gl_Position=projectionMatrix*viewMatrix*vec4(r,1.);
          float k=aD*aD, s=clamp(uRef/d,.35,3.);
          gl_PointSize=uDpr*clamp((1.15+k*2.1)*s,1.,6.);
          vec3 c=mix(vec3(.16,.22,.62),vec3(.62,.45,.86),smoothstep(.12,.42,aD)); c=mix(c,vec3(1.,.72,.46),smoothstep(.38,.72,aD)); c=mix(c,vec3(1.,.93,.80),smoothstep(.7,.95,aD));
          // Corrimiento al rojo: cuanto más lejos de nosotros, más antigua y rojiza la luz.
          c=mix(c,vec3(.95,.34,.14)*(.35+.9*aD),smoothstep(2500.,13500.,home)*.8);
          float a=uA*edge*hole*uGain*(.10+1.25*k)*clamp(s,.4,1.6);
          if(uBox==0.) a*=.35+4.5*exp(-home/2600.);
          if(a<.0015){ gl_Position=vec4(0.,0.,2.,1.); return; }
          vC=c*a;
        }`,
        fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; gl_FragColor=vec4(vC*exp(-r*2.6),0.); }`,
        uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
      });
      const pts = new Points(g, m);
      pts.frustumCulled = false;
      this.scene.add(pts);
      this.webs.push({ pts, u });
    };
    const near = Math.floor(n * (0.4 + 0.6 * q));
    const P = new Float32Array(near * 3);
    const D = new Float32Array(near);
    for (let i = 0; i < near * 3; i++) P[i] = (p16[i] / 65535) * TILE;
    for (let i = 0; i < near; i++) D[i] = den[i] / 255;
    mk(P, D, TILE, 0.5, true);
    await new Promise((r) => setTimeout(r));
    // Conjunto medio: mosaico de 5³ copias, con más presencia de las zonas densas.
    const r = rng(21);
    const build = (m: number, place: (out: Float32Array, i: number, x: number, y: number, z: number) => boolean) => {
      const A = new Float32Array(m * 3);
      const B = new Float32Array(m);
      let k = 0;
      while (k < m) {
        const i = Math.floor(r() * n);
        const d = den[i] / 255;
        if (r() > 0.25 + d * 1.3) continue;
        if (!place(A, k, (p16[i * 3] / 65535) * TILE, (p16[i * 3 + 1] / 65535) * TILE, (p16[i * 3 + 2] / 65535) * TILE)) continue;
        B[k++] = d;
      }
      return [A, B] as const;
    };
    const [A, B] = build(Math.round(620000 * q), (o, i, x, y, z) => {
      o.set([x + TILE * Math.floor(r() * 5), y + TILE * Math.floor(r() * 5), z + TILE * Math.floor(r() * 5)], i * 3);
      return true;
    });
    mk(A, B, TILE * 5, 0.5, true);
    await new Promise((res) => setTimeout(res));
    const T = Math.ceil(HORIZON / TILE);
    const [E, F] = build(Math.round(640000 * q), (o, i, x, y, z) => {
      const X = x + TILE * Math.floor((r() * 2 - 1) * T);
      const Y = y + TILE * Math.floor((r() * 2 - 1) * T);
      const Z = z + TILE * Math.floor((r() * 2 - 1) * T);
      if (X * X + Y * Y + Z * Z > HORIZON * HORIZON) return false;
      o.set([X, Y, Z], i * 3);
      return true;
    });
    mk(E, F, 0, 0.05, false);
  }

  private buildCmb() {
    const geo = new SphereGeometry(HORIZON * 1.006, 96, 64);
    for (const side of [BackSide, FrontSide]) {
      const u = { uA: { value: 0 }, uRim: { value: side === FrontSide ? 1 : 0 }, tMap: { value: BLACK as Texture }, uCam: this.qu.uCam };
      const m = new Mesh(geo, new ShaderMaterial({
        vertexShader: `uniform vec3 uCam; varying vec2 vUv; varying vec3 vN,vR; void main(){ vUv=uv; vN=normalize(position); vR=position-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(vR,1.); }`,
        fragmentShader: /* glsl */ `uniform sampler2D tMap; uniform float uA,uRim; varying vec2 vUv; varying vec3 vN,vR;
        void main(){ float t=texture2D(tMap,vUv).r; vec3 V=normalize(vR); float mu=abs(dot(V,normalize(vN)));
          vec3 c=mix(vec3(.02,.09,.62),vec3(.10,.24,.60),smoothstep(.22,.44,t)); c=mix(c,vec3(1.,.36,.07),smoothstep(.46,.64,t)); c=mix(c,vec3(1.,.80,.38),smoothstep(.68,.90,t));
          float w=uRim>.5?pow(1.-mu,4.5)*.42+.030:.085+.40*pow(1.-mu,3.);
          gl_FragColor=vec4(c*w*uA,0.); }`,
        uniforms: u, side, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
      }));
      m.frustumCulled = false;
      m.renderOrder = side === BackSide ? 0 : 5;
      m.visible = false;
      this.scene.add(m);
      this.cmb.push({ m, u });
    }
  }

  // ————— Cuadro a cuadro —————
  update() {
    const { rig, px, dpr, opt } = this.ctx;
    rig.abs(v1);
    const w = rig.dist;
    const cam = this.qu.uCam.value.copy(v1).multiplyScalar(1 / MPC);
    this.qu.uPx.value = px;
    this.qu.uMin.value = 1.9 * dpr;
    const out = logSmooth(0.012 * MPC, 0.12 * MPC, v2.copy(this.mw.obj.sys).sub(v1).length());
    // Desde dentro de la Vía Láctea solo se insinúan; al salir ganan presencia.
    this.qu.uI.value = opt.deepsky ? 0.1 + 0.9 * out : out;
    this.qu.uI.value *= 1 - logSmooth(700 * MPC, 2600 * MPC, w);
    this.presence = this.qu.uI.value;
    if (this.quads) this.quads.visible = this.atlasK === 16 && this.qu.uI.value > 0.01;

    const wm = w / MPC;
    const A = [logSmooth(18, 120, wm) * (1 - logSmooth(420, 1300, wm)), logSmooth(200, 760, wm) * (1 - logSmooth(2600, 7000, wm)), logSmooth(1700, 5200, wm)];
    const fwd = v3.set(0, 0, -1).applyQuaternion(rig.cam.quaternion);
    if (wm > 4) void this.loadWeb();
    this.webs.forEach(({ pts, u }, i) => {
      u.uA.value = A[i];
      pts.visible = A[i] > 0.004;
      if (!pts.visible) return;
      (u.uCam.value as Vector3).copy(cam);
      (u.uC.value as Vector3).copy(cam).addScaledVector(fwd, wm * (i === 0 ? 0.8 : 0.9));
      u.uRef.value = wm;
      u.uDpr.value = dpr;
    });
    // Depende de la escala de la vista, no de lo lejos que quede el Sol: junto a un cuásar remoto el cielo es negro.
    const ca = logSmooth(1500 * MPC, 9000 * MPC, w);
    for (const { m, u } of this.cmb) {
      u.uA.value = ca * (u.uRim.value ? smooth(HORIZON * 1.0, HORIZON * 1.25, cam.length()) : 1);
      m.visible = u.uA.value > 0.003;
    }
    if (ca > 0 && this.cmb[0].u.tMap.value === BLACK) void this.ctx.tex.load('cmb.webp', 'gray', true).then((t) => t && this.cmb.forEach((c) => (c.u.tMap.value = t)));

    // Galaxias con modelo volumétrico: las que ocupan más de unos píxeles.
    this.active.length = 0;
    this.localDensity = 0;
    this.host = null;
    const f = rig.focus;
    const from = rig.flight?.from.obj;
    for (const g of this.gals.values()) {
      rig.rel(g.obj.sys, null, v2);
      const d = v2.length();
      g.px = d < g.R ? 1e5 : (g.R / d) * px;
      if (g.px > 14 * dpr && (g.featured || g.obj === f || g.obj === from || f.parent === g.obj.id)) this.active.push(g);
      if (d < g.R * 1.3) {
        // Posición de la cámara dentro del disco.
        const y = Math.abs(v2.dot(g.obj.up)) / g.R;
        const r = Math.sqrt(Math.max(0, (d / g.R) ** 2 - y * y));
        const hz = g.look.hz * (1 + r * 0.7) * 1.6;
        const sech = 1 / Math.cosh(y / hz);
        const disk = g.look.kind === 1 ? 0 : Math.exp(-(r - 0.42) / 0.3) * sech * sech;
        const bulge = g.look.bulge * Math.exp(-(d / g.R) / (g.look.bulgeR * 1.5)) * 2.2;
        const local = clamp(disk * 0.7 + bulge);
        if (!this.host || local > this.localDensity) this.host = g;
        this.localDensity = Math.max(this.localDensity, local);
      }
    }
    this.active.sort((a, b) => b.px - a.px);
    this.active.length = Math.min(this.active.length, this.ctx.q.tier === 'alta' ? 4 : 2);
    this.active.reverse();
    // El modelo del destino se prepara al salir, y no al llegar.
    for (const g of this.gals.values()) if (!g.view?.ready && (g.obj === f || (g.featured && v2.copy(f.sys).sub(g.obj.sys).length() < g.R))) this.want.add(g);
    for (const g of this.gals.values()) {
      if (g.view?.ready) g.view.k = Math.min(1, g.view.k + this.ctx.dt / 0.35);
      if (!this.fade || g.idx === -1) continue;
      // El dibujo pequeño cede el sitio al modelo solo cuando este existe.
      const i = g.idx < 0 ? -2 - g.idx : g.idx;
      const fade = 1 - logSmooth(16 * dpr, 44 * dpr, g.px) * (this.active.includes(g) ? g.view?.k ?? 0 : 0);
      if (Math.abs(this.fade.array[i] - fade) > 0.002) (this.fade.array[i] = fade), (this.fade.needsUpdate = true);
    }
  }

  /** Volúmenes de galaxias, de atrás hacia delante; `compose` mezcla cada uno antes del siguiente. */
  renderVolumes(target: WebGLRenderTarget, cam: PerspectiveCamera, compose: (g: Gal, inside: number, rect: Vector4) => void) {
    const { rig, renderer, dpr } = this.ctx;
    let outside = 1;
    for (const g of this.gals.values()) if (g.px > 100 * dpr) outside = Math.min(outside, logSmooth(0.35, 1.7, rig.rel(g.obj.sys, null, v2).length() / g.R));
    for (const g of this.active) {
      rig.rel(g.obj.sys, null, v2);
      let a = logSmooth(16 * dpr, 44 * dpr, g.px);
      if (g === this.mw) a *= logSmooth(260 * PC, 1500 * PC, rig.abs(v1).length());
      if (a < 0.004) continue;
      // El disco y su viento caben en 1.16 radios; los granos sueltos, en algo más.
      const rect = sphereRect(v2, g.R * 1.2, cam, box);
      if (!rect) continue;
      if (!g.view?.ready) {
        this.want.add(g);
        if (g.px > 60 * dpr) (this.missing = true), [noise, ...this.passes].forEach((p) => this.ctx.warm.need(p));
        continue;
      }
      a *= g.view.k;
      g.view.used = this.ctx.tex.frame;
      const d = v2.length() / g.R;
      // Con los ojos de alguien que está dentro, una galaxia es un velo tenue; desde fuera se muestra con exposición larga.
      const expo = (0.42 + 0.58 * outside) * (0.5 + 0.5 * logSmooth(0.3, 1.6, d)) * (0.22 + 0.78 * logSmooth(0.004, 0.12, d));
      const grain = logSmooth(0.05, 0.3, d) * logSmooth(60 * dpr, 320 * dpr, g.px) * 0.5;
      const inside = 1 - logSmooth(0.5, 1.15, d);
      g.view.render(renderer, target, cam, v2, g.basis, g.R, a, dpr, grain, expo, inside, rect);
      compose(g, inside, rect);
    }
    this.trim();
  }
  /** Cuánto se ven las galaxias del catálogo (0…1). */
  presence = 0;
  get hasVolumes() {
    return this.active.length > 0;
  }
  private trim() {
    const live = [...this.gals.values()].filter((g) => g.view && g !== this.mw).sort((a, b) => a.view!.used - b.view!.used);
    while (live.length > (this.ctx.q.tier === 'alta' ? 6 : 3)) {
      const g = live.shift()!;
      if (g.view!.used >= this.ctx.tex.frame - 60) break;
      g.view!.dispose();
      g.view = undefined;
      this.want.delete(g);
    }
  }

  /** Galaxia bajo el puntero. */
  pick(dir: Vector3, tol: number): Obj | null {
    if (!this.quads?.visible) return null;
    const c = this.qu.uCam.value;
    let best: number | null = null;
    let score = Infinity;
    for (let i = 0; i < this.n; i++) {
      const x = this.pos[i * 3] - c.x;
      const y = this.pos[i * 3 + 1] - c.y;
      const z = this.pos[i * 3 + 2] - c.z;
      const dot = x * dir.x + y * dir.y + z * dir.z;
      if (dot <= 0) continue;
      const d = Math.sqrt(x * x + y * y + z * z);
      const R = this.diam[i] / 2000;
      if (d < R) continue;
      const a = Math.acos(Math.min(1, dot / d));
      const t = Math.max(tol, (R / d) * 0.7);
      if (a > t) continue;
      const s = a / t + Math.log10(d) * 0.25 + this.mag[i] / 255;
      if (s < score) (score = s), (best = i);
    }
    return best === null ? null : this.byIndex(best);
  }
}
export const basisM = (X: Vector3, Y: Vector3, Z: Vector3) => new Matrix3().set(X.x, Y.x, Z.x, X.y, Y.y, Z.y, X.z, Y.z, Z.z);
