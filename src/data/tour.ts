import { AU } from '../core/units';

export interface Stop { id: string; title: string; text: string; dist?: number; /** Paso del control de tiempo durante la parada. */ rate?: number }
/** Guion del recorrido, de casa al horizonte. */
export const TOUR: Stop[] = [
  { id: 'tierra', title: 'La Tierra', rate: 2, text: 'Todas las personas de las que has oído hablar vivieron aquí. La atmósfera, esa línea azul del borde, es en proporción tan fina como la piel de una manzana. Las luces del lado oscuro somos nosotros.' },
  { id: 'luna', title: 'La Luna', text: 'Está a poco más de un segundo luz. En ese hueco caben, casi justos, todos los demás planetas en fila. Es lo más lejos que ha llegado una persona.' },
  { id: 'sol', dist: 5.2 * AU, rate: 6, title: 'Los mundos rocosos', text: 'El Sol reúne el 99.86 % de la masa del sistema solar. Los planetas están donde se encuentran de verdad en esta fecha, y el tiempo corre a una semana por segundo. Aquí se dibujan ampliados: a escala real serían invisibles.' },
  { id: 'jupiter', rate: 2, title: 'Júpiter', text: 'Pesa más del doble que todos los demás planetas juntos. La Gran Mancha Roja es una tormenta más ancha que la Tierra que lleva siglos girando.' },
  { id: 'saturno', title: 'Saturno', text: 'Los anillos miden 280,000 km de lado a lado y, en casi todas partes, unos diez metros de grosor. Son trozos de hielo, desde granos hasta bloques del tamaño de una casa.' },
  { id: 'trappist-1', rate: 4, title: 'Otros mundos', text: 'Dejamos el Sol atrás: TRAPPIST-1 está a 40 años luz. Siete planetas rocosos giran tan cerca de su estrella que el año más largo dura 19 días. La franja verde marca dónde podría haber agua líquida.' },
  { id: 'betelgeuse', rate: 0, title: 'Betelgeuse', text: 'Si ocupara el lugar del Sol, llegaría más allá de la órbita de Marte. Agotó su hidrógeno y estallará como supernova en algún momento de los próximos 100,000 años. Quizá mañana.' },
  { id: 'con-ori', title: 'Orión, de lado', text: 'Desde casa, estas estrellas dibujan un cazador. Vistas de lado, el dibujo se deshace: Bellatrix está a 250 años luz y Alnilam, a casi 2,000. Cada hilo dorado va del Sol a una de ellas. Ninguna constelación es un lugar.' },
  { id: 'nebulosa-de-orion', title: 'Donde nacen las estrellas', text: 'La Nebulosa de Orión se distingue a simple vista en una noche oscura. Dentro, nubes de gas se hunden bajo su propio peso y encienden soles nuevos. Algunos ya tienen discos que formarán planetas.' },
  { id: 'pulsar-del-cangrejo', title: 'Lo que queda al morir', text: 'Una estrella estalló en el año 1054 y su núcleo se comprimió en una bola de 24 km. Gira 30 veces por segundo. Una cucharada de su materia pesaría cientos de millones de toneladas.' },
  { id: 'sgr-a', title: 'El centro de la galaxia', text: 'Cuatro millones de soles en un solo punto. La luz que pasa cerca se curva tanto que ves la parte de atrás del disco por encima de la sombra. Cada rayo de esta imagen está calculado con las ecuaciones de Einstein.' },
  { id: 'via-lactea', title: 'La Vía Láctea', text: 'Unos 200,000 millones de estrellas. Todas las que has visto a simple vista caben en una mancha diminuta a medio camino entre el centro y el borde. La luz tarda 100,000 años en cruzarla.' },
  { id: 'andromeda', title: 'Andrómeda', text: 'La luz que llega hoy a tus ojos desde aquí salió hace dos millones y medio de años. Es la galaxia grande más cercana, y viene hacia nosotros.' },
  { id: 'ngc-206', title: 'Dentro de Andrómeda', text: 'Cientos de estrellas azules nacidas casi a la vez, en un brazo de otra galaxia. Desde aquí el Sol no se distingue ni con los mayores telescopios: es una luz perdida entre cientos de miles de millones.' },
  { id: 'laniakea', title: 'Laniakea', text: 'Cada punto es una galaxia real, colocada a la distancia que se le ha medido. Se agrupan en filamentos y dejan vacíos enormes. Nuestro supercúmulo se llama Laniakea, «cielo inmenso» en hawaiano.' },
  { id: 'universo-observable', title: 'El horizonte', text: 'La esfera es la luz más antigua que existe, emitida 380,000 años después del Big Bang. No es el final del universo: es el final de lo que podemos ver. Tu casa está en el centro, y la de cualquiera que mire, también.' },
];
