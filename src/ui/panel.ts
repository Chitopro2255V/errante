import { L, LANG, langUrl } from '../core/lang';
import type { Atlas } from '../atlas';
import { KIND_NAME, ofName, toName } from '../atlas';
import type { Obj } from '../core/types';
import type { Engine } from '../engine';
import { h, icon, wide, type Icon } from './dom';
import { sizeFigure } from './size';

/** Ficha del objeto seleccionado. Lateral en escritorio, hoja inferior en el teléfono. */
export class Panel {
  readonly el: HTMLElement;
  obj: Obj | null = null;
  open = false;
  onTravel?: (o: Obj) => void;
  onEnter?: (o: Obj) => void;
  onChange?: () => void;
  onNotice?: (t: string) => void;
  private title = h('h2', { id: 'ficha-titulo', tabindex: -1 });
  private kind = h('p', { class: 'ficha-clase' });
  private tag = h('p', { class: 'ficha-lema' });
  private go: HTMLButtonElement;
  private enter: HTMLButtonElement;
  private body = h('div', { class: 'ficha-texto' });
  private fig = h('div');
  private facts = h('dl');
  private note = h('p', { class: 'ficha-nota' });
  private rel = h('div', { class: 'ficha-cerca' });
  private scroll: HTMLElement;
  private dds: HTMLElement[] = [];
  private acc = 0;
  /** En el teléfono: hoja recogida o desplegada. */
  tall = false;

