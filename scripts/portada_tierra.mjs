/**
 * Genera las imágenes de la Tierra con las que se abre la portada (public/inicio): una cada dos horas y para tres
 * estaciones, con el mismo motor de la página. Hay que repetirlo si cambia el aspecto de la Tierra o su encuadre.
 *
 * Con el servidor local en marcha (npm run dev) y Playwright disponible:
 *   node scripts/portada_tierra.mjs [dirección] [hora inicial] [hora final]
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
const [url = 'http://127.0.0.1:5173/', from = '0', to = '22'] = process.argv.slice(2);
const SIDE = 1100;
// Días en que el Sol está a −20°, 0° y 20° de declinación.
const SEASONS = { sur: [0, 21], medio: [2, 20], norte: [4, 21] };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIDE, height: SIDE } });
await page.goto(`${url}?manual&calidad=alta`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__app?.sharp, null, { timeout: 60000 });
mkdirSync('public/inicio', { recursive: true });
await page.evaluate(() => {
  const e = window.__p;
  // Solo la Tierra: ni estrellas, ni Luna, ni órbitas.
  e.background = () => {};
  for (const u of e.solar.units) if (u.d.id !== 'tierra') (u.view.update = () => {}), (u.view.group.visible = false);
  for (const s of [e.sky, e.markers, e.systems, e.pulsars, e.streaks]) s.scene.visible = false;
  Object.assign(e.ctx.opt, { orbits: false, belts: false });
  e.clock.paused = true;
});
for (const [name, [month, day]] of Object.entries(SEASONS)) {
  for (let h = +from; h <= +to; h += 2) {
    const data = await page.evaluate(async ([month, day, h]) => {
      const e = window.__p;
      const n = (Date.UTC(2026, month, day) - Date.UTC(2026, 0, 1)) / 864e5 + 1;
      const b = (Math.PI * 2 * (n - 81)) / 365;
      const eot = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
      e.clock.set(Date.UTC(2026, month, day) + (h - eot) * 36e5);
      e.solar.tick();
      const home = e.solar.get('tierra');
      e.rig.place(home, e.rig.arrival(home, e.starDir(home)));
      Object.assign(e.rig.shift, { x: 0, y: 0 });
      Object.assign(e.rig.shiftGoal, { x: 0, y: 0 });
      e.post.fade = 1;
      let blob;
      for (let i = 0; i < 2; i++) {
        e.step(0.01);
        blob = new Promise((r) => e.canvas.toBlob(r, 'image/webp', 0.8));
      }
      const a = new Uint8Array(await (await blob).arrayBuffer());
      let s = '';
      for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768));
      return btoa(s);
    }, [month, day, h]);
    const buf = Buffer.from(data, 'base64');
    writeFileSync(`public/inicio/${name}-${h}.webp`, buf);
    console.log(`${name}-${h}`, `${Math.round(buf.length / 1024)} kB`);
  }
}
await browser.close();
