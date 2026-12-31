import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** El guion que elige la imagen con la que se abre la portada, tal como está en la página. */
const page = readFileSync('index.html', 'utf8');
const script = page.match(/<script id="previa-guion">([\s\S]*?)<\/script>/)?.[1] ?? '';

function open(at: number, W = 1440, H = 900, hash = '') {
  const img = { src: '', dataset: {} as Record<string, string>, style: {} as Record<string, string> };
  const root = { classList: { list: [] as string[], add(c: string) { this.list.push(c); } } };
  const wide = W >= 860 || (W >= 560 && H <= 500);
  const D = class extends Date { constructor() { super(at); } };
  new Function('document', 'Date', 'location', 'innerWidth', 'innerHeight', 'matchMedia', 'addEventListener', script)(
    { documentElement: root, querySelector: () => img }, D, { hash }, W, H, () => ({ matches: wide }), () => {});
  return { img, root };
}

describe('portada', () => {
  it('se ve sin esperar al programa', () => {
    expect(script).not.toBe('');
    const css = readFileSync('src/styles/main.css', 'utf8');
    // Ninguna regla puede dejar la portada a la espera de que el programa añada una clase.
    expect(css).not.toMatch(/\.inicio\.lista #portada/);
    expect(css).toMatch(/\.inicio #portada \{[^}]*opacity: 1/);
  });

  it('tiene una Tierra para cada hora y estación', () => {
    const seen = new Set<string>();
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 5.3 * 36e5) {
      const { img } = open(t);
      expect(existsSync(`public${img.src}`), img.src).toBe(true);
      // La escena corrige la diferencia girando: nunca más de una hora.
      expect(Math.abs(Number(img.dataset.giro))).toBeLessThanOrEqual(36e5 + 1);
      seen.add(img.src);
    }
    expect(seen.size).toBe(36);
  });

  it('coincide con el encuadre de la cámara', async () => {
    const { Rig } = await import('../src/core/rig');
    for (const [W, H] of [[1440, 900], [390, 844], [820, 1180], [844, 390], [320, 568]]) {
      const { img } = open(Date.UTC(2026, 5, 1), W, H);
      const rig = new Rig();
      rig.resize(W, H);
      const radius = rig.px * Math.tan(Math.asin(1 / 3.3));
      // En la imagen, el radio de la Tierra ocupa el 41.4 % del lado.
      expect(parseFloat(img.style.width) * 0.41419).toBeCloseTo(radius, 0);
      const wide = W >= 860 || (W >= 560 && H <= 500);
      expect(img.style.left).toBe(wide ? '71%' : '50%');
      expect(img.style.top).toBe(wide ? '50%' : '71%');
    }
  });

  it('no aparece en los enlaces directos', () => {
    expect(open(Date.UTC(2026, 5, 1), 1440, 900, '#saturno').root.classList.list).toContain('directo');
    expect(open(Date.UTC(2026, 5, 1)).root.classList.list).not.toContain('directo');
  });
});
