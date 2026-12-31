import { afterEach, describe, expect, it, vi } from 'vitest';

/** Carga módulos de nuevo como si la página estuviera en ese idioma. */
async function load<T>(lang: 'en' | 'es', get: () => Promise<T>): Promise<T> {
  vi.resetModules();
  vi.stubGlobal('document', { documentElement: { lang } });
  return get();
}
afterEach(() => (vi.unstubAllGlobals(), vi.resetModules()));

const texts = async () => ({
  solar: await import('../src/data/solar'), stars: await import('../src/data/stars'), galaxies: await import('../src/data/galaxies'), deep: await import('../src/data/deep'),
  andromeda: await import('../src/data/andromeda'), tour: await import('../src/data/tour'), skylore: await import('../src/data/skylore'),
});
/** Todas las cadenas de un árbol, con su ruta. */
function strings(x: unknown, path = '', out = new Map<string, string>(), seen = new Set<unknown>()) {
  if (typeof x === 'string') out.set(path, x);
  else if (x && typeof x === 'object' && !seen.has(x)) {
    seen.add(x);
    const entries = x instanceof Map ? [...x] : Object.entries(x);
    for (const [k, v] of entries) strings(v, `${path}/${String(k)}`, out, seen);
  }
  return out;
}
/** Campos internos que no se leen en pantalla. */
const inner = /\/(id|key|kind|mode|alias|exo|parent|tex|sys|related|culture|map|type|NEAR)(\/|$)/;
const SPANISH = /\b(el|los|las|del|una|que|con|para|desde|hasta|más|muy|años|está|entre|estrella|galaxia|planeta|nebulosa|cúmulo|veces|sin|sobre|como|días|hacia|hoy|cada)\b|\d a [−≈\d]/i;
const ENGLISH = /\b(the|of|and|with|from|its|light-years?|times|than|this|which|star|galaxy)\b/i;

describe('idiomas', () => {
  it('sin elegir nada, inglés', async () => {
    vi.resetModules();
    expect((await import('../src/core/lang')).LANG).toBe('en');
  });
  it('los mismos objetos en los dos, y ningún texto se queda en el otro idioma', async () => {
    const en = strings(await load('en', texts));
    const es = strings(await load('es', texts));
    expect([...en.keys()]).toEqual([...es.keys()]);
    expect(en.size).toBeGreaterThan(1500);
    const shown = (m: Map<string, string>, bad: RegExp, names: RegExp) => [...m].filter(([k, v]) => !inner.test(k) && bad.test(v.replace(names, ''))).map(([k, v]) => `${k}: ${v.slice(0, 90)}`);
    expect(shown(en, SPANISH, /\b(Las Campanas|La Silla|Hasta)\b/g)).toEqual([]);
    expect(shown(es, ENGLISH, /\b(Event Horizon Telescope|New Horizons|Voyager|Star Trek)\b/g)).toEqual([]);
  });
  it('unidades y cantidades en español', async () => {
    const u = await load('es', () => import('../src/core/units'));
    expect(u.dist(5.2 * u.AU)).toBe('5.2 ua');
    expect(u.dist(u.LY)).toBe('1 año luz');
    expect(u.dist(2.5e6 * u.LY)).toBe('2.5 millones de años luz');
    expect(u.big(4.6e9)).toBe('4,600 millones');
    expect(u.big(1e6)).toBe('1 millón');
    expect(u.speed(299_792.458)).toBe('1 vez la luz');
  });
  it('unidades y cantidades en inglés: un «billion» son mil millones', async () => {
    const u = await load('en', () => import('../src/core/units'));
    expect(u.dist(u.LY)).toBe('1 light-year');
    expect(u.big(1.5e12)).toBe('1.5 trillion');
    expect(u.speed(299_792.458)).toBe('the speed of light');
    expect(u.speed(3 * 299_792.458)).toBe('3 times the speed of light');
    expect(u.lightTime(u.LY)).toBe('1 year');
  });
  it('los nombres piden su artículo en cada idioma', async () => {
    const en = await load('en', () => import('../src/atlas'));
    expect(['Sun', 'Earth', 'Crab Nebula', 'Milky Way', 'The Pleiades', "Barnard's Star", 'Companion of Gaia BH1'].map(en.toName)).toEqual(['to the Sun', 'to Earth', 'to the Crab Nebula', 'to the Milky Way', 'to the Pleiades', "to Barnard's Star", 'to the companion of Gaia BH1']);
    expect(en.atName('Mars')).toBe('at Mars');
    const es = await load('es', () => import('../src/atlas'));
    expect(['Sol', 'Tierra', 'Marte', 'Vía Láctea', 'Las Pléyades'].map(es.toName)).toEqual(['al Sol', 'a la Tierra', 'a Marte', 'a la Vía Láctea', 'a las Pléyades']);
    expect(es.ofName('Sol')).toBe('del Sol');
  });
  it('cada nombre recuerda el del otro idioma, para el buscador', async () => {
    const get = async () => (await import('../src/data/solar'), await import('../src/core/lang'));
    expect((await load('en', get)).twin('Jupiter')).toBe('Júpiter');
    expect((await load('es', get)).twin('Tierra')).toBe('Earth');
  });
});
