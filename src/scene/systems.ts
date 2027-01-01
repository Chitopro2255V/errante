import { L } from '../core/lang';
import { AdditiveBlending, DoubleSide, Mesh, PerspectiveCamera, Quaternion, RingGeometry, Scene, ShaderMaterial, Vector3, type WebGLRenderTarget } from 'three';
import { catalog } from '../core/data';
import { KeplerOrbit, toD2000 } from '../core/ephem';
import { basisFor, bodyQuat, radec } from '../core/frames';
import { LOGDEPTH_FRAG, LOGDEPTH_VERT } from '../core/glsl';
import { draw } from '../core/post';
import type { Fact, Obj } from '../core/types';
import { AU, LY, PC, R_EARTH, R_JUP, R_SUN, RS_SUN, clamp, dist, hash, lightTime, logSmooth, num, rng, smooth } from '../core/units';
import { GENITIVE, GREEK, STARS, starKind, type CompanionData, type StarData } from '../data/stars';
import type { Ctx } from './context';
import { EXO_NAME, EXO_TEXT, ExoView, exoKind, type ExoKind } from './exo';
import { OrbitView } from './orbit';
import { StarView } from './star';
import { bvToT, type StarField } from './starfield';

type ExoPlanet = [name: string, mass: number | null, radius: number | null, period: number | null, a: number | null, e: number | null, Teq: number | null, year: number, method: string];
type ExoSystem = [star: string, pos: [number, number, number], hyg: number, T: number | null, R: number | null, M: number | null, spec: string | null, magV: number | null, planets: ExoPlanet[], comp?: [T: number | null, R: number | null, M: number | null, period: number, a: number]];

interface StarBody { obj: Obj; T: number; R: number; L: number; view?: StarView; orbit?: KeplerOrbit; line?: OrbitView; bh?: boolean; px: number }
interface PlanetBody { obj: Obj; orbit: KeplerOrbit; a: number; kind: ExoKind; Teq: number; seed: number; radius: number; view?: ExoView; line?: OrbitView; rel: Vector3; q: Quaternion }
export interface Sys {
  id: string;
  root: Obj;
  pos: Vector3;
  hyg: number;
  stars: StarBody[];
  planets: PlanetBody[];
  L: number;
  normal: Vector3;
  aMax: number;
  hz?: Mesh;
  live: boolean;
}
const v1 = new Vector3();
const v2 = new Vector3();
const v3 = new Vector3();
const METHOD: Record<string, string> = { transit: L('Tránsito: atenúa la luz de su estrella al pasar por delante', 'Transit: it dims the light of its star as it passes in front'), RV: L('Velocidad radial: hace oscilar a su estrella', 'Radial velocity: it makes its star wobble'), imaging: L('Imagen directa', 'Direct imaging'), microlensing: L('Microlente gravitatoria', 'Gravitational microlensing'), timing: L('Variaciones de tiempo en señales periódicas', 'Timing variations in periodic signals'), astrometry: L('Astrometría', 'Astrometry'), 'disk kinematics': L('Movimiento del disco de gas', 'Motion of the gas disk') };

/** Radio (en Tierras) estimado a partir de la masa (en Tierras) cuando no se ha medido. */
const massToRadius = (m: number) => (m < 2 ? m ** 0.28 : m < 130 ? 0.82 * m ** 0.57 : 13 * m ** -0.03);

export class StarSystems {
  readonly scene = new Scene();
  exo: ExoSystem[] = [];
  meta: string[] = [];
  private byHip = new Map<number, number>();
  private exoByHyg = new Map<number, number>();
  private exoByName = new Map<string, number>();
  private systems = new Map<string, Sys>();
  private rootOf = new Map<Obj, Sys>();
  private active: Sys[] = [];
  ready: Promise<void>;
  private done!: () => void;
  constellationName: (code: string) => string = (c) => c;

