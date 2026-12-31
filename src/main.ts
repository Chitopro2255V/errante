import '@fontsource-variable/jost/wght.css';
import '@fontsource/spectral/latin-400.css';
import '@fontsource/spectral/latin-400-italic.css';
import '@fontsource/spectral/latin-500.css';
import './styles/main.css';
import { App } from './app';
import { Engine } from './engine';

function start() {
  let engine: Engine;
  try {
    engine = new Engine(document.querySelector<HTMLCanvasElement>('#vista')!);
  } catch (err) {
    console.error(err);
    const p = document.querySelector('.portada-texto')!;
    p.textContent = 'Tu navegador no pudo iniciar WebGL 2, que dibuja toda la escena. Actualízalo o activa la aceleración por hardware en sus ajustes y recarga la página.';
    document.querySelector('.portada-botones')!.remove();
    document.body.classList.add('lista');
    return;
  }
  const home = engine.solar.get('tierra')!;
  engine.solar.tick();
  engine.rig.place(home, engine.rig.arrival(home, engine.starDir(home)));
  const app = new App(engine);
  const loaded = engine.load().catch((err: unknown) => {
    console.error(err);
    app.notice('No se pudieron cargar los catálogos de estrellas y galaxias. Revisa la conexión y recarga la página.', 20);
  });
  if (!new URLSearchParams(location.search).has('manual')) engine.start();
  void app.begin(loaded);
  Object.assign(window, { __p: engine, __app: app });
}
start();
