import { h, icon } from './dom';

const KEYS: [string, string][] = [
  ['Arrastrar', 'Girar alrededor del objeto'], ['Rueda o pellizco', 'Acercarse o alejarse'], ['Botón derecho, o dos dedos', 'Mirar alrededor sin moverse'], ['Clic', 'Ver la ficha'], ['Doble clic', 'Viajar'],
  ['/', 'Buscar'], ['Espacio', 'Pausar el tiempo'], [', y .', 'Tiempo más lento o más rápido'], ['+ y −', 'Acercar o alejar'], ['0 a 8', 'Sol y planetas'], ['O y N', 'Órbitas y nombres'], ['C', 'Mirador de constelaciones'], ['Esc', 'Cerrar'],
];
const FLY: [string, string][] = [
  ['V, o W A S D', 'Empezar a volar'], ['W y S', 'Avanzar y retroceder'], ['A y D', 'A los lados'], ['R y F', 'Subir y bajar'], ['Flechas, o arrastrar', 'Girar'], ['Q y E', 'Ladearse'], ['L', 'Nivelar el horizonte'],
  ['Mayús', 'Seis veces más rápido'], ['Rueda, + y −', 'Cambiar la potencia'], ['Espacio', 'Avanzar solo'], ['Intro', 'Ficha de lo que tienes delante'], ['Esc', 'Terminar el vuelo'],
];
const link = (t: string, u: string) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);

const table = (rows: [string, string][]) => h('dl', { class: 'teclas' }, ...rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

export function about(): HTMLDialogElement {
  const d = h('dialog', { id: 'acerca', 'aria-labelledby': 'acerca-titulo' },
    h('button', { class: 'icono', type: 'button', 'aria-label': 'Cerrar', onclick: () => d.close() }, icon('cerrar')),
    h('h2', { id: 'acerca-titulo' }, 'Cómo moverse y de dónde sale todo'),
    table(KEYS),
    h('h3', {}, 'Volar por libre'),
    h('p', {}, 'La velocidad se ajusta sola a lo que tengas cerca: despacio junto a una luna, millones de veces la luz entre galaxias. En el teléfono, usa la palanca de la izquierda y arrastra el cielo para girar.'),
    table(FLY),
    h('h3', {}, 'Constelaciones'),
    h('p', {}, 'El mirador se queda junto al Sol, desde donde las figuras se ven como en la Tierra. Arrastra para girar, acércate con la rueda y pulsa una para conocer su historia. «Verla de lado» enseña lo lejos que están sus estrellas unas de otras.'),
    h('h3', {}, 'Qué es real y qué no'),
    h('p', {}, 'Son reales, tomadas de catálogos: la posición de los planetas y sus lunas grandes en cada fecha, 109,606 estrellas con su distancia y color, 3,803 sistemas con planetas, 10,182 galaxias con su distancia, tamaño e inclinación, los púlsares y los cúmulos.'),
    h('p', {}, 'Son interpretaciones: la superficie de los exoplanetas, el detalle que aparece al acercarse mucho a un planeta, como los cráteres más pequeños, la forma del gas en las nebulosas, el detalle fino de brazos y polvo en las galaxias, y la red de filamentos más allá de las galaxias catalogadas. Cada ficha lo indica al final.'),
    h('p', {}, 'Los agujeros negros se dibujan siguiendo cada rayo de luz por el espacio curvo de Schwarzschild. Los planetas y las estrellas aparecen ampliados a lo lejos; puedes quitarlo en «Qué se muestra».'),
    h('h3', {}, 'Fuentes'),
    h('ul', { class: 'fuentes' },
      h('li', {}, 'Estrellas: ', link('HYG Database', 'https://github.com/astronexus/HYG-Database'), ' (Hipparcos, Yale, Gliese), CC BY-SA 4.0. En 206 estrellas brillantes sin distancia fiable, se estima por su tipo espectral'),
      h('li', {}, 'Galaxias: ', link('OpenNGC', 'https://github.com/mattiaverga/OpenNGC'), ', CC BY-SA 4.0'),
      h('li', {}, 'Exoplanetas: ', link('Open Exoplanet Catalogue', 'https://github.com/OpenExoplanetCatalogue/open_exoplanet_catalogue'), ', MIT'),
      h('li', {}, 'Constelaciones: ', link('Stellarium', 'https://github.com/Stellarium/stellarium'), ' y quienes documentaron cada tradición, CC BY-SA 4.0. Dibujos de las 88 oficiales: Johan Meuris, Free Art License'),
      h('li', {}, 'Púlsares: catálogo ATNF; cúmulos: catálogo UCC, CC BY 4.0'),
      h('li', {}, 'Cielo de fondo: ', link('ESA/Gaia/DPAC', 'https://www.esa.int/gaia'), ', CC BY-SA 3.0 IGO, con el color modificado'),
      h('li', {}, 'Tierra: NASA Visible Earth. Otros mundos: NASA/JPL/USGS y los mapas de ', link('Celestia', 'https://github.com/CelestiaProject/CelestiaContent'), ' (Björn Jónsson, Askaniy, FarGetaNik, ItzImcool, John van Vliet, Phil Stooke)'),
      h('li', {}, 'Efemérides: ', link('Astronomy Engine', 'https://github.com/cosinekitty/astronomy'), ', MIT. Brazos de la Vía Láctea: Reid y colaboradores, 2019'),
    ),
    h('p', { class: 'ficha-nota' }, 'La lista completa, con autores y licencias de cada mapa, está en ', h('a', { href: '/CREDITOS.md', target: '_blank' }, 'CREDITOS.md'), '.'));
  d.addEventListener('click', (e) => e.target === d && d.close());
  return d;
}