  constructor(private ctx: Ctx, private stars: StarField) {
    this.ready = new Promise((r) => (this.done = r));
  }
  async load() {
    const [meta, exo] = await Promise.all([catalog('stars_meta.txt').then((r) => r.text()), catalog('exoplanets.json').then((r) => r.json())]);
    this.meta = meta.split('\n');
    this.exo = exo;
    this.meta.forEach((l, i) => {
      const h = +l.slice(0, l.indexOf('|'));
      if (h) this.byHip.set(h, i);
    });
    this.exo.forEach((s, k) => {
      this.exoByName.set(s[0], k);
      if (s[2] >= 0 && !this.exoByHyg.has(s[2])) this.exoByHyg.set(s[2], k);
    });
    while (!this.stars.count) await new Promise((r) => setTimeout(r, 30));
    for (const d of STARS) this.featured(d);
    this.done();
  }

  // ————— Nombres y fichas —————
  /** Nombre que lleva su ficha: el español si la estrella tiene una propia. */
  nameOf(i: number): string {
    for (const s of this.systems.values()) if (s.hyg === i) return s.root.name;
    return this.starName(i);
  }
  starName(i: number): string {
    const m = this.meta[i].split('|');
    if (m[3]) return m[3];
    const gen = GENITIVE[m[6]];
    if (m[4] && gen) {
      const [g, k] = m[4].split('-');
      return `${GREEK[g] ?? g}${k ? '¹²³⁴⁵⁶⁷⁸⁹'[+k - 1] ?? '' : ''} ${gen}`;
    }
    if (m[5] && gen) return `${m[5]} ${gen}`;
    if (m[2]) return m[2].replace(/^Gl/, 'Gliese ').replace(/^GJ/, 'GJ ').replace(/^NN/, 'NN ').trim();
    return m[0] ? `HIP ${m[0]}` : m[1] ? `HD ${m[1]}` : L(`Estrella ${i}`, `Star ${i}`);
  }
  private params(i: number) {
    const T = clamp(bvToT(this.stars.bv[i]), 2300, 42000);
    // Corrección bolométrica aproximada (Reed 1998) sobre la magnitud absoluta visual.
    const c = Math.log10(T) - 4;
    const bc = clamp(-8.499 * c ** 4 + 13.421 * c ** 3 - 8.131 * c ** 2 - 3.901 * c - 0.438, -4.2, 0);
    const L = 10 ** (0.4 * (4.74 - (this.stars.mag[i] + bc)));
    return { T, L, R: Math.sqrt(L) * (5772 / T) ** 2 };
  }

  private featured(d: StarData) {
    const k = d.exo ? this.exoByName.get(d.exo) : undefined;
    let hyg = d.hip ? this.byHip.get(d.hip) ?? -1 : -1;
    if (hyg < 0 && k !== undefined) hyg = this.exo[k][2];
    const pos = d.at ? radec(d.at[0], d.at[1]).multiplyScalar(d.at[2] * PC) : hyg >= 0 ? new Vector3().fromArray(this.stars.pos, hyg * 3).multiplyScalar(PC) : k !== undefined ? new Vector3(...this.exo[k][1]).multiplyScalar(PC) : null;
    if (!pos) return;
    this.create(d.id, pos, hyg, k, d);
  }

