import { L } from '../core/lang';
import { h, icon } from './dom';

const KEYS: [string, string][] = [
  [L('Arrastrar', 'Drag'), L('Girar alrededor del objeto', 'Orbit around the object')], [L('Rueda o pellizco', 'Wheel or pinch'), L('Acercarse o alejarse', 'Move closer or farther away')], [L('Botón derecho, o dos dedos', 'Right button, or two fingers'), L('Mirar alrededor sin moverse', 'Look around without moving')], [L('Clic', 'Click'), L('Ver la ficha', 'See its details')], [L('Doble clic', 'Double click'), L('Viajar', 'Travel there')],
  ['/', L('Buscar', 'Search')], [L('Espacio', 'Space'), L('Pausar el tiempo', 'Pause time')], [L(', y .', ', and .'), L('Tiempo más lento o más rápido', 'Slower or faster time')], [L('+ y −', '+ and −'), L('Acercar o alejar', 'Move closer or farther away')], [L('0 a 8', '0 to 8'), L('Sol y planetas', 'Sun and planets')], [L('O y N', 'O and N'), L('Órbitas y nombres', 'Orbits and names')], ['C', L('Mirador de constelaciones', 'Constellation viewpoint')], ['Esc', L('Cerrar', 'Close')],
];
const FLY: [string, string][] = [
  [L('V, o W A S D', 'V, or W A S D'), L('Empezar a volar', 'Start flying')], [L('W y S', 'W and S'), L('Avanzar y retroceder', 'Forward and backward')], [L('A y D', 'A and D'), L('A los lados', 'Sideways')], [L('R y F', 'R and F'), L('Subir y bajar', 'Up and down')], [L('Flechas, o arrastrar', 'Arrows, or drag'), L('Girar', 'Turn')], [L('Q y E', 'Q and E'), L('Ladearse', 'Roll')], ['L', L('Nivelar el horizonte', 'Level the horizon')],
  [L('Mayús', 'Shift'), L('Seis veces más rápido', 'Six times faster')], [L('Rueda, + y −', 'Wheel, + and −'), L('Cambiar la potencia', 'Change the power')], [L('Espacio', 'Space'), L('Avanzar solo', 'Keep moving forward')], [L('Intro', 'Enter'), L('Ficha de lo que tienes delante', 'Details of what is in front of you')], ['Esc', L('Terminar el vuelo', 'End the flight')],
];
/** En una pantalla táctil sobran las teclas. */
const TOUCH: [string, string][] = [
  [L('Arrastrar', 'Drag'), L('Girar alrededor del objeto', 'Orbit around the object')], [L('Pellizcar', 'Pinch'), L('Acercarse o alejarse', 'Move closer or farther away')], [L('Dos dedos', 'Two fingers'), L('Mirar alrededor sin moverse', 'Look around without moving')], [L('Tocar', 'Tap'), L('Ver la ficha', 'See its details')], [L('Tocar dos veces', 'Double tap'), L('Viajar', 'Travel there')],
  [L('Deslizar la ficha', 'Swipe the details'), L('Desplegarla, recogerla o cerrarla', 'Expand, collapse or close them')], [L('Regla de la izquierda', 'Ruler on the left'), L('Cambiar de escala', 'Change the scale')],
];
const touch = () => matchMedia('(hover: none) and (pointer: coarse)').matches;
const link = (t: string, u: string) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);

