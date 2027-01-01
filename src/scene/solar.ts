import { L } from '../core/lang';
import { Quaternion, Scene, Vector3 } from 'three';
import { Body, KeplerOrbit, axes, galilean, helio, helioEllipse, moonGeo, osculating, toD2000, type Ellipse } from '../core/ephem';
import { ECL_NORTH, bodyQuat, eqToWorld, radec } from '../core/frames';
import type { Obj } from '../core/types';
import { AU, LY, R_SUN, clamp, dist, logSmooth, num, smooth } from '../core/units';
import { BODIES, PROBES, SUN, type BodyData } from '../data/solar';
import { kuiperBelt, mainBelt, oortCloud, trojans, type Belt } from './belts';
import type { Ctx } from './context';
import { OrbitView } from './orbit';
import { PlanetView } from './planet';
import { StarView } from './star';

const O = new Vector3();
const v1 = new Vector3();
const v2 = new Vector3();
const v3 = new Vector3();
const qt = new Quaternion();
const GAL: Record<string, number> = { io: 0, europa: 1, ganimedes: 2, calisto: 3 };

interface Unit {
  d: BodyData;
  obj: Obj;
  view: PlanetView;
  orbit: OrbitView;
  ell: Ellipse;
  kep?: KeplerOrbit;
  parent?: Unit;
  moons: Unit[];
  north: Vector3;
  prime: Vector3;
  quat: Quaternion;
  /** Posición respecto del cuerpo central (km). */
  own: Vector3;
  rel: Vector3;
  a: number;
  px: number;
  ellT: number;
}

const newEll = (): Ellipse => ({ P: new Vector3(), Q: new Vector3(), e: 0, E: 0 });

export class SolarSystem {
  readonly scene = new Scene();
  readonly objs: Obj[] = [];
  readonly sun: StarView;
  readonly sunObj: Obj;
  private units: Unit[] = [];
  private byId = new Map<string, Unit>();
  private belts: { b: Belt; lo: number; hi: number }[] = [];
  private oort;
  private gal = [0, 1, 2, 3].map(() => new Vector3());
  private galV = [0, 1, 2, 3].map(() => new Vector3());
  /** Fracción de la pantalla ocupada por discos iluminados. */
  glow = 0;

  constructor(private ctx: Ctx) {
    this.sun = new StarView({ T: 5772, radius: R_SUN, lum: 1, seed: 1.7, spots: 1 });
    this.scene.add(this.sun.group);
    this.sunObj = {
      id: 'sol', name: L('Sol', 'Sun'), kind: 'sol', sys: O, loc: new Vector3(), radius: R_SUN, view: 5.2, near: 1.5, up: ECL_NORTH, color: '#ffc36b', arrive: { elev: 10 },
      info: () => ({ tagline: SUN.tagline, body: SUN.body, facts: SUN.facts, related: ['tierra', 'alfa-centauri', 'via-lactea'], note: L('El Sol es blanco visto desde el espacio; aquí se muestra con el tono cálido que dan los filtros solares.', 'The Sun is white when seen from space; it is shown here in the warm tone that solar filters give it.') }),
      alias: 'Sun estrella helios star', label: { prio: 100, max: 260 * LY },
    };
    this.objs.push(this.sunObj);

    for (const d of BODIES) {
      const parent = d.parent ? this.byId.get(d.parent) : undefined;
      const view = new PlanetView(
        { tex: d.tex, max: d.max, style: d.style, flat: d.flat, shape: d.shape, normal: d.normal, relief: d.relief, gain: d.gain, tint: d.tint, atmo: d.atmo,
          rings: d.rings && { ...d.rings, inner: d.rings.inner / d.radius, outer: d.rings.outer / d.radius } },
        ctx.tex, ctx.q.maxTex,
      );
      const up = new Vector3(0, 1, 0);
      const obj: Obj = {
        id: d.id, name: d.name, kind: d.type, sys: O, loc: new Vector3(), radius: d.radius * (d.shape ? Math.max(...d.shape) : 1), view: d.view ?? 3.6, near: d.style === 'earth' ? 1.07 : 1.12, up, color: d.color,
        parent: d.parent ?? 'sol', arrive: { phase: d.phase ?? 45, elev: d.elev ?? 12 }, alias: d.alias,
        info: () => this.info(d),
        label: d.type === 'planeta' ? { prio: 90, max: 0.02 * LY } : d.type === 'luna' ? { prio: 50 + Math.min(20, d.radius / 150), max: 1 } : { prio: 60, max: 0.004 * LY },
      };
            const u: Unit = { d, obj, view, orbit: new OrbitView(d.color, 1), ell: newEll(), parent, moons: [], north: up, prime: new Vector3(1, 0, 0), quat: new Quaternion(), own: new Vector3(), rel: new Vector3(), a: d.el?.a ?? 1, px: 0, ellT: NaN };
      this.scene.add(view.group, u.orbit.mesh);
      parent?.moons.push(u);
      this.units.push(u);
      this.byId.set(d.id, u);
      this.objs.push(obj);
    }
    for (const u of this.units) u.moons.sort((a, b) => b.d.radius - a.d.radius);

    for (const p of PROBES) {
      const dir = radec(p.ra, p.dec);
      const loc = new Vector3();
      this.objs.push({
        id: p.id, name: p.name, kind: 'sonda', sys: O, loc, radius: 0.004, view: 6e10, near: 2.6e8, up: ECL_NORTH, color: '#a8f0dc', parent: 'sol', alias: 'sonda nave NASA probe spacecraft',
        info: () => ({ tagline: p.tagline, body: [p.body], facts: [[L('Distancia al Sol', 'Distance from the Sun'), dist(loc.length())], ...p.facts], note: L('Posición calculada con su dirección de salida y su velocidad media; la nave en sí mide unos metros y no se dibuja.', 'Position calculated from its departure direction and average speed; the spacecraft itself is a few meters across and is not drawn.'), related: ['sol', 'neptuno'] }),
        label: { prio: 45, min: 2 * AU, max: 0.06 * LY },
      });
      this.probes.push({ loc, dir, au: p.au, rate: p.rate, epoch: p.epoch });
    }

    const n = ctx.q.points;
    this.belts.push({ b: mainBelt(Math.round(26000 * n)), lo: 0.6, hi: 90 }, { b: trojans(Math.round(4200 * n)), lo: 1, hi: 90 }, { b: kuiperBelt(Math.round(22000 * n)), lo: 12, hi: 900 });
    for (const { b } of this.belts) this.scene.add(b.points);
    this.oort = oortCloud(Math.round(24000 * n));
    this.scene.add(this.oort.points);
  }
  private probes: { loc: Vector3; dir: Vector3; au: number; rate: number; epoch: number }[] = [];