  /** Construye el sistema de una estrella: la ficha, sus compañeras y sus planetas. */
  private create(id: string, pos: Vector3, hyg: number, k: number | undefined, d?: StarData): Sys {
    const x = k !== undefined ? this.exo[k] : undefined;
    const p = hyg >= 0 ? this.params(hyg) : undefined;
    const M = d?.M ?? x?.[5] ?? undefined;
    const T = d?.T ?? x?.[3] ?? p?.T ?? (M ? clamp(5772 * M ** 0.55, 2600, 30000) : 5000);
    const R = d?.R ?? x?.[4] ?? p?.R ?? (M ? M ** 0.85 : 0.8);
    const lum = d?.L ?? (d?.R || x?.[4] || !p ? R * R * (T / 5772) ** 4 : p.L);
    const seed = hash(id);
    const r = rng(seed);
    const meta = hyg >= 0 ? this.meta[hyg].split('|') : null;
    const spec = meta?.[7] || x?.[6] || '';
    const kind = starKind(T, lum, R, spec);
    const neutron = R < 0.001;
    // Plano del sistema: si hay tránsitos, contiene la línea de visión hacia la Tierra.
    const los = pos.clone().normalize();
    const [ea, eb] = basisFor(los);
    const ang = r() * Math.PI * 2;
    const transit = x?.[8].some((q) => q[8] === 'transit');
    const normal = ea.clone().multiplyScalar(Math.cos(ang)).addScaledVector(eb, Math.sin(ang));
    if (!transit) normal.addScaledVector(los, (r() - 0.3) * 1.6).normalize();
    if (normal.y < 0) normal.negate();
    const [bx] = basisFor(normal);
    const basis: [Vector3, Vector3, Vector3] = [bx, new Vector3().crossVectors(normal, bx), normal];

    const name = d?.name ?? (hyg >= 0 && !(x && !meta?.[3]) ? this.starName(hyg) : x![0]);
    const D = pos.length();
    const facts: Fact[] = [];
    facts.push([L('Distancia', 'Distance'), dist(D)], [L('La luz que vemos salió hace', 'The light we see left'), lightTime(D)]);
    if (hyg >= 0) {
      const mag = this.stars.mag[hyg] + 5 * Math.log10(D / PC) - 5;
      facts.push([L('Magnitud desde la Tierra', 'Magnitude from Earth'), `${num(mag, 3)} ${mag < 6 ? L('(visible a simple vista)', '(visible to the naked eye)') : L('(solo con telescopio)', '(telescope only)')}`]);
    } else if (x?.[7]) facts.push([L('Magnitud desde la Tierra', 'Magnitude from Earth'), num(x[7], 3)]);
    if (spec) facts.push([L('Tipo espectral', 'Spectral type'), spec]);
    facts.push([L('Temperatura superficial', 'Surface temperature'), `${num(Math.round(T / 10) * 10, 5)} K`]);
    facts.push([L('Radio', 'Radius'), neutron ? `${num(R * R_SUN, 2)} km` : L(`${num(R, 3)} soles`, `${num(R, 3)} Suns`)]);
    if (M) facts.push([L('Masa', 'Mass'), L(`${num(M, 3)} soles`, `${num(M, 3)} Suns`)]);
    if (!neutron) facts.push([L('Luminosidad', 'Luminosity'), L(`${num(lum, 3)} soles`, `${num(lum, 3)} Suns`)]);
    if (meta?.[6]) facts.push([L('Constelación', 'Constellation'), this.constellationName(meta[6])]);
    if (x) facts.push([L('Planetas conocidos', 'Known planets'), String(x[8].length)]);
    const cats = meta ? [meta[0] && `HIP ${meta[0]}`, meta[1] && `HD ${meta[1]}`, meta[2]].filter(Boolean).join(', ') : '';
    if (cats) facts.push([L('Catálogos', 'Catalogs'), cats]);
    if (d?.facts) facts.push(...d.facts);

    const Rkm = Math.max(R * R_SUN, 8);
    const sys: Sys = { id, pos, hyg, stars: [], planets: [], L: lum, normal, aMax: 0, live: false, root: null! };
    const col = T > 9000 ? '#a9c6ff' : T > 6500 ? '#e6ecff' : T > 5200 ? '#ffe2a8' : T > 3900 ? '#ffc07a' : '#ff9a6a';
    const root: Obj = {
      id, name, kind: 'estrella', sys: pos, loc: new Vector3(), radius: Rkm, view: 5.2, near: 1.5, up: normal, color: col, alias: [d?.alias, x?.[0], cats, meta?.[3]].filter(Boolean).join(' '), arrive: { elev: 22 },
      label: { prio: d?.prio ?? 34, max: (d?.prio ?? 0) > 70 ? 70 * PC : 22 * PC },
      info: () => ({
        tagline: d?.tagline ?? (x ? L(`${kind.tagline}${kind.tagline.includes(',') ? ',' : ''} con ${x[8].length === 1 ? 'un planeta conocido' : `${x[8].length} planetas conocidos`}`, `${kind.tagline}${kind.tagline.includes(',') ? ',' : ''} with ${x[8].length === 1 ? 'one known planet' : `${x[8].length} known planets`}`) : kind.tagline),
        body: d?.body ?? [kind.body], facts,
        related: [...sys.stars.slice(1).map((s) => s.obj.id), ...sys.planets.map((q) => q.obj.id), ...(d?.related ?? ['sol']), ...(meta?.[6] && !d?.at ? [`con-${meta[6].toLowerCase()}`] : [])],
        note: meta?.[9] ? L('No tiene una distancia bien medida: aquí se estima por su tipo espectral, y de ella dependen el radio y la luminosidad.', 'Its distance is not well measured: it is estimated here from its spectral type, and the radius and luminosity depend on it.') : d?.R || x?.[4] ? undefined : L('Temperatura, radio y luminosidad estimados a partir del color y el brillo medidos.', 'Temperature, radius and luminosity estimated from the measured color and brightness.'),
      }),
    };
    sys.root = root;
    sys.stars.push({ obj: root, T, R: Rkm, L: lum, px: 0 });
    this.rootOf.set(root, sys);

    const comp: CompanionData | undefined = d?.companion ?? (x?.[9] ? { id: `${id}-b-estrella`, name: `${name} B`, T: x[9][0] ?? 3311, R: x[9][1] ?? 0.226, M: x[9][2] ?? 0.2, P: x[9][3], a: x[9][4], e: 0.16, tagline: L('La estrella menor del par', 'The smaller star of the pair'), body: [L('Gira junto a su compañera, y los planetas rodean a las dos.', 'It orbits together with its companion, and the planets circle both.')] } : undefined);
    if (comp) this.companion(sys, comp, basis, r() * 360);

    if (x) {
      const st = M ?? 1;
      x[8].forEach((q, n) => this.planet(sys, q, n, st, T, R, basis, D, d));
      sys.planets.sort((a, b) => a.a - b.a);
    }
    for (const s of sys.stars.slice(1)) sys.aMax = Math.max(sys.aMax, s.orbit!.el.a);
    if (sys.planets.length) {
      const as = sys.planets.map((q) => q.a);
      const span = as[as.length - 1] < as[0] * 40 ? as[as.length - 1] : as[Math.floor((as.length - 1) / 2)];
      root.view = Math.max(5.2, (span * 3.1) / Rkm);
    }
    this.systems.set(id, sys);
    return sys;
  }

