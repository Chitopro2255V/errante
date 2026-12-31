import { Vector3 } from 'three';
import { Atlas, toName, type Entry } from './atlas';
import { AU, LY, big, num } from './core/units';
import type { Obj } from './core/types';
import { TOUR } from './data/tour';
import type { Engine } from './engine';
import { about } from './ui/about';
import { h, icon, reduced, type Icon } from './ui/dom';
import { bindInput } from './ui/input';
import { Labels } from './ui/labels';
import { Layers } from './ui/layers';
import { Panel } from './ui/panel';
import { Ruler } from './ui/ruler';
import { Search } from './ui/search';
import { TimeBar } from './ui/time';
import { Tour } from './ui/tour';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const C = 299_792.458;
const PLANETS = ['sol', 'mercurio', 'venus', 'tierra', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno'];
const v = new Vector3();
const last = new Vector3();

/** Une el motor con la interfaz: qué pasa al tocar, viajar, buscar o recorrer. */
export class App {
  readonly atlas: Atlas;
  readonly labels: Labels;
  readonly panel: Panel;
  readonly tour = new Tour();
  private ruler: Ruler;
  private time: TimeBar;
  private search: Search;
  private layers: Layers;
  private info = about();
  private stage = $('#escena');
  private hint = h('div', { class: 'rotulo flotante', 'aria-hidden': 'true' });
  private voice = h('p', { class: 'oculto', role: 'status', 'aria-live': 'polite' });
  private toast = h('p', { id: 'aviso', role: 'status' });
  private flight = h('p', { id: 'vuelo' });
  private flightText = h('span');
  private toastT = 0;
  private fadeGoal = 1;
  private afterFade: (() => void) | null = null;
  private tick = 0;
  private arrival: (() => void) | null = null;
  intro = true;

  constructor(private e: Engine) {
    this.atlas = new Atlas(e);
    this.labels = new Labels(e, this.atlas, $('#rotulos'));
    this.panel = new Panel(e, this.atlas);
    this.ruler = new Ruler(e);
    this.time = new TimeBar(e);
    this.search = new Search(this.atlas, () => e.ready);
    this.layers = new Layers(e.ctx.opt);
    const tool = (i: Icon, name: string, fn?: () => void, extra: Record<string, string> = {}) => h('button', { type: 'button', class: 'util', ...(fn ? { onclick: fn } : {}), ...extra }, icon(i), h('span', {}, name));
    const head = h('header', { id: 'cabecera' },
      h('button', { type: 'button', class: 'marca', title: 'Volver a la Tierra', onclick: () => this.go('tierra') }, 'Paralaje'),
      h('div', { class: 'utiles' },
        tool('buscar', 'Buscar', () => this.search.open(), { 'aria-keyshortcuts': '/' }), tool('capas', 'Qué se muestra', undefined, { popovertarget: 'capas' }), tool('ruta', 'Recorrido', () => this.startTour()), tool('ayuda', 'Ayuda y fuentes', () => this.info.showModal())));
    this.flight.append(this.flightText, h('button', { type: 'button', class: 'texto', onclick: () => e.rig.skip() }, 'Llegar ya'));
    $('#rotulos').append(this.hint);
    document.body.append(head, this.ruler.el, this.time.el, this.flight, this.tour.el, this.panel.el, this.layers.el, this.search.el, this.info, this.toast, this.voice);

    this.panel.onTravel = (o) => this.travel(o);
    this.panel.onChange = () => (this.panel.open || (this.labels.selected = null), this.layout());
    this.panel.onNotice = (t) => this.notice(t);
    this.ruler.onMark = (m) => this.go(m.id, m.dist);
    this.search.onPick = (x) => this.pick(x);
    this.search.onId = (id) => this.go(id);
    this.tour.onStop = (i) => this.stop(i);
    this.tour.onEnd = () => this.endTour();
    e.rig.onArrive = (o) => this.arrived(o);
    e.rig.drift = !reduced();
    e.onFrame = (dt) => this.frame(dt);
    addEventListener('resize', () => this.layout());
    addEventListener('hashchange', () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (id && id !== e.rig.focus.id) this.leaveIntro(), this.go(id);
    });
    // La portada es solo la Tierra y las estrellas.
    Object.assign(e.ctx.opt, { orbits: false, enlarge: false });
    this.pointer();
    document.addEventListener('keydown', (ev) => this.key(ev));
    $('#explorar').addEventListener('click', () => {
      this.leaveIntro();
      this.panel.show(e.rig.focus);
      this.stage.focus({ preventScroll: true });
    });
    $('#recorrer').addEventListener('click', () => this.startTour());
    this.layout();
    e.rig.shift.x = e.rig.shiftGoal.x;
    e.rig.shift.y = e.rig.shiftGoal.y;
  }

  /** Entrada: la Tierra aparece desde el negro; con un enlace directo se va a su destino. */
  async begin(loaded: Promise<unknown>) {
    const { e } = this;
    const id = decodeURIComponent(location.hash.slice(1));
    e.post.fade = 0;
    this.fadeGoal = 0;
    if (id && !e.solar.get(id)) {
      this.leaveIntro();
      this.notice('Cargando los catálogos…', 60);
      await loaded;
      this.notice('');
    } else await Promise.race([e.solar.preload(), new Promise((r) => setTimeout(r, 6000))]);
    const o = id ? this.atlas.get(id) : undefined;
    if (o) {
      this.leaveIntro();
      e.systems.prime(o);
      e.rig.place(o, e.rig.arrival(o, e.starDir(o)));
      this.panel.show(o);
    } else if (id) {
      this.leaveIntro();
      this.panel.show(e.rig.focus);
      this.notice(`No hay ningún lugar llamado «${id}». Estás en la Tierra.`);
    }
    this.fadeGoal = 1;
    document.body.classList.add('lista');
  }
  private leaveIntro() {
    if (!this.intro) return;
    this.intro = false;
    Object.assign(this.e.ctx.opt, { orbits: true, enlarge: true });
    document.body.classList.remove('inicio');
    $('#portada').inert = true;
    this.layout();
  }

  // ————— Navegación —————
  go(id: string, d?: number) {
    const o = this.atlas.get(id);
    if (o) return this.travel(o, d);
    this.notice(this.e.ready ? 'Ese lugar no está en el catálogo.' : 'Los catálogos aún se están cargando. Prueba en unos segundos.');
  }
  travel(o: Obj, d?: number, dir?: Vector3) {
    const { rig, systems } = this.e;
    this.leaveIntro();
    this.labels.selected = null;
    if (o !== rig.focus || d || dir || rig.dist > o.radius * o.view * 3) {
      systems.prime(o);
      const star = this.e.starDir(o);
      if (reduced()) {
        this.fadeGoal = 0;
        this.afterFade = () => {
          rig.place(o, dir ?? rig.arrival(o, star), d ?? o.radius * o.view);
          this.arrived(o);
        };
      } else {
        rig.flyTo(o, { star, dist: d, dir });
        rig.abs(last);
        this.flightText.textContent = `Viajando ${toName(o.name)}`;
      }
      this.voice.textContent = `Viajando ${toName(o.name)}`;
    }
    if (!this.tour.active) this.panel.show(o);
    this.panel.sync();
    this.layout();
  }
  private arrived(o: Obj) {
    history.replaceState(null, '', `#${o.id}`);
    document.title = `${o.name} en Paralaje`;
    this.voice.textContent = `Has llegado ${toName(o.name)}`;
    this.panel.sync();
    if (this.tour.active) this.tour.arrive();
    this.arrival?.();
    this.arrival = null;
  }
  private select(o: Obj) {
    this.labels.selected = o;
    this.panel.show(o);
  }
  private pick(x: Entry) {
    if (x.con !== undefined) {
      const c = this.e.stars.names[x.con];
      this.layers.toggle('constellations', true);
      this.travel(this.e.solar.sunObj, 1500 * AU, c.c.clone().negate());
      this.panel.hide();
      this.arrival = () => this.notice(`${c.n}, vista desde el Sol`, 5);
      return;
    }
    const o = this.atlas.resolve(x);
    if (o) this.travel(o);
  }

  // ————— Recorrido —————
  private async startTour() {
    if (!this.e.ready) {
      this.notice('Preparando el recorrido…', 30);
      while (!this.e.ready) await new Promise((r) => setTimeout(r, 120));
      this.notice('');
    }
    this.leaveIntro();
    this.panel.hide();
    this.e.clock.now();
    document.body.classList.add('en-recorrido');
    this.tour.start();
    this.layout();
  }
  private stop(i: number) {
    const s = TOUR[i];
    const o = this.atlas.get(s.id);
    if (!o) return;
    this.time.setStep(s.rate ?? 0);
    const { rig } = this.e;
    if (o === rig.focus && !rig.flight && Math.abs(Math.log(rig.dist / (s.dist ?? o.radius * o.view))) < 0.4) return this.tour.arrive();
    this.travel(o, s.dist ?? o.radius * o.view);
  }
  private endTour() {
    document.body.classList.remove('en-recorrido');
    this.time.setStep(0);
    this.layout();
    this.panel.show(this.e.rig.focus);
  }

  // ————— Entrada —————
  private pointer() {
    const own = (el: HTMLElement) => {
      const id = el.closest<HTMLElement>('[data-id]')?.dataset.id;
      return id && !id.startsWith('con-') ? this.atlas.get(id) ?? null : null;
    };
    const at = (x: number, y: number, el: HTMLElement, coarse: boolean) => own(el) ?? this.atlas.pick(x, y, coarse ? 24 : 13);
    bindInput(this.e, this.stage, {
      tap: (x, y, el, c) => {
        if (this.intro || this.tour.active) return;
        const o = at(x, y, el, c);
        if (o) this.select(o);
        else if (this.panel.sheet) this.panel.hide();
      },
      double: (x, y, el, c) => {
        if (this.intro || this.tour.active) return;
        const o = this.labels.selected ?? at(x, y, el, c);
        if (o) this.travel(o);
      },
      hover: (x, y) => {
        if (this.intro) return;
        const o = this.atlas.pick(x, y, 11);
        this.stage.classList.toggle('toca', !!o);
        const named = o && document.querySelector(`.rotulo.visible[data-id="${CSS.escape(o.id)}"]`);
        const show = o && !named && o !== this.e.rig.focus;
        if (show) {
          this.hint.textContent = o.name;
          this.hint.style.transform = `translate(${x + 14}px,${y - 22}px)`;
        }
        this.hint.classList.toggle('visible', !!show);
      },
      leave: () => (this.hint.classList.remove('visible'), this.stage.classList.remove('toca')),
      move: () => this.hint.classList.remove('visible'),
    });
  }
  private key(ev: KeyboardEvent) {
    const t = ev.target as HTMLElement;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      this.leaveIntro();
      return this.search.open();
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    const { rig } = this.e;
    const onButton = t.tagName === 'BUTTON';
    const k = ev.key.toLowerCase();
    if (this.intro && k !== '/') return;
    const act: Record<string, () => void> = {
      '/': () => (this.leaveIntro(), this.search.open()), ',': () => this.time.nudge(-1), '.': () => this.time.nudge(1), '+': () => rig.zoom(-0.5), '=': () => rig.zoom(-0.5), '-': () => rig.zoom(0.5),
      o: () => this.layers.toggle('orbits'), n: () => this.layers.toggle('labels'), c: () => this.layers.toggle('constellations'), h: () => document.body.classList.toggle('limpia'), '?': () => this.info.showModal(),
      escape: () => (document.body.classList.contains('limpia') ? document.body.classList.remove('limpia') : this.tour.active ? this.tour.stop() : this.panel.hide()),
    };
    if (!onButton) {
      act[' '] = () => this.time.toggle();
      act.enter = () => this.labels.selected && this.travel(this.labels.selected);
      act.arrowleft = () => rig.drag(28, 0);
      act.arrowright = () => rig.drag(-28, 0);
      act.arrowup = () => rig.drag(0, 28);
      act.arrowdown = () => rig.drag(0, -28);
    }
    if (this.tour.active) {
      act.arrowright = () => this.tour.go(this.tour.i + 1);
      act.arrowleft = () => this.tour.go(this.tour.i - 1);
    } else if (/^[0-8]$/.test(k)) act[k] = () => this.go(PLANETS[+k]);
    if (act[k]) ev.preventDefault(), act[k]();
  }

  // ————— Disposición y cuadro a cuadro —————
  private layout() {
    const W = innerWidth;
    const g = this.e.rig.shiftGoal;
    const wide = W >= 860;
    g.x = g.y = 0;
    if (this.intro) wide ? (g.x = 0.42) : (g.y = -0.42);
    else if (this.tour.active) wide ? (g.x = 0.2) : (g.y = 0.34);
    else if (this.panel.open) {
      if (wide) g.x = -this.panel.el.offsetWidth / W;
      else g.y = Math.min(0.62, (this.panel.tall ? 0.78 : 0.34));
    }
    document.body.style.setProperty('--ficha', this.panel.open && wide ? `${this.panel.el.offsetWidth}px` : '0px');
    this.tick = 1;
  }
  notice(t: string, s = 4) {
    this.toast.textContent = t;
    this.toast.classList.toggle('visible', !!t);
    this.toastT = t ? s : 0;
  }
  private frame(dt: number) {
    const { rig, post } = this.e;
    const f = post.fade;
    if (f !== this.fadeGoal) {
      post.fade = this.fadeGoal > f ? Math.min(this.fadeGoal, f + dt / (this.intro ? 1.6 : 0.5)) : Math.max(this.fadeGoal, f - dt / 0.22);
      if (post.fade === 0 && this.afterFade) this.afterFade(), (this.afterFade = null), (this.fadeGoal = 1);
    }
    this.labels.enabled = !this.intro && !(rig.flight && this.tour.active);
    this.labels.update();
    this.panel.update(dt);
    if (!this.intro) this.ruler.update(dt), this.time.update();
    this.tour.update(dt);
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.notice('');

    const flying = !!rig.flight && rig.flight.dur > 2.2 && !this.intro;
    this.flight.classList.toggle('visible', flying);
    if (flying && rig.flight) {
      rig.abs(v);
      const s = v.distanceTo(last) / Math.max(dt, 1e-3);
      last.copy(v);
      if (this.e.frame % 6 === 0) {
        const c = s / C;
        this.flightText.textContent = `Viajando ${toName(rig.flight.to.name)}, ${c > 1.5 ? `a ${big(Math.round(c), 2)} de veces la velocidad de la luz`.replace(/(\d) de veces/, '$1 veces') : `a ${num(s, 2)} km/s`}`;
      }
    }
    if ((this.tick -= dt) <= 0 || this.e.frame % 40 === 0) {
      this.tick = 1;
      const boxes = this.intro ? [] : ['#cabecera .utiles', '#cabecera .marca', '#regla', '#tiempo', '#ficha.abierta', '#recorrido.visible', '#vuelo.visible'];
      this.labels.avoid = document.body.classList.contains('limpia') ? [] : boxes.map((s) => document.querySelector(s)?.getBoundingClientRect()).filter((r): r is DOMRect => !!r && r.width > 0);
      // El reloj solo importa donde algo se mueve a la vista.
      const k = rig.focus.kind;
      document.body.classList.toggle('con-ficha', this.panel.open);
      document.body.classList.toggle('sin-tiempo', rig.dist > 0.3 * LY || k === 'nebulosa' || k === 'galaxia' || k === 'púlsar');
    }
  }
}