const table = (rows: [string, string][]) => h('dl', { class: 'teclas' }, ...rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

export function about(): HTMLDialogElement {
  const d = h('dialog', { id: 'acerca', 'aria-labelledby': 'acerca-titulo' },
    h('button', { class: 'icono', type: 'button', 'aria-label': L('Cerrar', 'Close'), onclick: () => d.close() }, icon('cerrar')),
    h('h2', { id: 'acerca-titulo' }, L('Cómo moverse y de dónde sale todo', 'How to get around, and where it all comes from')),
    table(touch() ? TOUCH : KEYS),
    h('h3', {}, L('Volar por libre', 'Flying freely')),
    h('p', {}, L('La velocidad se ajusta sola a lo que tengas cerca: despacio junto a una luna, millones de veces la luz entre galaxias. En el teléfono, usa la palanca de la izquierda y arrastra el cielo para girar.', 'Speed adjusts itself to whatever is near you: slow beside a moon, millions of times the speed of light between galaxies. On a phone, use the stick on the left and drag the sky to turn.')),
    touch() ? null : table(FLY),
    h('h3', {}, L('Constelaciones', 'Constellations')),
    h('p', {}, touch()
      ? L('El mirador se queda junto al Sol, desde donde las figuras se ven como en la Tierra. Arrastra para girar, pellizca para acercarte y toca una para conocer su historia. «Verla de lado» enseña lo lejos que están sus estrellas unas de otras.', 'The viewpoint stays next to the Sun, where the figures look just as they do from Earth. Drag to turn, pinch to zoom in and tap one to learn its story. “See it from the side” shows how far apart its stars are.')
      : L('El mirador se queda junto al Sol, desde donde las figuras se ven como en la Tierra. Arrastra para girar, acércate con la rueda y pulsa una para conocer su historia. «Verla de lado» enseña lo lejos que están sus estrellas unas de otras.', 'The viewpoint stays next to the Sun, where the figures look just as they do from Earth. Drag to turn, zoom in with the wheel and click one to learn its story. “See it from the side” shows how far apart its stars are.')),
    h('h3', {}, L('Qué es real y qué no', 'What is real and what is not')),
    h('p', {}, L('Son reales, tomadas de catálogos: la posición de los planetas y sus lunas grandes en cada fecha, 109,606 estrellas con su distancia y color, 3,803 sistemas con planetas, 10,182 galaxias con su distancia, tamaño e inclinación, los púlsares y los cúmulos.', 'These are real, taken from catalogs: the position of the planets and their large moons on any date, 109,606 stars with their distance and color, 3,803 systems with planets, 10,182 galaxies with their distance, size and tilt, the pulsars and the clusters.')),
    h('p', {}, L('Son interpretaciones: la superficie de los exoplanetas, el detalle que aparece al acercarse mucho a un planeta, como los cráteres más pequeños, la forma del gas en las nebulosas, el detalle fino de brazos y polvo en las galaxias, y la red de filamentos más allá de las galaxias catalogadas. Cada ficha lo indica al final.', 'These are interpretations: the surface of the exoplanets, the detail that appears when you get very close to a planet, such as its smallest craters, the shape of the gas in the nebulae, the fine detail of arms and dust in the galaxies, and the web of filaments beyond the cataloged galaxies. Each object\'s details say so at the end.')),
    h('p', {}, L('Los agujeros negros se dibujan siguiendo cada rayo de luz por el espacio curvo de Schwarzschild. Los planetas y las estrellas aparecen ampliados a lo lejos; puedes quitarlo en «Qué se muestra».', 'Black holes are drawn by following every ray of light through curved Schwarzschild space. Planets and stars appear enlarged from a distance; you can turn that off in “What to show.”')),
    h('h3', {}, L('Fuentes', 'Sources')),
    h('ul', { class: 'fuentes' },
      h('li', {}, L('Estrellas: ', 'Stars: '), link('HYG Database', 'https://github.com/astronexus/HYG-Database'), L(' (Hipparcos, Yale, Gliese), CC BY-SA 4.0. En 206 estrellas brillantes sin distancia fiable, se estima por su tipo espectral', ' (Hipparcos, Yale, Gliese), CC BY-SA 4.0. For 206 bright stars with no reliable distance, it is estimated from their spectral type')),
      h('li', {}, L('Galaxias: ', 'Galaxies: '), link('OpenNGC', 'https://github.com/mattiaverga/OpenNGC'), ', CC BY-SA 4.0'),
      h('li', {}, L('Exoplanetas: ', 'Exoplanets: '), link('Open Exoplanet Catalogue', 'https://github.com/OpenExoplanetCatalogue/open_exoplanet_catalogue'), ', MIT'),
      h('li', {}, L('Constelaciones: ', 'Constellations: '), link('Stellarium', 'https://github.com/Stellarium/stellarium'), L(' y quienes documentaron cada tradición, CC BY-SA 4.0. Dibujos de las 88 oficiales: Johan Meuris, Free Art License', ' and the people who documented each tradition, CC BY-SA 4.0. Drawings of the official 88: Johan Meuris, Free Art License')),
      h('li', {}, L('Púlsares: catálogo ATNF; cúmulos: catálogo UCC, CC BY 4.0', 'Pulsars: ATNF catalog; clusters: UCC catalog, CC BY 4.0')),
      h('li', {}, L('Cielo de fondo: ', 'Background sky: '), link('ESA/Gaia/DPAC', 'https://www.esa.int/gaia'), L(', CC BY-SA 3.0 IGO, con el color modificado', ', CC BY-SA 3.0 IGO, with modified color')),
      h('li', {}, L('Tierra: NASA Visible Earth. Otros mundos: NASA/JPL/USGS y los mapas de ', 'Earth: NASA Visible Earth. Other worlds: NASA/JPL/USGS and the maps from '), link('Celestia', 'https://github.com/CelestiaProject/CelestiaContent'), ' (Björn Jónsson, Askaniy, FarGetaNik, ItzImcool, John van Vliet, Phil Stooke)'),
      h('li', {}, L('Efemérides: ', 'Ephemerides: '), link('Astronomy Engine', 'https://github.com/cosinekitty/astronomy'), L(', MIT. Brazos de la Vía Láctea: Reid y colaboradores, 2019', ', MIT. Arms of the Milky Way: Reid et al., 2019')),
    ),
    h('p', { class: 'ficha-nota' }, L('La lista completa, con autores y licencias de cada mapa, está en ', 'The full list, with the authors and licenses of every map, is in '), h('a', { href: L('/CREDITOS.md', '/CREDITS.md'), target: '_blank' }, L('CREDITOS.md', 'CREDITS.md')), '.'));
  d.addEventListener('click', (e) => e.target === d && d.close());
  return d;
}