  private companion(sys: Sys, c: CompanionData, basis: [Vector3, Vector3, Vector3], M0: number) {
    const bh = c.kind === 'agujero negro';
    const orbit = new KeplerOrbit({ a: c.a * AU, e: c.e, i: 2, node: 40, peri: 60, M: M0, P: c.P }, basis);
    const R = bh ? c.M * RS_SUN : c.R * R_SUN;
    const lum = bh ? 0 : c.R ** 2 * (c.T / 5772) ** 4;
    const obj: Obj = {
      id: c.id, name: c.name, kind: bh ? 'agujero negro' : 'estrella', sys: sys.pos, loc: new Vector3(), radius: R, view: bh ? 22 : 5.2, near: bh ? 1.7 : 1.5, up: sys.normal, color: c.T > 9000 ? '#b9d0ff' : '#ffd19a', parent: sys.id, arrive: { elev: bh ? 9 : 16 },
      label: { prio: 48, max: 0.3 * LY },
      info: () => ({
        tagline: c.tagline, body: c.body,
        facts: [...(bh ? [] : ([[L('Temperatura superficial', 'Surface temperature'), `${num(c.T, 4)} K`], [L('Radio', 'Radius'), c.R < 0.05 ? `${num(c.R * R_SUN, 3)} km` : L(`${num(c.R, 3)} soles`, `${num(c.R, 3)} Suns`)]] as Fact[])), [L('Masa', 'Mass'), L(`${num(c.M, 3)} soles`, `${num(c.M, 3)} Suns`)], [L('Separación media', 'Mean separation'), dist(c.a * AU)], [L('Periodo orbital', 'Orbital period'), c.P > 800 ? L(`${num(c.P / 365.25, 3)} años`, `${num(c.P / 365.25, 3)} years`) : L(`${num(c.P, 3)} días`, `${num(c.P, 3)} days`)], ...(c.facts ?? [])],
        related: [sys.id, ...sys.planets.map((p) => p.obj.id)],
      }),
    };
    sys.stars.push({ obj, T: c.T, R, L: lum, orbit, bh, px: 0 });
    this.rootOf.set(obj, sys);
  }

