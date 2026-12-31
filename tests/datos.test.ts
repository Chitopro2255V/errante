import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GLOBULARS, M31_NEBULAE, M31_STARS } from '../src/data/andromeda';
import { HOLES, NEBULAE, PULSARS } from '../src/data/deep';
import { GALAXIES, MILKY_WAY, STRUCTURES } from '../src/data/galaxies';
import { NEAR, STORY } from '../src/data/skylore';
import { BODIES, PROBES } from '../src/data/solar';
import { STARS } from '../src/data/stars';
import { TOUR } from '../src/data/tour';
import { MARKS } from '../src/ui/ruler';
import { GROUPS } from '../src/ui/search';

const read = (f: string) => readFileSync(`public/data/${f}`);
const lines = (f: string) => read(f).toString('utf8').split('\n').filter(Boolean);
const list = [...BODIES, ...PROBES, ...STARS, ...STARS.flatMap((s) => (s.companion ? [s.companion] : [])), ...GALAXIES, MILKY_WAY, ...STRUCTURES, ...HOLES, ...HOLES.flatMap((h) => (h.star ? [h.star] : [])), ...PULSARS, ...NEBULAE, ...GLOBULARS, ...M31_NEBULAE, ...M31_STARS, ...M31_STARS.flatMap((s) => (s.companion ? [s.companion] : []))];
const ids = new Set(['sol', 'universo-observable', ...list.map((o) => o.id), ...Object.keys(STORY).map((k) => `con-${k.toLowerCase()}`)]);

describe('fichas', () => {
  it('no repite identificadores', () => {
    const all = list.map((o) => o.id);
    expect(all.filter((x, i) => all.indexOf(x) !== i)).toEqual([]);
  });
  it('todos los enlaces llevan a un lugar que existe', () => {
    const bad = list.flatMap((o) => ('related' in o ? (o.related ?? []) : []).filter((r) => !ids.has(r)).map((r) => `${o.id} → ${r}`));
    expect(bad).toEqual([]);
  });
  it('recorrido, regla y buscador apuntan a lugares que existen', () => {
    const all = [...TOUR.map((s) => s.id), ...MARKS.map((m) => m.id), ...GROUPS.flatMap((g) => g[1]), ...Object.values(NEAR).flat()];
    expect(all.filter((x) => !ids.has(x))).toEqual([]);
  });
  it('cada ficha tiene lema y texto', () => {
    expect(list.filter((o) => !o.tagline || !(Array.isArray(o.body) ? o.body.join('') : o.body)).map((o) => o.id)).toEqual([]);
  });
});

describe('catálogos', () => {
  const stars = read('stars.bin');
  const n = stars.length / 16;
  it('las estrellas y sus nombres van a la par', () => {
    expect(n).toBe(109606);
    expect(lines('stars_meta.txt').length).toBe(n);
  });
  it('Sirio es la más brillante y está a 2.64 pársecs', () => {
    const d = Math.hypot(stars.readFloatLE(0), stars.readFloatLE(4), stars.readFloatLE(8));
    expect(lines('stars_meta.txt')[0]).toContain('Sirius');
    expect(d).toBeCloseTo(2.64, 1);
  });
  it('las estrellas destacadas están en el catálogo Hipparcos', () => {
    const hip = new Set(lines('stars_meta.txt').map((l) => +l.split('|')[0]));
    expect(STARS.filter((s) => s.hip && !hip.has(s.hip)).map((s) => s.id)).toEqual([]);
  });
  it('las galaxias destacadas están en OpenNGC, y Andrómeda a unos 0.78 Mpc', () => {
    const meta = lines('galaxies_meta.txt').map((l) => l.split('|')[0]);
    expect(GALAXIES.filter((g) => g.key && !meta.includes(g.key)).map((g) => g.id)).toEqual([]);
    const i = meta.indexOf('NGC0224');
    const b = read('galaxies.bin');
    const d = Math.hypot(b.readFloatLE(i * 12), b.readFloatLE(i * 12 + 4), b.readFloatLE(i * 12 + 8));
    expect(d).toBeGreaterThan(0.72);
    expect(d).toBeLessThan(0.82);
  });
  it('los sistemas con planetas conocidos existen y TRAPPIST-1 tiene siete', () => {
    const exo = JSON.parse(read('exoplanets.json').toString()) as [string, unknown, number, ...unknown[]][];
    const names = new Map(exo.map((s) => [s[0], s]));
    expect(STARS.filter((s) => s.exo && !names.has(s.exo)).map((s) => s.id)).toEqual([]);
    expect((names.get('TRAPPIST-1')![8 - 0] as unknown[] | undefined)?.length).toBe(7);
    expect(exo.every((s) => s[2] < n)).toBe(true);
  });
  it('las constelaciones son 88 y usan estrellas válidas', () => {
    const c = JSON.parse(read('constellations.json').toString()) as { s: number[] }[];
    expect(c.length).toBe(88);
    expect(c.every((x) => x.s.length % 2 === 0 && x.s.every((i) => i >= 0 && i < n))).toBe(true);
  });
});
