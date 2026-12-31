import { L, LANG, cap, twin } from './core/lang';
import { Vector3 } from 'three';
import type { Kind, Obj } from './core/types';
import { AU } from './core/units';
import type { Engine } from './engine';
import { hubbleName } from './data/galaxies';
import { STARS } from './data/stars';

export const KIND_NAME: Record<Kind, string> = {
  sol: L('Estrella', 'Star'), planeta: L('Planeta', 'Planet'), enano: L('Planeta enano', 'Dwarf planet'), luna: L('Luna', 'Moon'), cometa: L('Cometa', 'Comet'), sonda: L('Sonda espacial', 'Space probe'), cinturón: L('Cinturón', 'Belt'), estrella: L('Estrella', 'Star'), exoplaneta: L('Exoplaneta', 'Exoplanet'), 'agujero negro': L('Agujero negro', 'Black hole'),
  púlsar: L('Púlsar', 'Pulsar'), nebulosa: L('Nebulosa', 'Nebula'), cúmulo: L('Cúmulo de estrellas', 'Star cluster'), galaxia: L('Galaxia', 'Galaxy'), estructura: L('Estructura cósmica', 'Cosmic structure'), cosmos: L('Universo', 'Universe'), constelación: L('Constelación', 'Constellation'),
};
const SOLID = new Set<Kind>(['sol', 'planeta', 'enano', 'luna', 'cometa', 'estrella', 'exoplaneta', 'agujero negro', 'púlsar']);
const SOLAR = new Set<Kind>(['sol', 'planeta', 'enano', 'luna', 'cometa', 'sonda']);

/** Artículo que pide un nombre propio: «la Tierra», «el Sol», «Marte». */
function article(name: string): '' | 'el' | 'la' {
  if (/^(Tierra|Luna|Vía Láctea|Nebulosa|Galaxia|Estrella|Gran Nube|Pequeña Nube|Compañera)\b/.test(name)) return 'la';
  if (/^(Sol|Púlsar|Grupo|Cúmulo|Supercúmulo|Vacío|Universo|Gran Atractor|Cometa)\b/.test(name)) return 'el';
  return '';
}
const low = (n: string) => n.replace(/^(Las|Los) /, (x) => x.toLowerCase());
/** Nombre inglés dentro de una frase: «the Sun», «Mars», «the Crab Nebula». */
function inEnglish(n: string): string {
  if (/^(The|Observable|Companion|Donor|Central) /.test(n)) return n.startsWith('The ') ? `the ${n.slice(4)}` : `the ${n[0].toLowerCase()}${n.slice(1)}`;
  if (/^(Bode|Barnard)'s /.test(n)) return n;
  return /^(Sun|Moon|Great Attractor|Southern Pinwheel)$|(Nebula|Galaxy|Galaxies|Cluster|Cloud|Void|Supercluster|Pulsar|Group|Milky Way)$/.test(n) ? `the ${n}` : n;
}
/** «al Sol», «a la Tierra»; en inglés, «to the Sun», «to Earth». */
export const toName = (n: string) => (LANG === 'en' ? `to ${inEnglish(n)}` : article(n) === 'el' ? `al ${n}` : article(n) ? `a la ${n}` : `a ${low(n)}`);
export const ofName = (n: string) => (LANG === 'en' ? `of ${inEnglish(n)}` : article(n) === 'el' ? `del ${n}` : article(n) ? `de la ${n}` : `de ${low(n)}`);
/** En español se llega «a» un sitio; en inglés se llega «at». */
export const atName = (n: string) => (LANG === 'en' ? `at ${inEnglish(n)}` : toName(n));

export interface Entry {
  name: string;
  sub: string;
  /** Texto normalizado para buscar: sus nombres en los dos idiomas, separados por «|», y tras «||» todo lo demás. */
  key: string;
  /** Peso: los destinos con ficha propia van primero. */
  w: number;
  color: string;
  id?: string;
  /** Resolución diferida, para no crear miles de objetos por adelantado. */
  obj?: () => Obj | undefined;
}
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9α-ω+]+/g, ' ').trim();

const keyOf = (names: string[], rest = '') => `${names.map(norm).filter(Boolean).join(' | ')} || ${norm(rest)}`;

/** Colección de todo lo visitable: por identificador, por nombre y por lo que hay bajo el puntero. */
export class Atlas {
  private fixed: Obj[] = [];
  private list: Entry[] | null = null;
  constructor(private e: Engine) {}

  get(id: string): Obj | undefined {
    const { solar, cosmos, holes, nebulae, pulsars, systems, markers } = this.e;
    const near = solar.get(id);
    if (near || !this.e.ready) return near;
    if (id.startsWith('con-')) return this.e.sky.byId(id)?.obj;
    return holes.byId(id) ?? nebulae.byId(id) ?? pulsars.byId(id) ?? cosmos.byId(id) ?? markers.byId(id) ?? systems.byId(id);
  }

