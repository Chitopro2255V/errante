import { L, LANG, setLang } from './core/lang';
import { Vector3 } from 'three';
import { Atlas, atName, ofName, toName } from './atlas';
import { LY, speed } from './core/units';
import type { Obj } from './core/types';
import { TOUR } from './data/tour';
import type { Engine } from './engine';
import { Pilot } from './pilot';
import { SkyMode } from './skymode';
import { about } from './ui/about';
import { h, icon, reduced, wide, type Icon } from './ui/dom';
import { Hud } from './ui/hud';
import { bindInput } from './ui/input';
import { Labels } from './ui/labels';
import { Layers } from './ui/layers';
import { Panel } from './ui/panel';
import { Ruler } from './ui/ruler';
import { Search } from './ui/search';
import { TimeBar } from './ui/time';
import { Tour } from './ui/tour';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const PLANETS = ['sol', 'mercurio', 'venus', 'tierra', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno'];
/** Teclas que mueven la nave. Se leen por posición, así valen en cualquier teclado. */
const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyF', 'KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ShiftLeft', 'ShiftRight']);
const THRUST = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const v = new Vector3();
const last = new Vector3();

/** Une el motor con la interfaz: qué pasa al tocar, viajar, buscar o recorrer. */
export class App {
  readonly atlas: Atlas;
  readonly labels: Labels;
  readonly panel: Panel;
  readonly tour = new Tour();
  readonly pilot: Pilot;
  readonly hud: Hud;
  readonly sky: SkyMode;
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
  /** Último momento en que la vista no estaba en negro, esperando. */
  private held = 0;
  /** La imagen de la portada sigue tapando la escena. `sharp`: la Tierra está completa; `rush`: alguien ya quiere moverse. */
  private veiled = false;
  private sharp = false;
  private rush = false;
  private afterFade: (() => void) | null = null;
  private tick = 0;
  private arrival: (() => void) | null = null;
  /** Soltar los mandos en cuanto la cámara esté colocada en su destino. */
  private takeoff = false;
  /** Fijar la cámara en el mirador de constelaciones, igual. */
  private docking = false;
  intro = true;

  constructor(private e: Engine) {
    this.atlas = new Atlas(e);
    this.labels = new Labels(e, this.atlas, $('#rotulos'));
    this.panel = new Panel(e, this.atlas);
    this.ruler = new Ruler(e);
    this.time = new TimeBar(e);
    this.search = new Search(this.atlas, () => e.ready);
    this.layers = new Layers(e.ctx.opt);
    this.pilot = new Pilot(e, this.atlas);
    this.hud = new Hud(e, this.pilot);
    this.sky = new SkyMode(e, this.atlas);
    const tool = (i: Icon, name: string, fn?: () => void, extra: Record<string, string> = {}) => h('button', { type: 'button', class: 'util', ...(fn ? { onclick: fn } : {}), ...extra }, icon(i), h('span', {}, name));
    const head = h('header', { id: 'cabecera' },
      h('button', { type: 'button', class: 'marca', title: L('Volver a la Tierra', 'Back to Earth'), onclick: () => this.go('tierra') }, 'Errante'),
      h('div', { class: 'utiles' },
        tool('buscar', L('Buscar', 'Search'), () => this.search.open(), { 'aria-keyshortcuts': '/' }), tool('volar', L('Volar', 'Fly'), () => this.fly(!this.flying), { id: 'volar', 'aria-keyshortcuts': 'v' }), tool('cielo', L('Constelaciones', 'Constellations'), () => this.heavens(), { id: 'constelaciones', 'aria-keyshortcuts': 'c' }), tool('capas', L('Qué se muestra', 'What to show'), undefined, { popovertarget: 'capas' }), tool('ruta', L('Recorrido', 'Tour'), () => this.startTour()), tool('ayuda', L('Ayuda', 'Help'), () => this.info.showModal()),
        // Se escribe en el idioma al que lleva, para quien no entienda el actual.
        h('button', { type: 'button', class: 'util otro-idioma', lang: LANG === 'es' ? 'en' : 'es', title: L('Switch to English', 'Cambiar a español'), 'aria-label': L('Switch to English', 'Cambiar a español'), onclick: () => setLang(LANG === 'es' ? 'en' : 'es') }, L('EN', 'ES'))));
    this.flight.append(this.flightText, h('button', { type: 'button', class: 'texto', onclick: () => e.rig.skip() }, L('Llegar ya', 'Arrive now')));
    $('#rotulos').append(this.hint);
    document.body.append(head, this.ruler.el, this.time.el, this.flight, this.hud.sight, this.hud.el, this.hud.stick, this.sky.dock.el, this.tour.el, this.panel.el, this.layers.el, this.search.el, this.sky.charts.el, this.info, this.toast, this.voice);

    this.panel.onTravel = (o) => this.travel(o);
    this.panel.onEnter = (o) => this.enter(o);
    this.panel.onChange = () => {
      if (!this.panel.open) (this.labels.selected = null), this.sky.clear();
      this.layout();
    };
    this.sky.onSelect = (o) => ((this.labels.selected = null), this.panel.show(o), this.panel.sync());
    this.sky.onChange = () => this.flyClass();
    this.sky.onBack = (o, d) => this.travel(o, d);
    this.sky.onNotice = (t) => this.notice(t);
    this.sky.room = () => (!this.panel.open ? [1, 1] : wide() ? [1 - this.panel.el.offsetWidth / innerWidth, 0.86] : [1, this.panel.tall ? 0.3 : 0.6]);
    e.onSky = () => this.atlas.refresh();
    this.panel.onNotice = (t) => this.notice(t);
    this.ruler.onMark = (m) => this.go(m.id, m.dist);
    this.search.onPick = (x) => {
      const o = this.atlas.resolve(x);
      if (o) this.travel(o);
    };
    this.search.onId = (id) => this.go(id);
    this.tour.onStop = (i) => this.stop(i);
    this.tour.onEnd = () => this.endTour();
    e.rig.onArrive = (o) => this.arrived(o);
    e.rig.drift = !reduced();
    e.onFrame = (dt) => this.frame(dt);
    e.onSteer = (dt) => (e.sky.open ? this.sky.steer(dt) : this.pilot.update(dt));
    e.streaks.enabled = !reduced();
    this.hud.onExit = () => this.fly(false);
    this.hud.onAhead = () => this.pilot.ahead && this.select(this.pilot.ahead);
    addEventListener('resize', () => this.layout());
    addEventListener('hashchange', () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id || id === e.rig.focus.id || id === e.sky.sel?.id) return;
      this.leaveIntro();
      if (id === 'cielo') void this.sky.show();
      else if (id.startsWith('con-')) void this.sky.find(id).then((c) => (c ? this.sky.show(c) : this.go(id)));
      else this.go(id);
    });
    // La portada es solo la Tierra y las estrellas.
    Object.assign(e.ctx.opt, { orbits: false, enlarge: false });
    this.pointer();
    document.addEventListener('keydown', (ev) => this.key(ev));
    document.addEventListener('keyup', (ev) => (this.pilot.keys.delete(ev.code), this.sky.keys.delete(ev.code)));
    addEventListener('blur', () => (this.pilot.keys.clear(), this.sky.keys.clear()));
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

  /** Entrada: la portada se ve desde el principio y la escena la releva cuando está lista; con un enlace directo se va a su destino. */
  async begin(loaded: Promise<unknown>) {
    const { e } = this;
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) {
      this.veiled = e.hidden = true;
      // Quien quiera moverse ya no espera a la Tierra completa; si la conexión falla, tampoco se queda parado.
      const hurry = () => {
        this.rush = true;
        setTimeout(() => (this.sharp = true), 5000);
      };
      for (const ev of ['pointerdown', 'wheel', 'keydown']) addEventListener(ev, hurry, { once: true, passive: true });
      await Promise.all([e.home, e.stars.first]);
      this.sharp = true;
      return;
    }
    e.post.fade = 0;
    this.fadeGoal = 0;
    this.leaveIntro();
    this.notice(L('Cargando…', 'Loading…'), 60);
    if (e.solar.get(id)) await Promise.race([e.solar.preload(id), new Promise((r) => setTimeout(r, 3000))]);
    else await loaded;
    this.notice('');
    const con = id.startsWith('con-') ? await this.sky.find(id) : undefined;
    const o = id && !con ? this.atlas.get(id) : undefined;
    if (con || id === 'cielo') {
      await this.sky.show(con);
      if (e.rig.flight) e.rig.flight.t = e.rig.flight.dur;
    } else if (o) {
      e.systems.prime(o);
      e.rig.place(o, e.rig.arrival(o, e.starDir(o)));
      this.panel.show(o);
    } else {
      this.panel.show(e.rig.focus);
      this.notice(L(`No hay ningún lugar llamado «${id}». Estás en la Tierra.`, `There is no place called “${id}”. You are at Earth.`));
    }
    this.fadeGoal = 1;
    e.ctx.tex.gentle = true;
    document.body.classList.add('lista');
  }
  /** La escena toma el relevo de la imagen, ya dibujada debajo y con la Tierra en la misma postura. */
  private unveil() {
    this.veiled = false;
    this.e.ctx.tex.gentle = true;
    this.e.rig.idle = 0;
    this.e.clock.release();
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
    this.notice(this.e.ready ? L('Ese lugar no está en el catálogo.', 'That place is not in the catalog.') : L('Los catálogos aún se están cargando. Prueba en unos segundos.', 'The catalogs are still loading. Try again in a few seconds.'));
  }
  /** Entra o sale del vuelo libre. */
  fly(on: boolean) {
    const { rig } = this.e;
    this.leaveIntro();
    if (on === this.flying || this.tour.active) return;
    if (on) {
      this.sky.leave();
      if (rig.flight) {
        // A mitad de un viaje: se termina antes de soltar los mandos.
        this.arrival = () => (this.takeoff = true);
        return rig.skip();
      }
      this.panel.hide();
      this.labels.selected = null;
      if (!this.pilot.start()) return;
      this.hud.start(matchMedia('(pointer: coarse)').matches);
      this.stage.focus({ preventScroll: true });
      this.voice.textContent = L('Vuelo libre', 'Free flight');
    } else {
      this.pilot.stop();
      this.panel.show(rig.focus);
      this.voice.textContent = L(`Fin del vuelo, cerca ${ofName(rig.focus.name)}`, `End of the flight, near ${atName(rig.focus.name).slice(3)}`);
      history.replaceState(null, '', `#${rig.focus.id}`);
    }
    this.flyClass();
    this.layout();
  }
  /** Viaja a un mirador dentro de una galaxia o una nebulosa y, al llegar, suelta los mandos. */
  enter(o: Obj) {
    if (o.kind === 'constelación') return void this.profile(o);
    if (!o.inside) return;
    this.travel(o, o.inside.dist, o.inside.dir);
    this.arrival = () => (this.takeoff = true);
  }
  /** ¿Se está pilotando? El mirador de constelaciones también suelta la cámara, pero sin mandos. */
  get flying() {
    return this.e.rig.free && !this.sky.open;
  }
  private flyClass() {
    const on = this.flying;
    document.body.classList.toggle('volando', on);
    document.body.classList.toggle('en-cielo', this.sky.open);
    $('#volar').setAttribute('aria-pressed', String(on));
    $('#constelaciones').setAttribute('aria-pressed', String(this.sky.open));
  }
  /** Abre o cierra el mirador de constelaciones. */
  private heavens() {
    if (this.sky.open) return this.sky.exit();
    if (this.tour.active) return;
    this.leaveIntro();
    this.panel.hide();
    this.arrival = null;
    this.takeoff = false;
    void this.sky.show();
  }
  travel(o: Obj, d?: number, dir?: Vector3) {
    const { rig, systems } = this.e;
    this.leaveIntro();
    if (o.kind === 'constelación') {
      const c = this.e.sky.byId(o.id);
      return void (c && this.sky.show(c));
    }
    this.sky.leave();
    this.labels.selected = null;
    this.takeoff = false;
    this.arrival = null;
    if (rig.free) this.pilot.stop(), this.flyClass(), rig.goal = rig.dist * 1.000001;
    if (o !== rig.focus || d || dir || rig.dist > o.radius * o.view * 3 || rig.within) {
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
        this.flightText.textContent = L(`Viajando ${toName(o.name)}`, `Traveling ${toName(o.name)}`);
      }
      this.voice.textContent = L(`Viajando ${toName(o.name)}`, `Traveling ${toName(o.name)}`);
    }
    if (!this.tour.active) this.panel.show(o);
    this.panel.sync();
    this.layout();
  }
  /** Mira una constelación desde un lado. */
  private async profile(o: Obj) {
    const c = this.e.sky.byId(o.id);
    if (!c) return;
    this.leaveIntro();
    this.labels.selected = null;
    this.arrival = null;
    this.takeoff = false;
    if (this.flying) this.pilot.stop(), this.flyClass();
    if (!this.tour.active) this.panel.show(o);
    await this.sky.aside(c);
    this.voice.textContent = L(`${o.name}, vista de lado`, `${o.name}, seen from the side`);
    this.panel.sync();
    this.layout();
    if (!this.e.rig.flight) this.arrived(o);
  }
  private arrived(o: Obj) {
    if (this.sky.open) {
      this.docking = true;
      return;
    }
    history.replaceState(null, '', `#${o.id}`);
    document.title = L(`${o.name} en Errante`, `${o.name} on Errante`);
    this.voice.textContent = L(`Has llegado ${toName(o.name)}`, `You have arrived ${atName(o.name)}`);
    this.panel.sync();
    if (this.tour.active) this.tour.arrive();
    this.arrival?.();
    this.arrival = null;
  }
  private select(o: Obj) {
    if (o.kind === 'constelación') {
      const c = this.e.sky.byId(o.id);
      return void (c && this.sky.select(c));
    }
    this.labels.selected = o;
    this.panel.show(o);
  }

  // ————— Recorrido —————
  private async startTour() {
    if (this.flying) this.fly(false);
    this.sky.leave();
    if (!this.e.ready) {
      this.notice(L('Preparando el recorrido…', 'Getting the tour ready…'), 30);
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
    if (o.kind === 'constelación') return void this.profile(o);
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
      return id ? this.atlas.get(id) ?? null : null;
    };
    const { stars, sky, systems, rig } = this.e;
    /** En el mirador: una estrella brillante si se acierta en ella, y si no, la constelación que hay debajo. */
    const above = (x: number, y: number, coarse: boolean): Obj | null => {
      const i = stars.pick(rig.ray(x, y, this.e.cssW, this.e.cssH, v), (coarse ? 16 : 9) / rig.px);
      if (i >= 0 && sky.mag(i) < 3.5 + 2.5 * Math.log10(1 / Math.min(1, rig.lens))) return systems.byStar(i);
      return this.sky.at(x, y, coarse)?.obj ?? null;
    };
    const at = (x: number, y: number, el: HTMLElement, coarse: boolean) => own(el) ?? (sky.open ? above(x, y, coarse) : this.atlas.pick(x, y, coarse ? 24 : 13));
    bindInput(this.e, this.stage, {
      tap: (x, y, el, c) => {
        if (this.intro || this.tour.active) return;
        const o = at(x, y, el, c);
        if (o) this.select(o);
        else if (this.panel.sheet || sky.open) this.panel.hide();
      },
      double: (x, y, el, c) => {
        if (this.intro || this.tour.active) return;
        const o = this.labels.selected ?? at(x, y, el, c);
        if (o && !(sky.open && o.kind === 'constelación')) this.travel(o);
      },
      hover: (x, y) => {
        if (this.intro) return;
        const o = sky.open ? above(x, y, false) : this.atlas.pick(x, y, 11);
        sky.hover = o?.kind === 'constelación' ? sky.byId(o.id) ?? null : null;
        this.stage.classList.toggle('toca', !!o);
        const named = o && document.querySelector(`.rotulo.visible[data-id="${CSS.escape(o.id)}"]`);
        const show = o && !named && o !== this.e.rig.focus;
        if (show) {
          this.hint.textContent = o.name;
          this.hint.style.transform = `translate(${x + 14}px,${y - 22}px)`;
        }
        this.hint.classList.toggle('visible', !!show);
      },
      leave: () => ((sky.hover = null), this.hint.classList.remove('visible'), this.stage.classList.remove('toca')),
      move: () => this.hint.classList.remove('visible'),
      gear: (d, pinch) => (sky.open ? this.sky.zoom(pinch ? d : d * 1.5) : this.pilot.shift(d)),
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
    if (!this.tour.active && THRUST.has(ev.code) && !this.flying && !ev.repeat) this.fly(true);
    if (this.sky.open && ev.code.startsWith('Arrow')) {
      ev.preventDefault();
      this.sky.keys.add(ev.code);
      return;
    }
    if (this.flying && MOVE.has(ev.code)) {
      ev.preventDefault();
      this.pilot.keys.add(ev.code);
      return;
    }
    const act: Record<string, () => void> = {
      '/': () => (this.leaveIntro(), this.search.open()), ',': () => this.time.nudge(-1), '.': () => this.time.nudge(1), '+': () => rig.zoom(-0.5), '=': () => rig.zoom(-0.5), '-': () => rig.zoom(0.5),
      o: () => this.layers.toggle('orbits'), n: () => this.layers.toggle('labels'), c: () => this.heavens(), h: () => document.body.classList.toggle('limpia'), '?': () => this.info.showModal(), v: () => this.fly(!this.flying),
      escape: () => (document.body.classList.contains('limpia') ? document.body.classList.remove('limpia') : this.tour.active ? this.tour.stop() : this.panel.open ? this.panel.hide() : this.sky.open ? this.sky.exit() : this.flying ? this.fly(false) : undefined),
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
    } else if (this.sky.open) {
      act['+'] = act['='] = () => this.sky.zoom(0.25);
      act['-'] = () => this.sky.zoom(-0.25);
    } else if (this.flying) {
      act['+'] = act['='] = () => this.pilot.shift(0.25);
      act['-'] = () => this.pilot.shift(-0.25);
      act.l = () => rig.level();
      if (!onButton) act[' '] = () => (this.pilot.cruise = !this.pilot.cruise);
      if (!onButton) act.enter = () => this.pilot.ahead && this.select(this.pilot.ahead);
    }
    if (!this.tour.active && /^[0-8]$/.test(k)) act[k] = () => this.go(PLANETS[+k]);
    if (act[k]) ev.preventDefault(), act[k]();
  }

  // ————— Disposición y cuadro a cuadro —————
  private layout() {
    const W = innerWidth;
    const g = this.e.rig.shiftGoal;
    const side = wide();
    g.x = g.y = 0;
    if (this.intro) side ? (g.x = 0.42) : (g.y = -0.42);
    else if (this.tour.active) side ? (g.x = innerHeight > 500 ? 0.2 : 0.4) : (g.y = 0.34);
    else if (this.panel.open) {
      if (side) (g.x = -this.panel.el.offsetWidth / W), (g.y = this.e.sky.open ? 0.1 : 0);
      else g.y = Math.min(0.62, (this.panel.tall ? 0.78 : 0.34));
    }
    document.body.classList.toggle('con-ficha', this.panel.open);
    document.body.style.setProperty('--ficha', this.panel.open && side ? `${this.panel.el.offsetWidth}px` : '0px');
    this.tick = 1;
    this.sky.refit();
  }
  notice(t: string, s = 4) {
    this.toast.textContent = t;
    this.toast.classList.toggle('visible', !!t);
    this.toastT = t ? s : 0;
  }
  private frame(dt: number) {
    const { rig, post } = this.e;
    if (this.takeoff && !rig.flight) (this.takeoff = false), this.fly(true);
    if (this.docking && !rig.flight) (this.docking = false), this.sky.open && this.sky.landed();
    if (this.veiled) {
      this.e.hidden = !(this.sharp || ((this.rush || !this.intro) && this.e.solar.homeReady));
      if (this.e.drawn > 2 && !this.e.ctx.warm.pending(0)) this.unveil();
    }
    const f = post.fade;
    // Tras un fundido, la vista no aparece hasta estar completa, con un límite.
    const now = performance.now();
    const black = f === 0 && this.fadeGoal === 1;
    if (!black) this.held = now;
    if (f !== this.fadeGoal && !(black && !this.e.complete && now - this.held < 2500)) {
      post.fade = this.fadeGoal > f ? Math.min(this.fadeGoal, f + dt / 0.5) : Math.max(this.fadeGoal, f - dt / 0.22);
      if (post.fade === 0 && this.afterFade) this.afterFade(), (this.afterFade = null), (this.fadeGoal = 1);
    }
    this.labels.enabled = !this.intro && !(rig.flight && this.tour.active);
    this.labels.update();
    this.panel.update(dt);
    if (!this.intro) this.ruler.update(dt), this.time.update();
    if (this.flying) this.hud.update(dt);
    if (this.sky.open) this.sky.dock.update(dt);
    this.tour.update(dt);
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.notice('');

    const flying = !!rig.flight && rig.flight.dur > 2.2 && !this.intro;
    this.flight.classList.toggle('visible', flying);
    if (flying && rig.flight) {
      rig.abs(v);
      const s = v.distanceTo(last) / Math.max(dt, 1e-3);
      last.copy(v);
      if (this.e.frame % 6 === 0) {
        this.flightText.textContent = this.sky.open ? L('De camino al mirador de constelaciones', 'On the way to the constellation viewpoint') : L(`Viajando ${toName(rig.flight.to.name)}, a ${speed(s)}`, `Traveling ${toName(rig.flight.to.name)} at ${speed(s)}`);
      }
    }
    if ((this.tick -= dt) <= 0 || this.e.frame % 40 === 0) {
      this.tick = 1;
      const boxes = this.intro ? [] : ['#cabecera .utiles', '#cabecera .marca', '#regla', '#tiempo', '#ficha.abierta', '#recorrido.visible', '#vuelo.visible', '#mando', '#palanca', '.mira-nombre', '.en-cielo #cielo'];
      this.labels.avoid = document.body.classList.contains('limpia') ? [] : boxes.map((s) => document.querySelector(s)?.getBoundingClientRect()).filter((r): r is DOMRect => !!r && r.width > 0);
      // El reloj solo importa donde algo se mueve a la vista.
      const k = rig.focus.kind;
      document.body.classList.toggle('sin-tiempo', rig.dist > 0.3 * LY || k === 'nebulosa' || k === 'galaxia' || k === 'púlsar');
    }
  }
}