  private info(d: BodyData) {
    const u = this.byId.get(d.id)!;
    const facts = [...d.facts];
    const sun = u.obj.loc.length();
    const live: [string, string][] = [[L('Distancia al Sol ahora', 'Distance from the Sun now'), dist(sun)]];
    if (d.id !== 'tierra') live.push([L('Distancia a la Tierra ahora', 'Distance from Earth now'), dist(v1.copy(u.obj.loc).sub(this.byId.get('tierra')!.obj.loc).length())]);
    if (!d.parent && d.id !== 'tierra') live.push([L('Luz solar recibida', 'Sunlight received'), L(`${num((AU / sun) ** 2 * 100, 3)} % de la terrestre`, `${num((AU / sun) ** 2 * 100, 3)}% of Earth's`)]);
    const related = d.parent ? [d.parent, ...this.byId.get(d.parent)!.moons.filter((m) => m !== u).slice(0, 4).map((m) => m.d.id)] : u.moons.length ? u.moons.map((m) => m.d.id) : ['sol', 'tierra'];
    return { tagline: d.tagline, body: d.body, facts: [...facts, ...live], note: d.note, related };
  }

  /** Carga la superficie de un mundo antes de enseñarlo. */
  async preload(id = 'tierra', priority?: RequestPriority) {
    const v = this.byId.get(id)?.view;
    await v?.preload(Math.min(this.ctx.q.maxTex >= 4 ? 4 : 2, v.look.max), priority);
  }
  /** Lo que se ve en la portada. */
  get home() {
    return [this.byId.get('tierra')!.view.group, this.byId.get('luna')!.view.group, this.sun.group];
  }
  /** La Tierra ya tiene al menos su mapa básico. */
  get homeReady() {
    return this.byId.get('tierra')!.view.ready >= 0;
  }

