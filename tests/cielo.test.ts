import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { radec } from '../src/core/frames';
import { CULTURES, LORE, NEAR, STORY } from '../src/data/skylore';
import { bestMonth, equatorial, whereSeen } from '../src/scene/sky';

interface Raw { id?: string; i?: string; n: string; e: string; s: number[]; f?: (string | number)[] }
const json = (f: string): Raw[] => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
const modern = json('constellations.json');
const sets = CULTURES.map((c) => ({ c, set: c.id === 'moderna' ? modern : json(`cielos/${c.id}.json`) }));
const N = readFileSync('public/data/stars.bin').length / 16;

describe('constelaciones', () => {
  it('las 88 oficiales tienen historia, y nada sobra', () => {
    expect(Object.keys(STORY).sort()).toEqual(modern.map((x) => x.id!).sort());
    expect(Object.keys(NEAR).filter((k) => !STORY[k])).toEqual([]);
  });
  it('cada tradición tiene las figuras que anuncia', () => {
    expect(sets.map(({ c, set }) => [c.id, set.length])).toEqual(CULTURES.map((c) => [c.id, c.count]));
  });
  it('todas tienen nombre en los dos idiomas', () => {
    expect(sets.flatMap(({ c, set }) => set.filter((x) => !x.n || !x.e || /[()]/.test(x.e) || x.e[0] !== x.e[0].toUpperCase()).map((x) => `${c.id}/${x.n}`))).toEqual([]);
  });
  it('los trazos unen estrellas del catálogo, de dos en dos', () => {
    const bad = sets.flatMap(({ c, set }) => set.filter((x) => !x.s.length || x.s.length % 2 || x.s.some((i) => !(i >= 0 && i < N))).map((x) => `${c.id}/${x.n}`));
    expect(bad).toEqual([]);
  });
  it('las claves no se repiten y sirven como enlace', () => {
    for (const { set } of sets) {
      const keys = set.map((x) => (x.id ?? x.i!).toLowerCase());
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys.filter((k) => !/^[a-z0-9]+$/.test(k))).toEqual([]);
    }
  });
  it('las notas de otras tradiciones apuntan a figuras que existen', () => {
    const all = new Set(sets.flatMap(({ c, set }) => set.map((x) => `${c.id}/${x.i}`)));
    expect(Object.keys(LORE).filter((k) => !all.has(k))).toEqual([]);
  });
  it('los dibujos existen y se anclan a tres estrellas distintas', () => {
    const figs = sets.flatMap(({ set }) => set.filter((x) => x.f).map((x) => x.f!));
    expect(figs.length).toBeGreaterThan(110);
    expect(figs.filter((f) => !existsSync(`public/textures/cielo/${f[0]}`)).map((f) => f[0])).toEqual([]);
    expect(figs.filter((f) => f.length !== 12 || new Set([f[5], f[8], f[11]]).size !== 3)).toEqual([]);
  });
});

describe('cuándo y desde dónde se ven', () => {
  it('ascensión recta y declinación de ida y vuelta', () => {
    for (const [ra, dec] of [[83.8, -5.4], [279.2, 38.8], [186.6, -63.1], [37.9, 89.2]]) {
      const e = equatorial(radec(ra, dec));
      expect(e.ra * 15).toBeCloseTo(ra, 3);
      expect(e.dec).toBeCloseTo(dec, 3);
    }
  });
  it('Orión en enero, Escorpión en julio, el Triángulo de verano en agosto', () => {
    expect(bestMonth(5.6)).toBe('January');
    expect(bestMonth(16.9)).toBe('July');
    expect(bestMonth(19.8)).toBe('August');
  });
  it('Orión se ve desde casi todas partes, la Osa Menor solo desde el norte y la Cruz desde el sur', () => {
    expect(whereSeen(5, 14)).toBe('From almost anywhere on Earth');
    expect(whereSeen(78, 9)).toMatch(/^North of \d+° (north|south)$/);
    expect(whereSeen(-60, 4)).toMatch(/^South of \d+° (north|south)$/);
  });
});