  private planet(sys: Sys, q: ExoPlanet, n: number, Mst: number, T: number, R: number, basis: [Vector3, Vector3, Vector3], D: number, d?: StarData) {
    const [name, mj, rj, P0, a0, e0, teq0, year, method] = q;
    const P = P0 ?? (a0 ? Math.sqrt(a0 ** 3 / Mst) * 365.25 : 365);
    const a = (a0 ?? Math.cbrt(Mst * (P / 365.25) ** 2)) * AU;
    const Teq = teq0 ?? T * Math.sqrt((R * R_SUN) / (2 * a)) * 0.91;
    const me = mj !== null ? mj * 317.83 : null;
    const re = rj !== null ? (rj * R_JUP) / R_EARTH : me !== null ? massToRadius(me) : 1.5;
    const kind = exoKind(re, method === 'imaging' && re > 7 ? 700 : Teq);
    const young = method === 'imaging' && re > 7;
    const seed = hash(name);
    const r = rng(seed);
    const e = clamp(e0 ?? 0, 0, 0.95);
    const orbit = new KeplerOrbit({ a, e, i: (r() - 0.5) * 2.2, node: r() * 360, peri: r() * 360, M: r() * 360, P }, basis);
    const letter = name.split(' ').pop()!;
    const inHz = a > 0.95 * Math.sqrt(sys.L) * AU && a < 1.68 * Math.sqrt(sys.L) * AU;
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const facts: Fact[] = [[L('Descubierto en', 'Discovered in'), String(year)], [L('Método', 'Method'), METHOD[method] ?? method], [L('Año', 'Year'), P < 900 ? L(`${num(P, 3)} días terrestres`, `${num(P, 3)} Earth days`) : L(`${num(P / 365.25, 3)} años terrestres`, `${num(P / 365.25, 3)} Earth years`)], [L('Distancia a su estrella', 'Distance from its star'), dist(a)]];
    if (me !== null) facts.push([L('Masa', 'Mass'), me < 60 ? L(`${num(me, 3)} Tierras`, `${num(me, 3)} Earths`) : L(`${num(mj!, 3)} Júpiteres`, `${num(mj!, 3)} Jupiters`)]);
    facts.push([rj !== null ? L('Radio', 'Radius') : L('Radio estimado', 'Estimated radius'), re < 9 ? L(`${num(re, 3)} Tierras`, `${num(re, 3)} Earths`) : L(`${num((re * R_EARTH) / R_JUP, 3)} Júpiteres`, `${num((re * R_EARTH) / R_JUP, 3)} Jupiters`)], [teq0 !== null ? L('Temperatura', 'Temperature') : L('Temperatura de equilibrio', 'Equilibrium temperature'), `${num(Teq - 273, 3)} °C`]);
    if (inHz) facts.push([L('Zona habitable', 'Habitable zone'), L('Sí, según la luz que recibe', 'Yes, judging by the light it receives')]);
    facts.push([L('Distancia a la Tierra', 'Distance from Earth'), dist(D)]);
    const special = d?.planets?.[letter];
    const obj: Obj = {
      id, name, kind: 'exoplaneta', sys: sys.pos, loc: new Vector3(), radius: re * R_EARTH, view: 4, near: 1.15, up: sys.normal, color: kind === 'lava' || kind === 'júpiter caliente' ? '#ff9b6b' : kind === 'templado' ? '#8fd0ff' : kind === 'gigante' ? '#e8c89a' : '#9fc3e8', parent: sys.id, arrive: { phase: 48, elev: 10 },
      label: { prio: 46 - n * 0.1, max: 0.2 * LY },
      info: () => ({
        tagline: young ? L('Exoplaneta gigante joven', 'Young giant exoplanet') : L(`Exoplaneta, ${EXO_NAME[kind]}`, `Exoplanet, ${EXO_NAME[kind]}`), body: special ? [special, EXO_TEXT[kind]] : [EXO_TEXT[kind]], facts,
        related: [sys.id, ...sys.planets.filter((x) => x.obj !== obj).map((x) => x.obj.id)],
        note: L('Nadie lo ha visto así: colores, nubes y superficie son una interpretación a partir de su tamaño y temperatura. Su posición en la órbita es arbitraria.', 'Nobody has seen it like this: colors, clouds and surface are an interpretation based on its size and temperature. Its position along the orbit is arbitrary.'),
      }),
    };
    sys.planets.push({ obj, orbit, a, kind, Teq: young ? -Teq : Teq, seed, radius: re * R_EARTH, rel: new Vector3(), q: new Quaternion() });
    this.rootOf.set(obj, sys);
  }