  /** Actualiza posiciones y orientaciones. Se llama antes que la cámara. */
  tick() {
    const { t } = this.ctx.clock;
    const spinT = this.ctx.clock.spinT + this.ctx.clock.lag;
    const d2k = toD2000(t);
    const spin2k = toD2000(spinT);
    let gal = false;
    for (const u of this.units) {
      const { d } = u;
      if (d.parent) {
        const p = u.parent!;
        if (d.id in GAL) {
          if (!gal) galilean(t, this.gal, this.galV), (gal = true);
          const k = GAL[d.id];
          u.own.copy(this.gal[k]);
          u.north.crossVectors(this.gal[k], this.galV[k]).normalize();
          if (!(Math.abs(u.ellT - t) < 6e4)) {
            osculating(v1.copy(this.gal[k]).multiplyScalar(1 / AU), this.galV[k], u.ell, 0.0002959122082855911 / 1047.3486);
            u.a = u.ell.P.length();
            u.ellT = t;
          }
        } else if (d.ae) {
          moonGeo(t, u.own);
          axes(Body.Moon, spinT, u.north, u.prime);
          if (!(Math.abs(u.ellT - t) < 6e4)) {
            moonGeo(t + 3e4, v1).sub(moonGeo(t - 3e4, v2)).multiplyScalar(1440 / AU);
            osculating(v3.copy(u.own).multiplyScalar(1 / AU), v1, u.ell, 8.997011e-10);
            u.a = u.ell.P.length();
            u.ellT = t;
          }
        } else {
          if (!u.kep) u.kep = this.moonOrbit(u);
          u.kep.at(d2k, u.own);
          u.ell = u.kep.ell;
          u.north.copy(u.kep.normal);
        }
        u.obj.loc.copy(p.obj.loc).add(u.own);
        if (d.spin === 0) u.prime.copy(u.own).negate().normalize();
        else if (d.spin) this.freeSpin(u, spin2k);
      } else if (d.ae) {
        const b = d.ae as Body;
        // Un paso de menos de 2 s no cambia nada visible; a velocidad alta se recalcula en cada cuadro.
        helio(b, t, u.own);
        if (!(Math.abs(u.ellT - t) < 3.6e6 * 6)) {
          helioEllipse(b, t, u.ell);
          u.a = u.ell.P.length();
          u.ellT = t;
        } else {
          u.ell.E = Math.atan2(u.own.dot(u.ell.Q) / u.ell.Q.lengthSq(), u.own.dot(u.ell.P) / u.ell.P.lengthSq() + u.ell.e);
        }
        axes(b, spinT, u.north, u.prime);
        u.obj.loc.copy(u.own);
      } else {
        if (!u.kep) u.kep = new KeplerOrbit(d.el!);
        u.kep.at(d2k, u.own);
        u.ell = u.kep.ell;
        u.obj.loc.copy(u.own);
        u.north.copy(u.kep.normal);
        if (u.north.y < 0) u.north.negate();
        this.freeSpin(u, spin2k);
      }
      bodyQuat(u.north, u.prime, u.quat);
    }
    for (const p of this.probes) p.loc.copy(p.dir).multiplyScalar(Math.max(1, p.au + ((t - p.epoch) / 3.15576e10) * p.rate) * AU);
  }
  private freeSpin(u: Unit, d: number) {
    const a = ((d * 24) / u.d.spin!) % 1;
    v1.set(1, 0, 0).projectOnPlane(u.north).normalize();
    u.prime.copy(v1.applyAxisAngle(u.north, a * 2 * Math.PI));
  }
  /** Lunas con elementos referidos al ecuador del planeta. */
  private moonOrbit(u: Unit) {
    const p = u.parent!;
    const n = p.north.clone();
    if (p.d.id === 'urano') n.negate(); // el polo positivo de Urano es el opuesto al que define la UAI
    const pole = eqToWorld(0, 0, 1, new Vector3());
    const x = new Vector3().crossVectors(pole, n).normalize();
    return new KeplerOrbit(u.d.el!, [x, new Vector3().crossVectors(n, x), n]);
  }

