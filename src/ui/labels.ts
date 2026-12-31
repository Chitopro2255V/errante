import { Vector3 } from 'three';
import type { Atlas } from '../atlas';
import type { Obj } from '../core/types';
import { LY, PC, clamp } from '../core/units';
import type { Engine } from '../engine';

interface Slot { el: HTMLElement; key: string | null; on: boolean }
interface Cand { key: string; text: string; color: string; x: number; y: number; r: number; prio: number; con: boolean }
const v = new Vector3();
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
      this.pool.push({ el, key: null, on: false });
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
    const { rig, cssW: W, cssH: H, ctx, stars } = this.e;
    const max = W < 700 ? 14 : 30;
    const list: Cand[] = [];
    if (this.enabled && ctx.opt.labels) {
      for (const o of this.atlas.candidates()) {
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
        list.push({ key: o.id, text: o.name, color: o.color, x: pt.x, y: pt.y, r: wide ? 0 : Math.min(r, 60), prio: (o.label?.prio ?? 40) + (was ? 6 : 0) + (o === rig.focus ? 40 : 0) + clamp(Math.log10(r + 0.01) * 4, -8, 10), con: wide });
      }
      if (ctx.opt.constellations) {
        rig.abs(v);
        if (v.length() < 60 * PC && rig.dist < 30 * LY) {
          stars.names.forEach((c, i) => {
            if (rig.project(v.copy(c.c), W, H, pt) <= 0 || pt.x < 0 || pt.x > W || pt.y < 0 || pt.y > H) return;
            list.push({ key: `con-${i}`, text: c.n, color: '#8fb0e8', x: pt.x, y: pt.y, r: 0, prio: 35 + (this.shown.has(`con-${i}`) ? 5 : 0), con: true });
          });
        }
      }
    }
    list.sort((a, b) => b.prio - a.prio);
    const boxes: [number, number, number, number][] = this.avoid.map((b) => [b.left - 6, b.top - 4, b.right + 6, b.bottom + 4]);
    const keep = new Set<string>();
    let n = 0;
    for (const c of list) {
      if (n >= max) break;
      const w = this.width(c.text);
      let x = c.con ? c.x - w / 2 : c.x + c.r + 9;
      // Si no cabe a la derecha del objeto, pasa a su izquierda.
      if (!c.con && x + w > W - 6) x = c.x - c.r - 9 - w;
      const y = c.y - 9;
      const box: [number, number, number, number] = [x - 5, y - 2, x + w + 5, y + 20];
      if (x < 6 || x + w > W - 6 || boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      boxes.push(box);
      if (!c.con && c.r < 40) boxes.push([c.x - Math.max(3, c.r), c.y - Math.max(3, c.r), c.x + Math.max(3, c.r), c.y + Math.max(3, c.r)]);
      n++;
      keep.add(c.key);
      let s = this.shown.get(c.key);
      if (!s) {
        s = this.pool.find((p) => !p.key);
        if (!s) continue;
        s.key = c.key;
        s.el.textContent = c.text;
        s.el.dataset.id = c.key;
        s.el.classList.toggle('amplio', c.con);
        this.shown.set(c.key, s);
      }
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
