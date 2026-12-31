import { L, LANG, langUrl, remember, setLang, type Lang } from './core/lang';
import '@fontsource-variable/jost/wght.css';
import '@fontsource/spectral/latin-400.css';
import '@fontsource/spectral/latin-400-italic.css';
import '@fontsource/spectral/latin-500.css';
import './styles/main.css';
import { App } from './app';
import { Engine } from './engine';

/** Los enlaces de idioma funcionan también sin esto; aquí se recuerda la elección. */
function languages() {
  if (new URLSearchParams(location.search).get('lang') === 'en') remember('en');
  // El español queda escrito en la dirección, para que al compartirla llegue en español.
  if (location.href !== langUrl(LANG)) history.replaceState(null, '', langUrl(LANG));
  document.querySelector('#escena')!.setAttribute('aria-label', L('Vista del universo', 'View of the universe'));
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.idioma a')) {
    if (a.lang === LANG) a.setAttribute('aria-current', 'true');
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      setLang(a.lang as Lang);
    });
  }
}

function start() {
  try {
    sessionStorage.removeItem('errante-reintento');
  } catch {
    // Sin almacenamiento no hay nada que borrar.
  }
  languages();
  let engine: Engine;
  try {
    engine = new Engine(document.querySelector<HTMLCanvasElement>('#vista')!);
  } catch (err) {
    console.error(err);
    const p = document.querySelector('.portada-texto')!;
    p.classList.add('fallo');
    p.textContent = L('Tu navegador no pudo iniciar WebGL 2, que dibuja toda la escena. Actualízalo o activa la aceleración por hardware en sus ajustes y recarga la página.', 'Your browser could not start WebGL 2, which draws the whole scene. Update it or turn on hardware acceleration in its settings, then reload the page.');
    document.querySelector('.portada-botones')!.remove();
    return;
  }
  // La portada se pinta antes del primer cuadro de la escena, que puede ocupar al navegador unos segundos.
  const still = document.querySelector<HTMLImageElement>('#previa img')!;
  engine.clock.lag = Number(still.dataset.giro) || 0;
  const painted = Promise.race([still.src ? still.decode().catch(() => {}) : null, new Promise((r) => setTimeout(r, 1500))]).then(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r))));
  const home = engine.solar.get('tierra')!;
  engine.solar.tick();
  engine.rig.place(home, engine.rig.arrival(home, engine.starDir(home)));
  const app = new App(engine);
  const loaded = engine.load().catch((err: unknown) => {
    console.error(err);
    app.notice(L('No se pudieron cargar los catálogos de estrellas y galaxias. Revisa la conexión y recarga la página.', 'The star and galaxy catalogs could not be loaded. Check your connection and reload the page.'), 20);
  });
  if (!new URLSearchParams(location.search).has('manual')) void painted.then(() => engine.start());
  void app.begin(loaded);
  Object.assign(window, { __p: engine, __app: app });
  document.getElementById(document.documentElement.dataset.pulsado ?? '')?.click();
}
start();