  // ————— Acceso —————
  byStar(i: number): Obj {
    for (const s of this.systems.values()) if (s.hyg === i) return s.root;
    const m = this.meta[i].split('|');
    const id = m[0] ? `hip-${m[0]}` : m[1] ? `hd-${m[1]}` : `hyg-${i}`;
    const pos = new Vector3().fromArray(this.stars.pos, i * 3).multiplyScalar(PC);
    return this.create(id, pos, i, this.exoByHyg.get(i)).root;
  }
  byExo(k: number): Obj {
    const s = this.exo[k];
    for (const y of this.systems.values()) if (y.root.alias?.includes(s[0]) && (y.hyg === s[2] || s[2] < 0)) if (y.planets.length) return y.root;
    if (s[2] >= 0) return this.byStar(s[2]);
    return this.create(this.exoId(k), new Vector3(...s[1]).multiplyScalar(PC), -1, k).root;
  }
  exoId = (k: number) => `exo-${this.exo[k][0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  byId(id: string): Obj | undefined {
    const s = this.systems.get(id);
    if (s) return s.root;
    for (const [o] of this.rootOf) if (o.id === id) return o;
    let m = /^hip-(\d+)$/.exec(id);
    if (m) {
      const i = this.byHip.get(+m[1]);
      return i === undefined ? undefined : this.byStar(i);
    }
    m = /^hyg-(\d+)$/.exec(id);
    if (m && +m[1] < this.meta.length) return this.byStar(+m[1]);
    if (/^hd-\d+$/.test(id)) {
      const i = this.meta.findIndex((l) => l.split('|')[1] === id.slice(3));
      if (i >= 0) return this.byStar(i);
    }
    if (id.startsWith('exo-')) {
      const k = this.exo.findIndex((_, n) => this.exoId(n) === id);
      if (k >= 0) return this.byExo(k);
    }
    // Planeta de un sistema que aún no se ha creado.
    const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const k = this.exo.findIndex((x) => x[8].some((p) => slug(p[0]) === id));
    if (k >= 0) {
      this.byExo(k);
      for (const [o] of this.rootOf) if (o.id === id) return o;
    }
    return undefined;
  }
  /** Estrellas destacadas de otras galaxias. */
  readonly guests: Obj[] = [];
  /** Permite que otras capas (agujeros negros con compañera) registren sistemas. */
  addHost(d: StarData, pos: Vector3): Sys {
    return this.create(d.id, pos, d.hip ? this.byHip.get(d.hip) ?? -1 : -1, undefined, d);
  }
  featuredObjs(): Obj[] {
    return [...STARS.map((d) => this.systems.get(d.id)?.root).filter((o): o is Obj => !!o), ...this.guests];
  }
  sysOf(o: Obj) {
    return this.rootOf.get(o);
  }
  /** Pone al día las posiciones de un sistema antes de viajar a él. */
  prime(o: Obj) {
    const s = this.rootOf.get(o);
    if (!s) return;
    const t = toD2000(this.ctx.clock.t);
    for (const b of s.stars) b.orbit?.at(t, b.obj.loc);
    for (const p of s.planets) p.orbit.at(t, p.obj.loc);
  }
  /** Cuerpos del sistema activo, para etiquetas y selección. */
  liveObjs(out: Obj[]) {
    for (const s of this.active) {
      for (const b of s.stars) out.push(b.obj);
      for (const p of s.planets) out.push(p.obj);
    }
  }

  // ————— Cuadro a cuadro —————
  tick() {
    const { rig, clock } = this.ctx;
    const want = new Set<Sys>();
    for (const o of [rig.focus, rig.flight?.from.obj]) {
      const s = o && this.rootOf.get(o);
      if (s) want.add(s);
    }
    for (const s of this.active) if (!want.has(s)) this.close(s);
    this.active = [...want];
    const t = toD2000(clock.t);
    for (const s of this.active) {
      if (!s.live) this.open(s);
      for (const b of s.stars) if (b.orbit) b.orbit.at(t, b.obj.loc);
      for (const p of s.planets) p.orbit.at(t, p.obj.loc);
    }
  }
  private open(s: Sys) {
    s.live = true;
    for (const b of s.stars) {
      if (!b.bh) {
        b.view = new StarView({ T: b.T, radius: b.R, lum: b.L, seed: (hash(b.obj.id) % 1000) / 37, spots: b.T < 6500 ? clamp((6500 - b.T) / 1500, 0.4, 1) : 0 });
        this.scene.add(b.view.group);
      }
      if (b.orbit) this.scene.add((b.line = new OrbitView(b.obj.color, 0.6)).mesh);
    }
    // La luz de la estrella tiñe los planetas, suavizada para que no todo se vea rojo.
    const w = smooth(2600, 6200, s.stars[0].T);
    const light: [number, number, number] = [1, 0.8 + 0.2 * w, 0.62 + 0.38 * w];
    for (const p of s.planets) {
      p.view = new ExoView(p.kind, p.Teq, p.seed, light);
      p.line = new OrbitView(p.obj.color, 1);
      this.scene.add(p.view.group, p.line.mesh);
    }
    if (s.planets.length && s.L > 1e-5 && s.stars[0].R > 100) {
      const a = Math.sqrt(s.L) * AU;
      const m = new Mesh(new RingGeometry(0.95, 1.68, 160, 1), new ShaderMaterial({
        vertexShader: `${LOGDEPTH_VERT} varying float vR; void main(){ vR=length(position.xy); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); LOGDEPTH }`,
        fragmentShader: `${LOGDEPTH_FRAG} uniform float uA; varying float vR; void main(){ LOGDEPTH float x=(vR-.95)/.73; float e=smoothstep(0.,.10,x)*(1.-smoothstep(.72,1.,x)); gl_FragColor=vec4(vec3(.10,.52,.36)*uA*e*(.8+.5*smoothstep(.10,.0,abs(x-.08))),0.); }`,
        uniforms: { uA: { value: 0 } }, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
      }));
      m.scale.setScalar(a);
      m.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), s.normal);
      m.frustumCulled = false;
      this.scene.add((s.hz = m));
    }
  }
  private close(s: Sys) {
    s.live = false;
    for (const b of s.stars) {
      b.obj.visible = b.obj.drawn = undefined;
      if (b.view) this.scene.remove(b.view.group), b.view.dispose();
      if (b.line) this.scene.remove(b.line.mesh), b.line.dispose();
      b.view = b.line = undefined;
    }
    for (const p of s.planets) {
      p.obj.visible = false;
      if (p.view) this.scene.remove(p.view.group), p.view.dispose();
      if (p.line) this.scene.remove(p.line.mesh), p.line.dispose();
      p.view = p.line = undefined;
    }
    if (s.hz) this.scene.remove(s.hz), s.hz.geometry.dispose(), (s.hz.material as ShaderMaterial).dispose(), (s.hz = undefined);
  }

  /** Dibuja solo las estrellas del sistema con otra cámara de 90°, para el fondo de un agujero negro. */
  renderFor(cam: PerspectiveCamera, target: WebGLRenderTarget) {
    if (!this.active.length) return;
    const { w, h, px, renderer } = this.ctx;
    const off: Mesh[] = [];
    for (const s of this.active) {
      for (const b of s.stars) {
        b.view?.g.uRes.value.set(2 * px, 2 * px);
        if (b.line?.mesh.visible) off.push(b.line.mesh);
      }
      for (const p of s.planets) if (p.line?.mesh.visible) off.push(p.line.mesh);
    }
    for (const m of off) m.visible = false;
    draw(renderer, this.scene, cam, target);
    for (const m of off) m.visible = true;
    for (const s of this.active) for (const b of s.stars) b.view?.g.uRes.value.set(w, h);
  }

  update() {
    const { rig, opt, w, h, px, dpr, clock } = this.ctx;
    this.stars.hide = -1;
    this.scene.visible = this.active.length > 0;
    for (const s of this.active) {
      rig.rel(s.pos, null, v1);
      const D = v1.length();
      const near = 1 - logSmooth(0.02 * PC, 0.2 * PC, D);
      if (D < 0.05 * PC && s.hyg >= 0) this.stars.hide = s.hyg;
      const inner = s.planets[0]?.a ?? (s.stars[1] ? s.stars[1].orbit!.el.a * 0.6 : 0);
      s.stars.forEach((b, i) => {
        rig.relObj(b.obj, v2);
        const d = v2.length();
        const real = (b.R / d) * px;
        const min = opt.enlarge && !b.bh ? Math.min((i ? 13 : 20) * dpr * clamp(Math.log10(b.R / R_SUN + 1) * 0.6 + 0.75, 0.3, 1.5), ((inner * px) / D) * 0.24) : 0;
        const pxR = (real ** 4 + min ** 4) ** 0.25;
        b.px = pxR;
        b.obj.drawn = b.R * (pxR / real);
        b.view?.update(v2, b.obj.drawn, pxR, clock.real, w, h, near);
        if (b.view) b.view.group.visible = near > 0.003;
        b.obj.visible = i === 0 || near > 0.05;
        if (b.line) {
          const op = (b.orbit!.el.a / D) * px;
          b.line.update(b.orbit!.ell, v2, opt.orbits ? 0.5 * near * smooth(6, 30, op / dpr) * logSmooth(8, 40, d / b.R) : 0, w, h, dpr);
        }
      });
      const star = s.stars[0];
      for (const p of s.planets) {
        rig.relObj(p.obj, p.rel);
        const d = p.rel.length();
        const real = (p.radius / d) * px;
        const op = (p.a / D) * px;
        const min = Math.min((opt.enlarge ? clamp(3.2 + Math.log2(p.radius / R_EARTH + 1) * 1.6, 3.4, 9.5) : 0.9) * dpr, op * 0.12);
        const pxR = (real ** 4 + min ** 4) ** 0.25;
        p.obj.drawn = p.radius * (pxR / real);
        const sep = smooth(1.4, 4, op / Math.max(star.px, dpr));
        p.obj.visible = near > 0.05 && sep > 0.4;
        if (p.view) {
          v3.copy(p.obj.loc).negate().normalize();
          bodyQuat(p.orbit.normal, v3, p.q);
          if (p.obj.visible) p.view.update(p.rel, p.obj.drawn, p.q, v3, pxR, clock.real);
          else p.view.group.visible = false;
        }
        const own = rig.focus === p.obj;
        let a = opt.orbits ? 0.5 * near * sep * logSmooth(12, 80, d / p.radius) : 0;
        if (!own && rig.focus.kind === 'exoplaneta') a *= 0.2 + 0.8 * logSmooth(200, 6000, rig.dist / rig.focus.radius);
        p.line?.update(p.orbit.ell, p.rel, a, w, h, dpr);
      }
      if (s.hz) {
        s.hz.position.copy(v1);
        const r = (s.hz.scale.x / D) * px;
        const u = (s.hz.material as ShaderMaterial).uniforms.uA;
        u.value = opt.orbits ? 0.062 * near * smooth(20, 90, r / dpr) * logSmooth(0.35, 1.2, D / s.hz.scale.x) * logSmooth(0.06, 0.6, rig.dist / s.hz.scale.x) : 0;
        s.hz.visible = u.value > 0.002;
      }
    }
  }
}