  /** Objetos con ficha propia más los cuerpos del sistema en que estamos. */
  candidates(): Set<Obj> {
    const { solar, cosmos, holes, nebulae, pulsars, systems, rig } = this.e;
    if (!this.fixed.length && this.e.ready) {
      this.fixed = [cosmos.mw.obj, ...[...cosmos.gals.values()].filter((g) => g.featured).map((g) => g.obj), ...cosmos.structures, cosmos.horizon, ...holes.objs(), ...nebulae.list.map((n) => n.obj), ...pulsars.featured, ...systems.featuredObjs()];
    }
    const out = [...solar.objs, ...this.fixed];
    systems.liveObjs(out);
    out.push(rig.focus);
    return new Set(out);
  }

  /** ¿Tapa `by` a un punto situado a `d` en la dirección `rel`? */
  private hides(by: Obj, rel: Vector3, d: number) {
    if (!SOLID.has(by.kind)) return false;
    this.e.rig.relObj(by, v2);
    const D = v2.length();
    if (d < D * 1.0000001) return false;
    const R = by.drawn ?? by.radius;
    const c = v2.dot(rel) / (D * d);
    return c > 0 && Math.acos(Math.min(1, c)) < Math.asin(Math.min(1, R / D)) * 0.98;
  }
  /** Visible ahora mismo: en pantalla, a la distancia adecuada y sin nada delante. */
  shown(o: Obj, rel: Vector3, forLabel: boolean): boolean {
    const { rig, solar, ctx } = this.e;
    const d = rel.length();
    if (o.visible === false) return false;
    const f = rig.focus;
    if (SOLAR.has(o.kind)) {
      if (!solar.scene.visible && o.kind !== 'sol') return false;
      if (o.kind === 'sonda' && f.kind !== 'sol' && f !== o) return false;
    }
    if (o !== f && o.kind !== 'luna' && o.label) {
      if (d > (o.label.max ?? Infinity) || d < (o.label.min ?? 0)) return false;
    }
    if (o !== f && !SOLAR.has(o.kind) && o.sys !== f.sys) {
      // De cerca de un mundo, el cielo queda limpio; con constelaciones encendidas se nombran las estrellas.
      const wide = rig.dist > 2500 * AU || rig.dist > f.radius * 1e4;
      if (!wide && !(forLabel && ctx.opt.constellations && o.kind === 'estrella')) return false;
      if (ctx.opt.deepsky === false && (o.kind === 'nebulosa' || o.kind === 'púlsar')) return false;
    }
    if (o !== f && this.hides(f, rel, d)) return false;
    const p = o.parent ? solar.get(o.parent) : undefined;
    if (p && p !== f && this.hides(p, rel, d)) return false;
    const fp = f.parent && f.parent !== o.id ? solar.get(f.parent) : undefined;
    return !(fp && fp !== p && this.hides(fp, rel, d));
  }

  /** Qué hay bajo un punto de la pantalla (px CSS). */
  pick(x: number, y: number, tol: number): Obj | null {
    const { rig, cssW: W, cssH: H, stars, cosmos, systems, markers, holes, ready } = this.e;
    let small: Obj | null = null;
    let sd = tol;
    let disc: Obj | null = null;
    let dd = Infinity;
    let soft: Obj | null = null;
    let sr = Infinity;
    for (const o of this.candidates()) {
      rig.relObj(o, v1);
      const d = v1.length();
      const z = rig.project(v1, W, H, pt);
      const R = o.drawn ?? o.radius;
      const inside = d < R;
      if ((z <= 0 && !inside) || o.kind === 'constelación') continue;
      if (!this.shown(o, v1, false)) continue;
      const r = (R / d) * rig.px;
      const away = Math.hypot(pt.x - x, pt.y - y);
      if (SOLID.has(o.kind) || o.kind === 'sonda') {
        if (r < tol * 1.6 ? away < sd : false) (sd = away), (small = o);
        else if (away < r * 1.02 && d < dd) (dd = d), (disc = o);
      } else if (o.kind !== 'estructura' && o.kind !== 'cosmos') {
        if (r < tol && away < sd) (sd = away), (small = o);
        else if (!inside && away < r * 0.8 && r < sr) (sr = r), (soft = o);
      }
    }
    if (small) return small;
    if (disc) return disc;
    if (!ready || holes.fade > 0.5) return soft;
    rig.ray(x, y, W, H, v1);
    const a = tol / rig.px;
    const m = markers.pick(v1, a);
    if (m) return m;
    if (stars.visible) {
      const i = stars.pick(v1, a);
      if (i >= 0) return systems.byStar(i);
    }
    return (cosmos.presence > 0.25 ? cosmos.pick(v1, a) : null) ?? soft;
  }

