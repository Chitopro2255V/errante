import { L, LOCALE } from '../core/lang';
import type { Engine } from '../engine';
import { h, icon } from './dom';

const RATES: [number, string][] = [
  [1, L('Tiempo real', 'Real time')], [60, L('1 minuto por segundo', '1 minute per second')], [600, L('10 minutos por segundo', '10 minutes per second')], [3600, L('1 hora por segundo', '1 hour per second')], [21600, L('6 horas por segundo', '6 hours per second')], [86400, L('1 día por segundo', '1 day per second')], [604800, L('1 semana por segundo', '1 week per second')], [2629800, L('1 mes por segundo', '1 month per second')], [31557600, L('1 año por segundo', '1 year per second')], [315576000, L('10 años por segundo', '10 years per second')],
];
const N = RATES.length - 1;
const full = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
const brief = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha y velocidad del tiempo. A la izquierda del centro, el tiempo retrocede. */
export class TimeBar {
  readonly el: HTMLElement;
  private date = h('span');
  private speed = h('output', { for: 'ritmo' });
  private play: HTMLButtonElement;
  private now: HTMLButtonElement;
  private range: HTMLInputElement;
  private last = '';
  private step = 0;
  constructor(private e: Engine) {
    const { clock } = e;
    const pick = h('input', { type: 'datetime-local', 'aria-label': L('Elegir fecha y hora', 'Choose date and time'), min: '1000-01-01T00:00', max: '2999-12-31T23:59', tabindex: -1 });
    pick.addEventListener('change', () => {
      const t = new Date(pick.value).getTime();
      if (Number.isFinite(t)) clock.set(t);
    });
    const dateBtn = h('button', { type: 'button', class: 'fecha', title: L('Elegir fecha y hora', 'Choose date and time'), onclick: () => {
      const d = clock.date;
      pick.value = `${String(d.getFullYear()).padStart(4, '0')}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      try { pick.showPicker(); } catch { pick.focus(); }
    } }, this.date);
    this.play = h('button', { type: 'button', class: 'icono', onclick: () => this.toggle() });
    this.now = h('button', { type: 'button', class: 'texto', onclick: () => { clock.now(); this.setStep(0); } }, L('Volver a ahora', 'Back to now'));
    this.range = h('input', { type: 'range', id: 'ritmo', min: -N, max: N, step: 1, value: 0, 'aria-label': L('Velocidad del tiempo', 'Speed of time') });
    this.range.addEventListener('input', () => this.setStep(+this.range.value));
    this.el = h('section', { id: 'tiempo', 'aria-label': L('Tiempo', 'Time') }, this.play, h('div', { class: 'tiempo-fecha' }, dateBtn, pick, this.now), h('div', { class: 'tiempo-ritmo' }, this.range, this.speed));
    this.setStep(0);
  }
  setStep(s: number) {
    this.step = Math.max(-N, Math.min(N, s));
    const [r, name] = RATES[Math.abs(this.step)];
    this.e.clock.rate = this.step < 0 ? -r : r;
    if (this.step !== 0) this.e.clock.paused = false;
    this.range.value = String(this.step);
    this.speed.textContent = this.step < 0 ? L(`${name}, hacia atrás`, `${name}, backwards`) : name;
    this.range.setAttribute('aria-valuetext', this.speed.textContent);
    this.sync();
  }
  nudge(d: number) {
    this.setStep(this.step + d);
  }
  toggle() {
    this.e.clock.paused = !this.e.clock.paused;
    this.sync();
  }
  private sync() {
    const p = this.e.clock.paused;
    this.play.replaceChildren(icon(p ? 'seguir' : 'pausa'));
    this.play.setAttribute('aria-label', p ? L('Reanudar el tiempo', 'Resume time') : L('Pausar el tiempo', 'Pause time'));
    this.play.title = p ? L('Reanudar', 'Resume') : L('Pausar', 'Pause');
  }
  update() {
    const { clock } = this.e;
    const t = (Math.abs(clock.rate) > 90000 ? day : innerWidth < 1180 ? brief : full).format(clock.date);
    if (t !== this.last) this.date.textContent = this.last = t;
    this.now.hidden = Math.abs(clock.t - Date.now()) < 90000 && this.step === 0;
  }
}