  constructor(private e: Engine, private atlas: Atlas) {
    this.go = h('button', { class: 'principal', type: 'button', onclick: () => this.obj && this.onTravel?.(this.obj) });
    this.enter = h('button', { class: 'secundario', type: 'button', onclick: () => this.obj && this.onEnter?.(this.obj) });
    const copy = h('button', { class: 'icono', type: 'button', 'aria-label': L('Copiar enlace a este lugar', 'Copy link to this place'), title: L('Copiar enlace', 'Copy link'), onclick: () => void this.copy() }, icon('enlace'));
    const close = h('button', { class: 'icono', type: 'button', 'aria-label': L('Cerrar la ficha', 'Close the details'), title: L('Cerrar', 'Close'), onclick: () => this.hide() }, icon('cerrar'));
    const grip = h('button', { class: 'asa', type: 'button', 'aria-label': L('Desplegar o recoger la ficha', 'Expand or collapse the details'), onclick: () => this.setTall(!this.tall) });
    this.scroll = h('div', { class: 'ficha-cuerpo' }, this.body, this.fig, this.facts, this.rel, this.note);
    this.el = h('aside', { id: 'ficha', 'aria-labelledby': 'ficha-titulo', inert: true },
      grip, h('header', {}, h('div', { class: 'ficha-botones' }, copy, close), this.title, this.kind, this.tag, h('div', { class: 'ficha-acciones' }, this.go, this.enter)), this.scroll);
    let y0 = 0;
    this.el.addEventListener('touchstart', (ev) => (y0 = ev.touches[0].clientY), { passive: true });
    this.el.addEventListener('touchend', (ev) => {
      const dy = ev.changedTouches[0].clientY - y0;
      if (!this.sheet || (ev.target as HTMLElement).closest('.ficha-cuerpo') && this.tall && this.scroll.scrollTop > 0) return;
      if (dy < -40) this.setTall(true);
      else if (dy > 40) this.tall ? this.setTall(false) : this.hide();
    }, { passive: true });
  }
  get sheet() {
    return !wide();
  }
  setTall(v: boolean) {
    this.tall = v;
    this.el.classList.toggle('alta', v);
    this.onChange?.();
  }
  private async copy() {
    if (!this.obj) return;
    const url = `${langUrl(LANG).replace(/#.*/, '')}#${this.obj.id}`;
    try {
      await navigator.clipboard.writeText(url);
      this.onNotice?.(L('Enlace copiado', 'Link copied'));
    } catch {
      this.onNotice?.(L(`Copia este enlace: ${url}`, `Copy this link: ${url}`));
    }
  }
  show(o: Obj) {
    const same = this.obj === o;
    this.obj = o;
    const i = o.info();
    const kind = KIND_NAME[o.kind];
    this.el.style.setProperty('--acento', o.color);
    this.title.textContent = o.name;
    this.title.classList.toggle('largo', o.name.length > 16);
    const host = o.parent && o.kind !== 'planeta' && o.kind !== 'enano' ? this.atlas.get(o.parent)?.name : '';
    this.kind.textContent = host ? `${kind} ${ofName(host)}` : kind;
    this.kind.hidden = i.tagline.toLowerCase().startsWith(kind.toLowerCase()) || (o.kind === 'constelación' && this.e.sky.byId(o.id)?.culture.id !== 'moderna');
    this.tag.textContent = i.tagline;
    this.body.replaceChildren(...i.body.map((t) => h('p', {}, t)));
    this.fig.replaceChildren(...[sizeFigure(o)].filter((x): x is HTMLElement => !!x));
    this.dds = [];
    this.facts.replaceChildren(...i.facts.map(([k, val]) => {
      const dd = h('dd', {}, val);
      this.dds.push(dd);
      return h('div', {}, h('dt', {}, k), dd);
    }));
    this.note.textContent = i.note ?? '';
    this.note.hidden = !i.note;
    const rel = (i.related ?? []).filter((id) => id !== o.id).map((id) => this.atlas.get(id)).filter((x): x is Obj => !!x);
    this.rel.replaceChildren();
    if (rel.length) {
      this.rel.append(h('h3', {}, L('Seguir desde aquí', 'Continue from here')), h('ul', {}, ...rel.map((r) => {
        const b = h('button', { type: 'button', onclick: () => this.onTravel?.(r) }, h('i', { style: `--c:${r.color}` }), r.name);
        return h('li', {}, b);
      })));
    }
    if (!same) this.scroll.scrollTop = 0;
    this.sync();
    if (!this.open) {
      this.open = true;
      this.el.inert = false;
      this.el.classList.add('abierta');
      this.onChange?.();
    }
  }
  private acts = '';
  /** Textos de los dos botones; vacío, sin botón. */
  private act(go: string, enter: string, i: Icon) {
    const k = `${go}|${enter}|${i}`;
    if (k === this.acts) return;
    this.acts = k;
    this.go.hidden = !go;
    this.go.textContent = go;
    this.enter.hidden = !enter;
    this.enter.replaceChildren(icon(i), enter);
  }
  /** El botón de viaje solo aparece si aún no estamos ahí. */
  sync() {
    const { rig } = this.e;
    if (this.obj?.kind === 'constelación') {
      const { sky } = this.e;
      const own = sky.sel?.obj === this.obj;
      const one = sky.byId(this.obj.id)?.stars.length === 1;
      this.act(own && sky.open ? '' : L('Verla en el cielo', 'See it in the sky'), one || (own && sky.aside) ? '' : L('Verla de lado', 'See it from the side'), 'cielo');
      return;
    }
    const o = this.obj;
    const here = o === rig.focus;
    const within = here && rig.within;
    const into = !o?.inside ? '' : o.kind === 'galaxia' ? L('Entrar en la galaxia', 'Enter the galaxy') : o.kind === 'cúmulo' ? L('Volar entre sus estrellas', 'Fly among its stars') : L('Entrar en la nebulosa', 'Enter the nebula');
    this.act(within ? (o!.kind === 'cúmulo' ? L('Verlo desde fuera', 'See it from outside') : L('Verla desde fuera', 'See it from outside')) : here || !o ? '' : L(`Viajar ${toName(o.name)}`, `Travel ${toName(o.name)}`), within ? '' : into, 'volar');
  }
  hide() {
    if (!this.open) return;
    this.open = false;
    this.el.inert = true;
    this.el.classList.remove('abierta', 'alta');
    this.tall = false;
    this.onChange?.();
  }
  /** Los datos que cambian con el tiempo se refrescan un par de veces por segundo. */
  update(dt: number) {
    if (!this.open || !this.obj || (this.acc += dt) < 0.5) return;
    this.acc = 0;
    this.sync();
    const f = this.obj.info().facts;
    f.forEach(([, val], i) => {
      if (this.dds[i] && this.dds[i].textContent !== val) this.dds[i].textContent = val;
    });
  }
}