  // ————— Búsqueda —————
  private build(): Entry[] {
    const { cosmos, sky, systems, pulsars, markers } = this.e;
    const out: Entry[] = [];
    const seen = new Set<string>();
    const add = (o: Obj, w: number) => {
      if (seen.has(o.id)) return;
      seen.add(o.id);
      const host = o.parent ? this.get(o.parent)?.name : undefined;
      out.push({ id: o.id, name: o.name, sub: host && o.kind !== 'planeta' && o.kind !== 'enano' ? `${KIND_NAME[o.kind]}, ${host}` : KIND_NAME[o.kind], key: keyOf([o.name, twin(o.name)], o.alias), w, color: o.color });
    };
    for (const o of this.candidates()) if (o.kind !== 'constelación') add(o, 60 + (o.label?.prio ?? 40) * 0.4);
    for (const set of sky.sets.values()) {
      for (const c of set) {
        const own = c.culture.id === 'moderna';
        out.push({ name: c.name, sub: own ? L('Constelación', 'Constellation') : cap(c.culture.what), key: keyOf([c.name, c.other], `${c.native} ${c.said} constelacion constellation`), w: own ? 58 : c.culture.id === 'asterismos' ? 50 : 16, color: c.obj.color, id: c.id });
      }
    }
    const lead = new Set(systems.featuredObjs().map((o) => o.id));
    systems.meta.forEach((l, i) => {
      const m = l.split('|');
      if (!m[3] && !m[4]) return;
      const id = m[0] ? `hip-${m[0]}` : '';
      const name = systems.starName(i);
      if (!id || lead.has(id)) return;
      const c = systems.constellationName(m[6]);
      out.push({ name, sub: L(`Estrella en ${c}`, `Star in ${c}`), key: keyOf([name], `${m[4] ? `${m[4]} ${m[6]} ` : ''}${id.replace('-', ' ')} ${m[1] ? `hd ${m[1]}` : ''}`), w: m[3] ? 46 : 30, color: '#dfe7ff', obj: () => systems.byStar(i) });
    });
    const known = new Set(STARS.map((d) => d.exo));
    systems.exo.forEach((s, k) => {
      if (!known.has(s[0])) out.push({ name: s[0], sub: s[8].length === 1 ? L('Sistema con un planeta', 'System with one planet') : L(`Sistema con ${s[8].length} planetas`, `System with ${s[8].length} planets`), key: keyOf([s[0]]), w: 34 + s[8].length, color: '#ffd9a0', obj: () => systems.byExo(k) });
      for (const p of s[8]) out.push({ name: p[0], sub: L(`Exoplaneta, descubierto en ${p[7]}`, `Exoplanet, discovered in ${p[7]}`), key: keyOf([p[0]]), w: 28, color: '#7fe0b4', obj: () => (systems.byExo(k), this.get(p[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))) });
    });
    const drawn = new Set([...cosmos.gals.values()].filter((g) => g.featured).map((g) => g.idx));
    cosmos.meta.forEach((m, i) => {
      if (drawn.has(i)) return;
      const name = cosmos.catName(i);
      const cat = m[0].replace(/^([A-Z]+)0*(\d)/, '$1 $2');
      out.push({ name, sub: `${hubbleName(m[3])}${name !== cat ? `, ${cat}` : ''}`, key: keyOf([name, twin(name)], `${m[1]} ${cat} ${cat.replace(' ', '')} ${m[2]}`), w: m[1] || m[2] ? 38 : 20, color: '#b7c9ff', obj: () => cosmos.byIndex(i) });
    });
    pulsars.names.forEach(([n], i) => out.push({ name: `PSR ${n}`, sub: L('Púlsar', 'Pulsar'), key: keyOf([`psr ${n}`]), w: 12, color: '#d3a8ff', obj: () => pulsars.byIndex(i) }));
    markers.cnames.forEach((n, i) => out.push({ name: n.replace(/_/g, ' '), sub: L('Cúmulo abierto', 'Open cluster'), key: keyOf([n]), w: 14, color: '#9fd0ff', obj: () => markers.clusterAt(i) }));
    return out;
  }
  /** Rehace el índice de búsqueda: han llegado datos nuevos. */
  refresh() {
    this.list = null;
  }
  search(q: string, max = 40): Entry[] {
    const k = norm(q);
    if (!k) return [];
    if (!this.list || (this.e.ready && this.list.length < 5000)) this.list = this.build();
    const words = k.split(' ');
    const hits: [number, Entry][] = [];
    const names = new Set<string>();
    for (const e of this.list) {
      let ok = true;
      for (const w of words) if (!e.key.includes(w)) { ok = false; break; }
      if (!ok) continue;
      let s = e.key.includes(` ${k}`) ? 55 : 10;
      for (const own of e.key.split(' || ')[0].split(' | ')) s = Math.max(s, own === k ? 200 : own.startsWith(k) ? 90 - (own.length - k.length) * 0.7 : 0);
      hits.push([s + e.w, e]);
    }
    hits.sort((a, b) => b[0] - a[0]);
    const res: Entry[] = [];
    for (const [, e] of hits) {
      const u = `${e.name}|${e.sub.split(',')[0]}`;
      if (names.has(u)) continue;
      names.add(u);
      res.push(e);
      if (res.length >= max) break;
    }
    return res;
  }
  resolve(e: Entry): Obj | undefined {
    return e.obj ? e.obj() : e.id ? this.get(e.id) : undefined;
  }
}
const v1 = new Vector3();
const v2 = new Vector3();
const pt = { x: 0, y: 0 };