  /** Dibuja: calcula posiciones relativas a la cámara, tamaños en pantalla y atenuaciones. */
  update() {
    const { rig, opt, w, h, px, dpr, clock } = this.ctx;
    const sunRel = rig.rel(O, O, v3).clone();
    const D = sunRel.length();
    this.scene.visible = D < 1.2 * LY;
    this.glow = 0;
    if (!this.scene.visible) return;
    // Sol
    const mercPx = (0.387 * AU * px) / D;
    const sunReal = (R_SUN / D) * px;
    const sunMin = opt.enlarge ? Math.min(24 * dpr, mercPx * 0.26) : 0;
    const sunPx = (sunReal ** 4 + sunMin ** 4) ** 0.25;
    this.sunObj.drawn = (R_SUN * sunPx) / sunReal;
    this.sun.update(sunRel, this.sunObj.drawn, sunPx, clock.real, w, h, 1);
    const far = 1 - logSmooth(3000 * AU, 20000 * AU, D);

    for (const u of this.units) {
      const { d, obj } = u;
      rig.relObj(obj, u.rel);
      const dc = u.rel.length();
      const real = (d.radius / dc) * px;
      const center = u.parent ? u.parent.rel : sunRel;
      const orbPx = (u.a / Math.max(center.length(), 1)) * px;
      const floor = d.px * dpr;
      const minPx = Math.min(opt.enlarge ? floor : Math.min(floor, 0.9 * dpr), orbPx * (u.parent ? 0.1 : 0.13));
      const pxR = (real ** 4 + minPx ** 4) ** 0.25;
      const drawn = (d.radius * pxR) / real;
      obj.drawn = drawn * (d.shape ? Math.max(...d.shape) : 1);
      u.px = pxR;
      // Una luna solo existe en pantalla si su órbita se separa del planeta dibujado.
      const sep = u.parent ? smooth(1.5, 3, orbPx / Math.max(u.parent.px, 0.01)) : smooth(1.5, 5, orbPx / dpr);
      obj.visible = sep > 0.5 && far > 0.02 && (d.type !== 'cometa' || D < 200 * AU);
      const show = obj.visible && pxR > 0.3 * dpr;
      if (show) {
        v1.copy(obj.loc).negate().normalize();
        this.eclipses(u, real > 12 * dpr);
        u.view.u.uSunR.value = R_SUN / obj.loc.length();
        u.view.update(u.rel, drawn, u.quat, v1, pxR, clock.real);
        const lit = 0.5 + 0.5 * v1.dot(v2.copy(u.rel).multiplyScalar(-1 / dc));
        this.glow = Math.max(this.glow, clamp((pxR / h) * 2.2) * lit);
      } else u.view.group.visible = false;

      // Órbita: se desvanece junto al planeta y cuando es demasiado pequeña.
      let a = 0;
      if (opt.orbits && far > 0.01) {
        const nearFade = logSmooth(14, 90, dc / d.radius);
        const strength = d.type === 'planeta' ? 0.62 : d.type === 'luna' ? 0.55 : 0.26;
        a = strength * nearFade * far * (u.parent ? sep * smooth(1.2, 4, orbPx / u.parent.px) : smooth(3, 14, orbPx / dpr));
        const f = rig.focus;
        const own = f === obj || f.parent === obj.id;
        // Desde la superficie de un planeta, las órbitas ajenas son solo un hilo tenue.
        // Una órbita solo se entiende si la cámara está a una distancia comparable a su tamaño.
        if (!own) a *= logSmooth(0.1, 0.45, center.length() / u.a);
        if (d.type !== 'planeta' && !u.parent && !own) a *= logSmooth(8 * AU, 30 * AU, D);
        if (!own && f.kind !== 'sol') a *= 0.16 + 0.84 * logSmooth(200, 6000, rig.dist / Math.max(1, f.radius));
      }
      u.orbit.update(u.ell, u.rel, a, w, h, dpr);
    }

    const t = toD2000(clock.t);
    const au = D / AU;
    for (const { b, lo, hi } of this.belts) {
      const a = opt.belts ? logSmooth(lo * 0.6, lo * 2.2, au) * (1 - logSmooth(hi, hi * 6, au)) : 0;
      b.points.visible = a > 0.01;
      b.u.uTime.value = t;
      b.u.uAlpha.value = a * 0.42;
      b.u.uPx.value = dpr;
      b.u.uSize.value = 1.15 * dpr;
      b.u.uSunRel.value.copy(sunRel);
    }
    const oa = opt.belts ? logSmooth(900, 9000, au) * (1 - logSmooth(1.2e5, 4e5, au)) : 0;
    this.oort.points.visible = oa > 0.01;
    this.oort.u.uAlpha.value = oa * 0.5;
    this.oort.u.uPx.value = dpr;
    this.oort.u.uSunRel.value.copy(sunRel);
  }

  /** Cuerpos que pueden proyectar sombra sobre `u`, en su marco local. */
  private eclipses(u: Unit, on: boolean) {
    const occ = u.view.occ;
    for (const o of occ) o.set(0, 0, 0, 0);
    u.view.u.uEcl.value = 0;
    if (!on) return;
    qt.copy(u.quat).invert();
    const list = u.parent ? [u.parent, ...u.parent.moons.filter((m) => m !== u).slice(0, 3)] : u.moons;
    let k = 0;
    for (const m of list) {
      if (k >= 4 || m.d.radius < 100) continue;
      v2.copy(m.obj.loc).sub(u.obj.loc);
      // Solo importan los que están entre el cuerpo y el Sol.
      const along = -v2.dot(v3.copy(u.obj.loc).normalize());
      if (along < 0) continue;
      const off = Math.sqrt(Math.max(0, v2.lengthSq() - along * along));
      if (off > (u.d.radius + m.d.radius) * 1.6 + along * 0.01) continue;
      v2.applyQuaternion(qt).multiplyScalar(1 / u.d.radius);
      occ[k++].set(v2.x, v2.y, v2.z, m.d.radius / u.d.radius);
      u.view.u.uEcl.value = 1;
    }
  }
  get(id: string): Obj | undefined {
    return this.byId.get(id)?.obj ?? this.objs.find((o) => o.id === id);
  }
}
