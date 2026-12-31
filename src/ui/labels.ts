import { L } from '../core/lang';
import { Vector3 } from 'three';
import type { Atlas } from '../atlas';
import type { Kind, Obj } from '../core/types';
import { LY, PC, clamp, dist } from '../core/units';
import type { Engine } from '../engine';
import type { Con } from '../scene/sky';

interface Slot { el: HTMLElement; key: string | null; on: boolean; left: boolean; text: string }
interface Cand { key: string; text: string; color: string; x: number; y: number; r: number; prio: number; con: boolean }
const v = new Vector3();
const put2 = new Vector3();
/** Lo que también se nombra en el mirador de constelaciones. */
const FAR = new Set<Kind>(['nebulosa', 'galaxia', 'cúmulo']);
const pt = { x: 0, y: 0 };

/** Nombres sobre la escena: se reparten por prioridad y nunca se pisan. */
export class Labels {
  private pool: Slot[] = [];
  private shown = new Map<string, Slot>();
  private widths = new Map<string, number>();
  private measure = document.createElement('canvas').getContext('2d')!;
  readonly ring: HTMLElement;
  selected: Obj | null = null;
  enabled = true;
  /** Zonas de la pantalla ocupadas por la interfaz. */
  avoid: DOMRect[] = [];

  constructor(private e: Engine, private atlas: Atlas, host: HTMLElement) {
    for (let i = 0; i < 40; i++) {
      const el = document.createElement('div');
      el.className = 'rotulo';
      host.append(el);
      this.pool.push({ el, key: null, on: false, left: false, text: '' });
    }
    this.ring = document.createElement('div');
    this.ring.className = 'reticula';
    host.append(this.ring);
  }
  private width(t: string) {
    let w = this.widths.get(t);
    if (w === undefined) {
      this.measure.font = '500 13px "Jost Variable", sans-serif';
      this.widths.set(t, (w = this.measure.measureText(t).width));
    }
    return w;
  }
  update() {
    const { rig, cssW: W, cssH: H, ctx, sky } = this.e;
    const max = W < 700 ? 14 : 30;
    const list: Cand[] = [];
    if (this.enabled && ctx.opt.labels) {
      if (sky.open) this.heavens(list);
      if (sky.aside) this.profile(list);
      for (const o of this.atlas.candidates()) {
        // En el mirador solo se añade lo que hay más allá de las estrellas; de lado, nada.
        if (sky.open ? !FAR.has(o.kind) : sky.aside || o.kind === 'constelación') continue;
        rig.relObj(o, v);
        const d = v.length();
        const z = rig.project(v, W, H, pt);
        if (z <= 0 || pt.x < -40 || pt.x > W + 10 || pt.y < 0 || pt.y > H) continue;
        // La sombra de un agujero negro se ve 2.6 veces mayor que su horizonte, y el disco, más.
        const r = ((o.drawn ?? o.radius) / d) * rig.px * (o.kind === 'agujero negro' ? 5 : 1);
        const wide = o.kind === 'estructura' || o.kind === 'cosmos';
        if (!wide && r > Math.min(W, H) * (o.kind === 'nebulosa' || o.kind === 'galaxia' ? 0.32 : 0.2)) continue;
        if (!this.atlas.shown(o, v, true)) continue;
        const was = this.shown.has(o.id);
        list.push({ key: o.id, text: o.name, color: o.color, x: pt.x, y: pt.y, r: wide ? 0 : Math.min(r, 60), prio: (sky.open ? -45 : 0) + (o.label?.prio ?? 40) + (was ? 6 : 0) + (o === rig.focus ? 40 : 0) + clamp(Math.log10(r + 0.01) * 4, -8, 10), con: wide });
      }
      if (ctx.opt.constellations && !sky.open && !sky.aside) {
        rig.abs(v);
        if (v.length() < 60 * PC && rig.dist < 30 * LY) {
          for (const c of sky.cons) {
            if (rig.project(v.copy(c.dir), W, H, pt) <= 0 || pt.x < 0 || pt.x > W || pt.y < 0 || pt.y > H) continue;
            list.push({ key: c.id, text: c.name, color: c.obj.color, x: pt.x, y: pt.y, r: 0, prio: 35 + (this.shown.has(c.id) ? 5 : 0), con: true });
          }
        }
      }
    }
    list.sort((a, b) => b.prio - a.prio);
    const boxes: [number, number, number, number][] = this.avoid.map((b) => [b.left - 6, b.top - 4, b.right + 6, b.bottom + 4]);
    const keep = new Set<string>();
    let n = 0;
    let side = false;
    for (const c of list) {
      if (n >= max) break;
      const w = this.width(c.text);
      const y = c.y - 9;
      let x = 0;
      let box: [number, number, number, number] | null = null;
      // Si a la derecha del objeto no cabe, prueba a su izquierda; el lado que ya tenía va primero.
      const old = this.shown.get(c.key)?.left ?? false;
      for (const left of c.con ? [false] : [old, !old]) {
        x = c.con ? c.x - w / 2 : left ? c.x - c.r - 9 - w : c.x + c.r + 9;
        const b1: [number, number, number, number] = [x - 5, y - 2, x + w + 5, y + 20];
        if (x < 6 || x + w > W - 6 || boxes.some((b) => b1[0] < b[2] && b1[2] > b[0] && b1[1] < b[3] && b1[3] > b[1])) continue;
        box = b1;
        side = left;
        break;
      }
      if (!box) continue;
      boxes.push(box);
      if (!c.con && c.r < 40) boxes.push([c.x - Math.max(3, c.r), c.y - Math.max(3, c.r), c.x + Math.max(3, c.r), c.y + Math.max(3, c.r)]);
      n++;
      keep.add(c.key);
      let s = this.shown.get(c.key);
      if (!s) {
        s = this.pool.find((p) => !p.key);
        if (!s) continue;
        s.key = c.key;
        s.el.dataset.id = c.key;
        s.el.classList.toggle('amplio', c.con);
        this.shown.set(c.key, s);
      }
      if (s.text !== c.text) s.el.textContent = s.text = c.text;
      s.left = side;
      s.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      if (!s.on) (s.on = true), s.el.classList.add('visible');
    }
    for (const [k, s] of this.shown) {
      if (keep.has(k)) continue;
      if (s.on) {
        s.on = false;
        s.el.classList.remove('visible');
        // El hueco se libera cuando termina el fundido.
        setTimeout(() => {
          if (!s.on && s.key === k) (s.key = null), this.shown.delete(k);
        }, 260);
      }
    }
    this.reticle(W, H);
  }
  /** Estrellas con nombre propio que se ven bien desde la Tierra: índice, magnitud y nombre. */
  private bright: { i: number; m: number; id: string; name: string }[] = [];
  private named(i: number) {
    const { systems, sky } = this.e;
    const o = systems.byStar(i);
    return { i, m: sky.mag(i), id: o.id, name: o.name };
  }
  /** Nombres del mirador: constelaciones y sus estrellas brillantes. */
  private heavens(list: Cand[]) {
    const { rig, cssW: W, cssH: H, sky, stars, systems } = this.e;
    if (!this.bright.length) for (let i = 0; i < Math.min(400, stars.count); i++) if (systems.meta[i].split('|')[3] && sky.mag(i) < 2.7) this.bright.push(this.named(i));
    const on = (x: Vector3) => rig.project(x, W, H, pt) > 0 && pt.x > 0 && pt.x < W && pt.y > 0 && pt.y < H;
    const cx = (W / 2) * (1 + rig.shift.x);
    const cy = (H / 2) * (1 - rig.shift.y);
    for (const c of sky.cons) {
      // El nombre de la elegida ya está en su ficha.
      if (c === sky.sel || !on(v.copy(c.dir))) continue;
      const mid = Math.hypot(pt.x - cx, pt.y - cy) / Math.hypot(W, H);
      const px = c.size * rig.px;
      // Las figuras que en pantalla son un punto se quedan sin nombre hasta acercarse.
      if (px < 14 && sky.cons.length > 90) continue;
      list.push({ key: c.id, text: c.name, color: c.obj.color, x: pt.x, y: pt.y, r: 0, prio: 62 + Math.min(20, px * 0.06) - mid * 26 + (this.shown.has(c.id) ? 6 : 0) + (c === sky.hover ? 40 : 0), con: true });
    }
    const seen = new Set<string>();
    const star = (s: { i: number; m: number; id: string; name: string }, prio: number) => {
      if (seen.has(s.id) || !on(sky.star(s.i, v))) return;
      seen.add(s.id);
      list.push({ key: s.id, text: s.name, color: '#dfe7ff', x: pt.x, y: pt.y, r: 0, prio: prio - s.m * 5 + (this.shown.has(s.id) ? 4 : 0), con: false });
    };
    if (sky.sel) for (const s of this.members(sky.sel)) star(s, 84);
    for (const s of this.bright) star(s, 58);
  }
  private of: Con | null = null;
  private inSel: { i: number; m: number; id: string; name: string }[] = [];
  /** Estrellas de una constelación que tienen nombre propio. */
  private members(c: Con) {
    if (this.of !== c) (this.of = c), (this.inSel = c.stars.filter((i) => this.e.systems.meta[i].split('|')[3]).slice(0, 14).map((i) => this.named(i)));
    return this.inSel;
  }
  /** Vista lateral: el Sol y cada estrella con su distancia. */
  private profile(list: Cand[]) {
    const { rig, cssW: W, cssH: H, sky } = this.e;
    if (sky.show < 0.3) return;
    const put = (id: string, text: string, prio: number) => {
      const z = rig.project(v, W, H, pt);
      if (z > 0) list.push({ key: id, text, color: '#ffe9c4', x: pt.x, y: pt.y, r: 8, prio, con: false });
    };
    put2.set(0, 0, 0);
    rig.rel(put2, null, v);
    put('sol', L('El Sol', 'The Sun'), 120);
    const c = sky.sel!;
    const many = new Set(this.members(c).map((s) => s.i));
    for (const i of c.stars) {
      const s = many.has(i) ? this.inSel.find((x) => x.i === i)! : null;
      if (!s && c.stars.length > 14) continue;
      sky.star(i, put2).multiplyScalar(PC);
      const d = put2.length();
      rig.rel(put2, null, v);
      const it = s ?? this.named(i);
      put(it.id, `${it.name}, ${dist(d)}`, 90 - it.m * 4 + (this.shown.has(it.id) ? 5 : 0));
    }
  }
  private reticle(W: number, H: number) {
    const o = this.selected;
    let on = false;
    if (o && o !== this.e.rig.focus) {
      this.e.rig.relObj(o, v);
      const d = v.length();
      if (this.e.rig.project(v, W, H, pt) > 0) {
        const r = clamp(((o.drawn ?? o.radius) / d) * this.e.rig.px + 8, 15, H * 0.4);
        this.ring.style.transform = `translate(${pt.x.toFixed(1)}px,${pt.y.toFixed(1)}px)`;
        this.ring.style.setProperty('--r', `${r.toFixed(1)}px`);
        this.ring.style.setProperty('--c', o.color);
        on = true;
      }
    }
    this.ring.classList.toggle('visible', on);
  }
}
