import { AU } from '../core/units';
import type { Fact } from '../core/types';
import type { Elements } from '../core/ephem';

export interface Atmo {
  /** Dispersión de Rayleigh por radio planetario (R, G, B), dispersión de Mie y absorción. */
  ray: [number, number, number];
  mie: number;
  mieColor?: [number, number, number];
  absorb?: [number, number, number];
  /** Alturas de escala, en radios. */
  hr: number;
  hm: number;
  top: number;
  g?: number;
  gain?: number;
}
export interface BodyData {
  id: string;
  name: string;
  parent?: string;
  type: 'planeta' | 'enano' | 'luna' | 'cometa';
  /** Cuerpo de astronomy-engine, si existe. */
  ae?: string;
  radius: number;
  flat?: number;
  tex: string;
  /** Mayor nivel disponible en miles de píxeles. */
  max: 0 | 2 | 4 | 8;
  normal?: string;
  relief?: number;
  style: 'earth' | 'rock' | 'gas' | 'ice' | 'cloud';
  atmo?: Atmo;
  rings?: { tex: string; inner: number; outer: number; gain: number };
  el?: Elements;
  /** Elementos referidos al ecuador del planeta (true) o a la eclíptica. */
  equatorial?: boolean;
  /** Radio mínimo en pantalla con los tamaños ampliados. */
  px: number;
  color: string;
  gain?: number;
  tint?: [number, number, number];
  /** Rotación propia (horas) para cuerpos sin modelo de la UAI; 0 = acoplada por marea. */
  spin?: number;
  shape?: [number, number, number];
  view?: number;
  phase?: number;
  elev?: number;
  tagline: string;
  body: string[];
  facts: Fact[];
  note?: string;
  alias?: string;
}

const YR = 365.25;
const J = (jd: number) => jd - 2451545;
const dwarf = (a: number, e: number, i: number, node: number, peri: number, M: number, Py: number, jd = 2451545): Elements => ({ a: a * AU, e, i, node, peri, M, P: Py * YR, epoch: J(jd) });
const sat = (a: number, e: number, peri: number, M: number, i: number, node: number, P: number): Elements => ({ a, e, i, node, peri, M, P });

export const SUN = {
  tagline: 'Estrella enana amarilla de tipo G2V',
  body: [
    'Contiene el 99.86 % de la masa del sistema solar. En su núcleo, a 15.7 millones de kelvin, fusiona unos 600 millones de toneladas de hidrógeno cada segundo y convierte más de 4 millones de ellas en energía pura.',
    'Un fotón nacido en el centro tarda del orden de cien mil años en abrirse paso hasta la fotosfera. Después, solo 8 minutos y 20 segundos en llegar a la Tierra. Los gránulos que ves en la superficie son celdas de convección de 1,000 a 1,500 km, casi del tamaño de México, y duran unos diez minutos.',
  ],
  facts: [
    ['Radio', '695,700 km (109 Tierras)'],
    ['Masa', '1.989 × 10³⁰ kg'],
    ['Temperatura superficial', '5,772 K'],
    ['Temperatura del núcleo', '15.7 millones K'],
    ['Edad', '4,600 millones de años'],
    ['Rotación', '25 días en el ecuador, 34 en los polos'],
    ['Órbita galáctica', '≈ 230 millones de años'],
  ] as Fact[],
};

export const BODIES: BodyData[] = [
  {
    id: 'mercurio', name: 'Mercurio', type: 'planeta', ae: 'Mercury', radius: 2439.7, tex: 'mercury', max: 4, normal: 'mercury-normal', relief: 1.5, style: 'rock', px: 4, color: '#b7a99a', gain: 1.75, phase: 58,
    tagline: 'El planeta más pequeño y más veloz',
    body: [
      'Recorre su órbita a 47 km/s de media. Su resonancia 3:2 hace que gire tres veces sobre sí mismo cada dos vueltas al Sol, así que entre un amanecer y el siguiente pasan 176 días terrestres: dos años mercurianos.',
      'Su núcleo de hierro ocupa cerca del 85 % del radio. En cráteres polares que nunca reciben luz, la sonda MESSENGER confirmó hielo de agua, a pocos kilómetros de un suelo que alcanza 430 °C.',
    ],
    facts: [['Radio', '2,439.7 km'], ['Masa', '0.055 Tierras'], ['Gravedad', '3.70 m/s²'], ['Año', '87.97 días'], ['Rotación', '58.65 días'], ['Temperatura', '−180 a 430 °C'], ['Lunas', 'Ninguna']],
  },
  {
    id: 'venus', name: 'Venus', type: 'planeta', ae: 'Venus', radius: 6051.8, tex: 'venus-clouds', max: 2, style: 'cloud', px: 6, color: '#ecd9a8', gain: 0.72, tint: [1.05, 0.95, 0.76], phase: 60,
    atmo: { ray: [6, 9, 12], mie: 26, mieColor: [1, 0.93, 0.74], hr: 0.004, hm: 0.0032, top: 0.03, g: 0.7, gain: 0.9 },
    tagline: 'Un invernadero desbocado bajo nubes de ácido sulfúrico',
    body: [
      'Es casi gemelo de la Tierra en tamaño, pero su superficie está a 464 °C: más caliente que Mercurio, aunque se encuentra al doble de distancia del Sol. La causa es una atmósfera de CO₂ con 92 veces la presión de la nuestra.',
      'Gira al revés y muy despacio: su día sideral (243 días) es más largo que su año (225). Las nubes, en cambio, dan la vuelta al planeta en solo cuatro días.',
    ],
    facts: [['Radio', '6,051.8 km'], ['Masa', '0.815 Tierras'], ['Gravedad', '8.87 m/s²'], ['Año', '224.7 días'], ['Rotación', '243 días, retrógrada'], ['Presión en superficie', '92 atmósferas'], ['Temperatura', '464 °C'], ['Lunas', 'Ninguna']],
    note: 'En luz visible Venus es casi liso; el contraste de las nubes está ligeramente realzado.',
  },
  {
    id: 'tierra', name: 'Tierra', type: 'planeta', ae: 'Earth', radius: 6371, flat: 0.00335, tex: 'earth', max: 8, style: 'earth', px: 6.5, color: '#7db7ff', view: 3.3, phase: 48, elev: 16,
    atmo: { ray: [5.8, 13.5, 33.1], mie: 3.2, absorb: [0.9, 2.6, 0.12], hr: 0.0046, hm: 0.0018, top: 0.034, g: 0.76, gain: 1 },
    alias: 'Terra Earth mundo hogar',
    tagline: 'El único lugar donde sabemos que hay vida',
    body: [
      'Estás viendo la Tierra tal como está iluminada en la fecha del reloj: la línea del día y la noche, la inclinación del eje y la posición de la Luna se calculan con efemérides reales. En el lado oscuro se encienden las ciudades.',
      'El azul del borde es la atmósfera dispersando la luz solar: el 99 % de su masa cabe en los primeros 30 km, menos del 0.5 % del radio del planeta.',
    ],
    facts: [['Radio medio', '6,371 km'], ['Masa', '5.972 × 10²⁴ kg'], ['Gravedad', '9.81 m/s²'], ['Año', '365.256 días'], ['Rotación', '23 h 56 min 4 s'], ['Inclinación del eje', '23.44°'], ['Agua en superficie', '71 %'], ['Edad', '4,540 millones de años'], ['Lunas', '1']],
    note: 'Superficie: Blue Marble de la NASA. Las nubes son un mosaico real de satélite, no el clima de hoy.',
  },
  {
    id: 'marte', name: 'Marte', type: 'planeta', ae: 'Mars', radius: 3389.5, flat: 0.00589, tex: 'mars', max: 4, normal: 'mars-normal', relief: 2.2, style: 'rock', px: 5, color: '#e08a58', gain: 2.35, tint: [1.12, 0.9, 0.8], phase: 52,
    atmo: { ray: [0.5, 0.6, 0.8], mie: 7, mieColor: [1, 0.74, 0.5], hr: 0.006, hm: 0.0052, top: 0.036, g: 0.62, gain: 0.55 },
    alias: 'Mars planeta rojo',
    tagline: 'Un desierto frío que alguna vez tuvo ríos',
    body: [
      'Su color viene del óxido de hierro del polvo. Aquí están el volcán más alto conocido, el monte Olimpo (unos 22 km), y Valles Marineris, un sistema de cañones de 4,000 km que cruzaría Norteamérica de costa a costa.',
      'Lechos de ríos, deltas y minerales hidratados muestran que hace más de 3,500 millones de años hubo agua líquida estable. Hoy la presión es menos del 1 % de la terrestre y el agua hierve o se congela.',
    ],
    facts: [['Radio', '3,389.5 km'], ['Masa', '0.107 Tierras'], ['Gravedad', '3.71 m/s²'], ['Año', '686.98 días'], ['Día solar', '24 h 39 min 35 s'], ['Temperatura', '−125 a 20 °C'], ['Atmósfera', '95 % CO₂, 6 mbar'], ['Lunas', '2']],
  },
  {
    id: 'jupiter', name: 'Júpiter', type: 'planeta', ae: 'Jupiter', radius: 69911, flat: 0.06487, tex: 'jupiter', max: 4, style: 'gas', px: 12, color: '#e3c19a', gain: 0.7, tint: [1.04, 0.95, 0.86], phase: 40, elev: 8, view: 3.6,
    tagline: 'El gigante que da forma al sistema solar',
    body: [
      'Pesa dos veces y media lo que todos los demás planetas juntos. Su rotación de menos de diez horas estira las nubes en bandas de amoníaco y achata los polos: la diferencia se nota a simple vista en la silueta.',
      'La Gran Mancha Roja es un anticiclón más ancho que la Tierra, observado de forma continua desde al menos 1831. Lleva más de un siglo encogiéndose.',
    ],
    facts: [['Radio medio', '69,911 km'], ['Masa', '317.8 Tierras'], ['Gravedad', '24.79 m/s²'], ['Año', '11.86 años'], ['Rotación', '9 h 55 min 30 s'], ['Temperatura a 1 bar', '−108 °C'], ['Composición', '≈ 90 % H₂, 10 % He'], ['Lunas confirmadas', 'más de 95']],
  },
  {
    id: 'saturno', name: 'Saturno', type: 'planeta', ae: 'Saturn', radius: 58232, flat: 0.09796, tex: 'saturn', max: 4, style: 'gas', px: 11, color: '#ecd6a5', gain: 0.68, tint: [1.08, 0.94, 0.82], phase: 38, elev: 17, view: 5.6,
    rings: { tex: 'saturn-rings', inner: 74510, outer: 140245, gain: 1.15 },
    tagline: 'Hielo en órbita, con el grosor de un edificio',
    body: [
      'Sus anillos principales miden 280,000 km de extremo a extremo y, en la mayor parte, apenas unos 10 metros de grosor. Son casi puro hielo de agua, desde granos hasta bloques del tamaño de una casa. Las mediciones de Cassini sugieren que podrían tener solo unos cientos de millones de años.',
      'Es menos denso que el agua. En su polo norte gira un hexágono de nubes de unos 30,000 km, un patrón de onda que lleva décadas estable.',
    ],
    facts: [['Radio medio', '58,232 km'], ['Masa', '95.2 Tierras'], ['Densidad', '0.687 g/cm³'], ['Año', '29.45 años'], ['Rotación', '10 h 33 min'], ['Anillos', '74,500 a 140,220 km'], ['Temperatura a 1 bar', '−139 °C'], ['Lunas confirmadas', 'más de 270']],
    alias: 'anillos',
  },
  {
    id: 'urano', name: 'Urano', type: 'planeta', ae: 'Uranus', radius: 25362, flat: 0.02293, tex: 'uranus', max: 0, style: 'gas', px: 8.5, color: '#a9e2e8', gain: 0.78, phase: 40, view: 4,
    rings: { tex: 'uranus-rings', inner: 41660, outer: 51800, gain: 0.55 },
    tagline: 'El planeta que rueda de lado',
    body: [
      'Su eje está inclinado 98°, probablemente por un impacto gigante. Cada polo pasa 42 años seguidos con sol y 42 en la oscuridad.',
      'El metano de la alta atmósfera absorbe el rojo y deja el tono cian. Tiene la atmósfera más fría medida en un planeta, −224 °C, y solo lo ha visitado una nave: Voyager 2, en 1986.',
    ],
    facts: [['Radio medio', '25,362 km'], ['Masa', '14.5 Tierras'], ['Gravedad', '8.69 m/s²'], ['Año', '84.02 años'], ['Rotación', '17 h 14 min, retrógrada'], ['Inclinación del eje', '97.8°'], ['Temperatura mínima', '−224 °C'], ['Lunas confirmadas', 'más de 28']],
    note: 'Mapa sintético: en luz visible Urano es casi uniforme, con un casquete polar más claro.',
  },
  {
    id: 'neptuno', name: 'Neptuno', type: 'planeta', ae: 'Neptune', radius: 24622, flat: 0.01708, tex: 'neptune', max: 2, style: 'gas', px: 8.5, color: '#7fb4e6', gain: 0.85, tint: [0.82, 0.96, 1.12], phase: 42, view: 3.8,
    rings: { tex: 'neptune-rings', inner: 40900, outer: 62947, gain: 0.4 },
    tagline: 'Descubierto con lápiz y papel',
    body: [
      'Le Verrier calculó dónde debía estar a partir de las irregularidades de la órbita de Urano; Galle lo encontró en 1846 a menos de un grado del lugar predicho. Desde entonces ha completado poco más de una vuelta al Sol.',
      'Tiene los vientos más rápidos del sistema solar, de hasta 2,000 km/h. Un reanálisis de 2024 mostró que su color real es un azul verdoso pálido, muy parecido al de Urano.',
    ],
    facts: [['Radio medio', '24,622 km'], ['Masa', '17.1 Tierras'], ['Gravedad', '11.15 m/s²'], ['Año', '164.8 años'], ['Rotación', '16 h 6 min'], ['Vientos', 'hasta 2,000 km/h'], ['Temperatura a 1 bar', '−201 °C'], ['Lunas confirmadas', '16']],
  },
  // ---------------------------------------------------------------- planetas enanos
  {
    id: 'pluton', name: 'Plutón', type: 'enano', ae: 'Pluto', radius: 1188.3, tex: 'pluto', max: 4, normal: 'pluto-normal', relief: 1.6, style: 'ice', px: 4, color: '#d9c3a5', gain: 0.95, phase: 45, view: 4.2,
    atmo: { ray: [1.2, 2.6, 5.4], mie: 0.8, hr: 0.03, hm: 0.02, top: 0.12, g: 0.5, gain: 0.35 },
    tagline: 'Un corazón de nitrógeno helado',
    body: [
      'La llanura brillante es Sputnik Planitia: un glaciar de nitrógeno sólido de unos 1,000 km que se renueva por convección y no conserva un solo cráter. New Horizons la fotografió el 14 de julio de 2015.',
      'Con su luna Caronte forma casi un planeta doble: ambos giran alrededor de un punto que queda en el espacio, fuera de Plutón, mostrándose siempre la misma cara.',
    ],
    facts: [['Radio', '1,188.3 km'], ['Masa', '0.0022 Tierras'], ['Distancia media', '39.5 ua'], ['Año', '247.9 años'], ['Rotación', '6.39 días, retrógrada'], ['Temperatura', '≈ −230 °C'], ['Lunas', '5']],
    note: 'El hemisferio sur no se ha fotografiado: esa zona del mapa es un relleno uniforme.',
  },
  {
    id: 'ceres', name: 'Ceres', type: 'enano', radius: 469.7, flat: 0.075, tex: 'ceres', max: 2, normal: 'ceres-normal', relief: 1.6, style: 'rock', px: 2.6, color: '#b9b4ad', gain: 4.2, spin: 9.074, phase: 50,
    el: dwarf(2.767678, 0.0758235, 10.59299, 80.32902, 72.57245, 114.56008, 4.60449, 2457087.5),
    tagline: 'El mayor objeto del cinturón de asteroides',
    body: ['Reúne cerca de un tercio de la masa del cinturón. Las manchas brillantes del cráter Occator son sales de carbonato de sodio que ascendieron con salmuera desde un depósito líquido profundo, según la misión Dawn.'],
    facts: [['Radio', '469.7 km'], ['Distancia media', '2.77 ua'], ['Año', '4.60 años'], ['Rotación', '9 h 4 min'], ['Descubrimiento', 'Piazzi, 1801']],
  },
  {
    id: 'haumea', name: 'Haumea', type: 'enano', radius: 780, shape: [1.45, 0.66, 1.06], tex: 'umbriel', max: 0, style: 'ice', px: 2.6, color: '#dfe6ee', gain: 2.6, spin: 3.915, phase: 50, view: 4.5,
    el: dwarf(43.10428, 0.19496, 28.20394, 121.94278, 239.96756, 190.40083, 282.81),
    tagline: 'Un huevo de hielo que gira cada cuatro horas',
    body: ['Rota tan rápido que se ha deformado en un elipsoide de unos 2,300 × 1,700 × 1,000 km. En 2017 una ocultación estelar reveló que tiene un anillo.'],
    facts: [['Semiejes', '1,161 × 852 × 513 km'], ['Distancia media', '43.1 ua'], ['Año', '283 años'], ['Rotación', '3 h 55 min'], ['Lunas', 'Hiʻiaka y Namaka']],
    note: 'Superficie ilustrativa: ninguna nave lo ha visitado.',
  },
  {
    id: 'makemake', name: 'Makemake', type: 'enano', radius: 715, tex: 'triton', max: 0, style: 'ice', px: 2.6, color: '#e0b48d', gain: 0.9, spin: 22.83, phase: 50,
    el: dwarf(45.49889, 0.160387, 29.00199, 79.44279, 296.06876, 140.1043, 306.7),
    tagline: 'Metano congelado en el cinturón de Kuiper',
    body: ['Su superficie rojiza y muy reflectante está cubierta de metano y etano helados. Lleva el nombre del dios creador de Rapa Nui porque se descubrió pocos días después de la Pascua de 2005.'],
    facts: [['Radio', '≈ 715 km'], ['Distancia media', '45.5 ua'], ['Año', '307 años'], ['Rotación', '22.8 h'], ['Lunas', '1 (S/2015 (136472) 1)']],
    note: 'Superficie ilustrativa: ninguna nave lo ha visitado.',
  },
  {
    id: 'eris', name: 'Eris', type: 'enano', radius: 1163, tex: 'enceladus', max: 0, style: 'ice', px: 2.8, color: '#e8e6e2', gain: 0.9, spin: 378.86, phase: 50,
    el: dwarf(67.83627, 0.438417, 43.9929, 35.9765, 151.22036, 193.84458, 558.35),
    tagline: 'El cuerpo que degradó a Plutón',
    body: ['Es un 27 % más masivo que Plutón. Su hallazgo en 2005 obligó a la Unión Astronómica Internacional a definir por primera vez qué es un planeta, y ambos quedaron como planetas enanos.'],
    facts: [['Radio', '1,163 km'], ['Distancia', '38 a 98 ua'], ['Año', '558 años'], ['Albedo', '0.96: más reflectante que la nieve'], ['Lunas', 'Disnomia']],
    note: 'Superficie ilustrativa: ninguna nave lo ha visitado.',
  },
  {
    id: 'sedna', name: 'Sedna', type: 'enano', radius: 500, tex: 'mars', max: 0, style: 'ice', px: 2.4, color: '#d0704a', gain: 1.8, spin: 10.27, phase: 50,
    el: dwarf(506, 0.8496, 11.93, 144.25, 311.35, 358.12, 11390, 2459000.5),
    tagline: 'Un viajero de la frontera de la nube de Oort',
    body: ['Tarda unos 11,400 años en dar una vuelta y se aleja hasta más de 900 ua. Pasará por su punto más cercano al Sol en 2076. Ningún planeta conocido explica por qué su perihelio está tan lejos.'],
    facts: [['Radio', '≈ 500 km'], ['Distancia', '76 a ≈ 936 ua'], ['Año', '≈ 11,400 años'], ['Descubrimiento', '2003']],
    note: 'Superficie ilustrativa. Es candidato a planeta enano.',
  },
  // ---------------------------------------------------------------- lunas
  {
    id: 'luna', name: 'Luna', parent: 'tierra', type: 'luna', ae: 'Moon', radius: 1737.4, tex: 'moon', max: 4, normal: 'moon-normal', relief: 1.7, style: 'rock', px: 3, color: '#cfcbc2', gain: 3.3, tint: [1.0, 0.965, 1.03], phase: 55, view: 3.6,
    tagline: 'Nuestra compañera, a 1.3 segundos luz',
    body: [
      'Se formó hace unos 4,500 millones de años con los restos de un choque entre la Tierra joven y un cuerpo del tamaño de Marte. Las manchas oscuras son mares de basalto: lava que inundó cuencas de impacto.',
      'Se aleja de nosotros 3.8 cm al año, medido con láser sobre los espejos que dejaron las misiones Apolo. Por ahora, su tamaño aparente coincide casi exactamente con el del Sol, y por eso existen los eclipses totales.',
    ],
    facts: [['Radio', '1,737.4 km'], ['Masa', '1/81 de la Tierra'], ['Distancia media', '384,400 km'], ['Órbita', '27.32 días'], ['Gravedad', '1.62 m/s²'], ['Temperatura', '−173 a 127 °C']],
  },
  { id: 'fobos', name: 'Fobos', parent: 'marte', type: 'luna', radius: 11.27, shape: [1.15, 0.8, 1.0], tex: 'phobos', max: 2, style: 'rock', px: 1.6, color: '#8f857c', gain: 7, spin: 0, equatorial: true, el: sat(9376, 0.0151, 150.057, 91.059, 1.075, 207.784, 0.31891023), phase: 50, view: 5,
    tagline: 'Una luna condenada', body: ['Orbita más rápido de lo que Marte gira: sale por el oeste y se pone por el este dos veces al día. Cae 1.8 metros por siglo y en unos 50 millones de años se romperá en un anillo o se estrellará.'],
    facts: [['Dimensiones', '27 × 22 × 18 km'], ['Distancia a Marte', '9,376 km'], ['Órbita', '7 h 39 min'], ['Cráter Stickney', '9 km']] },
  { id: 'deimos', name: 'Deimos', parent: 'marte', type: 'luna', radius: 6.2, shape: [1.2, 0.83, 0.98], tex: 'deimos', max: 2, style: 'rock', px: 1.5, color: '#a39686', gain: 6, spin: 0, equatorial: true, el: sat(23458, 0.0002, 260.729, 325.329, 1.788, 24.525, 1.2624407), phase: 50, view: 5,
    tagline: 'La más pequeña de las dos lunas de Marte', body: ['Una capa de regolito de hasta 100 metros suaviza sus cráteres. Su gravedad es tan débil que un buen salto bastaría para ponerte en órbita.'],
    facts: [['Dimensiones', '15 × 12 × 11 km'], ['Distancia a Marte', '23,458 km'], ['Órbita', '30.3 h']] },
  { id: 'io', name: 'Ío', parent: 'jupiter', type: 'luna', ae: 'Io', radius: 1821.6, tex: 'io', max: 4, style: 'rock', px: 2.6, color: '#e8d982', gain: 1.25, spin: 0, phase: 50,
    tagline: 'El mundo más volcánico conocido', body: ['Júpiter, Europa y Ganímedes la estiran y comprimen en cada vuelta; la fricción mantiene más de 400 volcanes activos con penachos de azufre de hasta 400 km. Su superficie se renueva tan rápido que no se le ha encontrado un solo cráter de impacto.'],
    facts: [['Radio', '1,821.6 km'], ['Distancia a Júpiter', '421,800 km'], ['Órbita', '1.77 días'], ['Lava', 'hasta ≈ 1,300 °C']] },
  { id: 'europa', name: 'Europa', parent: 'jupiter', type: 'luna', ae: 'Europa', radius: 1560.8, tex: 'europa', max: 4, style: 'ice', px: 2.4, color: '#d9d2c4', gain: 0.98, spin: 0, phase: 50,
    tagline: 'Un océano bajo la corteza de hielo', body: ['Bajo kilómetros de hielo guarda un océano salado con aproximadamente el doble de agua que todos los mares de la Tierra. Las líneas rojizas son fracturas teñidas por sales irradiadas. La nave Europa Clipper, lanzada en 2024, llegará en 2030 para estudiar si es habitable.'],
    facts: [['Radio', '1,560.8 km'], ['Distancia a Júpiter', '671,100 km'], ['Órbita', '3.55 días'], ['Temperatura', '≈ −160 °C']] },
  { id: 'ganimedes', name: 'Ganímedes', parent: 'jupiter', type: 'luna', ae: 'Ganymede', radius: 2634.1, tex: 'ganymede', max: 4, style: 'ice', px: 3, color: '#bdb3a6', gain: 1.15, spin: 0, phase: 50,
    tagline: 'La luna más grande del sistema solar', body: ['Es mayor que Mercurio y la única luna con campo magnético propio, capaz de producir auroras. El vaivén de esas auroras, visto con el Hubble, delató un océano subterráneo. La sonda europea JUICE entrará en órbita a su alrededor en 2034.'],
    facts: [['Radio', '2,634.1 km'], ['Distancia a Júpiter', '1,070,400 km'], ['Órbita', '7.15 días'], ['Masa', '2 veces la Luna']] },
  { id: 'calisto', name: 'Calisto', parent: 'jupiter', type: 'luna', ae: 'Callisto', radius: 2410.3, tex: 'callisto', max: 4, style: 'ice', px: 2.8, color: '#a0917f', gain: 1.5, spin: 0, phase: 50,
    tagline: 'La superficie más antigua y craterizada', body: ['Lleva unos 4,000 millones de años sin actividad geológica que borre sus cicatrices. Queda fuera de los cinturones de radiación más intensos de Júpiter, por lo que se ha propuesto como base para una futura misión tripulada.'],
    facts: [['Radio', '2,410.3 km'], ['Distancia a Júpiter', '1,882,700 km'], ['Órbita', '16.69 días'], ['Cuenca Valhalla', '3,800 km de diámetro']] },
  { id: 'mimas', name: 'Mimas', parent: 'saturno', type: 'luna', radius: 198.2, tex: 'mimas', max: 2, style: 'ice', px: 1.7, color: '#d6d6d4', gain: 0.92, spin: 0, equatorial: true, el: sat(185539, 0.0196, 332.499, 14.848, 1.574, 173.027, 0.942421959), phase: 50,
    tagline: 'La luna que parece la Estrella de la Muerte', body: ['El cráter Herschel mide casi un tercio de su diámetro; un golpe algo mayor la habría destruido. En 2024, cambios sutiles en su órbita revelaron un océano joven bajo 20 a 30 km de hielo.'],
    facts: [['Radio', '198.2 km'], ['Distancia a Saturno', '185,539 km'], ['Órbita', '22.6 h'], ['Cráter Herschel', '139 km']] },
  { id: 'encelado', name: 'Encélado', parent: 'saturno', type: 'luna', radius: 252.1, tex: 'enceladus', max: 4, style: 'ice', px: 1.9, color: '#f1f6fa', gain: 0.95, spin: 0, equatorial: true, el: sat(238042, 0.0047, 0.076, 199.686, 0.009, 342.507, 1.370217855), phase: 50,
    tagline: 'Géiseres que lanzan su océano al espacio', body: ['Por las «rayas de tigre» de su polo sur escapan más de cien chorros de vapor y hielo que alimentan el anillo E de Saturno. Cassini los atravesó y encontró sales, moléculas orgánicas, hidrógeno y fosfatos: los ingredientes básicos para la vida.'],
    facts: [['Radio', '252.1 km'], ['Distancia a Saturno', '238,042 km'], ['Órbita', '1.37 días'], ['Albedo', 'el más alto del sistema solar']] },
  { id: 'tetis', name: 'Tetis', parent: 'saturno', type: 'luna', radius: 531.1, tex: 'tethys', max: 2, style: 'ice', px: 2, color: '#e3e1da', gain: 0.88, spin: 0, equatorial: true, el: sat(294672, 0.0001, 45.202, 243.367, 1.091, 259.842, 1.88780216), phase: 50,
    tagline: 'Hielo casi puro', body: ['Su densidad, apenas inferior a la del agua, indica que es casi enteramente hielo. La cruza Ithaca Chasma, un valle de 2,000 km que abarca tres cuartas partes de su circunferencia.'],
    facts: [['Radio', '531.1 km'], ['Distancia a Saturno', '294,672 km'], ['Órbita', '1.89 días']] },
  { id: 'dione', name: 'Dione', parent: 'saturno', type: 'luna', radius: 561.4, tex: 'dione', max: 2, style: 'ice', px: 2, color: '#d8d8d6', gain: 0.88, spin: 0, equatorial: true, el: sat(377415, 0.0022, 284.315, 322.232, 0.028, 290.415, 2.736914742), phase: 50,
    tagline: 'Acantilados de hielo brillante', body: ['Los trazos claros de su cara posterior son paredes de hielo de cientos de metros, abiertas por fracturas tectónicas.'],
    facts: [['Radio', '561.4 km'], ['Distancia a Saturno', '377,415 km'], ['Órbita', '2.74 días']] },
  { id: 'rea', name: 'Rea', parent: 'saturno', type: 'luna', radius: 763.8, tex: 'rhea', max: 2, style: 'ice', px: 2.2, color: '#d9d5cb', gain: 0.92, spin: 0, equatorial: true, el: sat(527068, 0.001, 241.619, 179.781, 0.333, 351.042, 4.517500436), phase: 50,
    tagline: 'La segunda luna de Saturno', body: ['Una bola de nieve sucia, tres cuartas partes hielo. Tiene una envoltura tenue de oxígeno y dióxido de carbono liberada por la radiación.'],
    facts: [['Radio', '763.8 km'], ['Distancia a Saturno', '527,068 km'], ['Órbita', '4.52 días']] },
  { id: 'titan', name: 'Titán', parent: 'saturno', type: 'luna', radius: 2574.7, tex: 'titan-clouds', max: 2, style: 'cloud', px: 3.2, color: '#e0a659', gain: 1.0, spin: 0, equatorial: true, el: sat(1221865, 0.0288, 180.532, 163.31, 0.306, 28.06, 15.94542068), phase: 55,
    atmo: { ray: [2, 4, 14], mie: 14, mieColor: [1, 0.74, 0.36], hr: 0.016, hm: 0.012, top: 0.09, g: 0.6, gain: 0.7 },
    tagline: 'Lluvia, ríos y mares de metano', body: ['Es la única luna con atmósfera densa: 1.5 veces la presión terrestre, sobre todo nitrógeno. Bajo la bruma anaranjada hay dunas, ríos y mares de metano y etano líquidos; Kraken Mare supera en superficie al mar Caspio.', 'Huygens aterrizó aquí en 2005. El dron nuclear Dragonfly, con lanzamiento previsto para 2028, volará entre sus dunas en la década de 2030.'],
    facts: [['Radio', '2,574.7 km'], ['Distancia a Saturno', '1,221,865 km'], ['Órbita', '15.95 días'], ['Temperatura', '−179 °C'], ['Presión', '1.45 atmósferas']] },
  { id: 'japeto', name: 'Jápeto', parent: 'saturno', type: 'luna', radius: 734.5, flat: 0.045, tex: 'iapetus', max: 2, style: 'ice', px: 2.2, color: '#a79b88', gain: 0.98, spin: 0, equatorial: true, el: sat(3560854, 0.0293, 271.606, 201.789, 8.298, 81.105, 79.3301825), phase: 50,
    tagline: 'Una cara negra y otra blanca', body: ['Su hemisferio delantero barre polvo oscuro de la luna Febe; al calentarse, pierde hielo y se oscurece todavía más. Una cordillera de hasta 20 km de alto recorre su ecuador como la costura de una nuez.'],
    facts: [['Radio', '734.5 km'], ['Distancia a Saturno', '3,560,854 km'], ['Órbita', '79.3 días']] },
  { id: 'miranda', name: 'Miranda', parent: 'urano', type: 'luna', radius: 235.8, tex: 'miranda', max: 2, style: 'ice', px: 1.8, color: '#c9ccd0', gain: 1.15, spin: 0, equatorial: true, el: sat(129900, 0.0013, 68.312, 311.33, 4.338, 326.438, 1.413479), phase: 50,
    tagline: 'Un rompecabezas mal armado', body: ['Alberga Verona Rupes, el acantilado más alto conocido: unos 20 km. Una piedra soltada desde el borde tardaría unos doce minutos en llegar al fondo.'],
    facts: [['Radio', '235.8 km'], ['Distancia a Urano', '129,900 km'], ['Órbita', '1.41 días']] },
  { id: 'ariel', name: 'Ariel', parent: 'urano', type: 'luna', radius: 578.9, tex: 'ariel', max: 2, style: 'ice', px: 2, color: '#c8c9c9', gain: 1.1, spin: 0, equatorial: true, el: sat(190900, 0.0012, 115.349, 39.481, 0.041, 22.394, 2.520379), phase: 50,
    tagline: 'La más brillante de las lunas de Urano', body: ['Una red de cañones con el fondo liso indica que fluyeron líquidos helados por su superficie.'],
    facts: [['Radio', '578.9 km'], ['Distancia a Urano', '190,900 km'], ['Órbita', '2.52 días']] },
  { id: 'umbriel', name: 'Umbriel', parent: 'urano', type: 'luna', radius: 584.7, tex: 'umbriel', max: 2, style: 'ice', px: 2, color: '#8d8f93', gain: 1.0, spin: 0, equatorial: true, el: sat(266000, 0.0039, 84.709, 12.469, 0.128, 33.485, 4.144177), phase: 50,
    tagline: 'La más oscura', body: ['Refleja solo el 16 % de la luz. El anillo claro del cráter Wunda, cerca del ecuador, sigue sin explicación definitiva.'],
    facts: [['Radio', '584.7 km'], ['Distancia a Urano', '266,000 km'], ['Órbita', '4.14 días']] },
  { id: 'titania', name: 'Titania', parent: 'urano', type: 'luna', radius: 788.4, tex: 'titania', max: 2, style: 'ice', px: 2.2, color: '#b9b1a8', gain: 1.2, spin: 0, equatorial: true, el: sat(436300, 0.0011, 284.4, 24.614, 0.079, 99.771, 8.705872), phase: 50,
    tagline: 'La mayor luna de Urano', body: ['Messina Chasma, un cañón de 1,500 km, se abrió cuando el agua interior se congeló y se expandió. Como todas las lunas de Urano, toma su nombre de Shakespeare o de Pope.'],
    facts: [['Radio', '788.4 km'], ['Distancia a Urano', '436,300 km'], ['Órbita', '8.71 días']] },
  { id: 'oberon', name: 'Oberón', parent: 'urano', type: 'luna', radius: 761.4, tex: 'oberon', max: 2, style: 'ice', px: 2.2, color: '#a89c92', gain: 1.25, spin: 0, equatorial: true, el: sat(583500, 0.0014, 104.4, 283.088, 0.068, 279.771, 13.463239), phase: 50,
    tagline: 'La luna exterior de Urano', body: ['Conserva la superficie más craterizada del sistema uraniano, con material oscuro en el fondo de los cráteres y una montaña de unos 11 km.'],
    facts: [['Radio', '761.4 km'], ['Distancia a Urano', '583,500 km'], ['Órbita', '13.46 días']] },
  { id: 'triton', name: 'Tritón', parent: 'neptuno', type: 'luna', radius: 1353.4, tex: 'triton', max: 4, style: 'ice', px: 2.6, color: '#e2cdc4', gain: 1.0, spin: 0, equatorial: true, el: sat(354759, 0, 66.142, 352.257, 156.865, 177.608, 5.876854), phase: 50,
    tagline: 'Un mundo capturado que orbita al revés', body: ['Su órbita retrógrada delata que fue un objeto del cinturón de Kuiper atrapado por Neptuno. A −235 °C, Voyager 2 vio géiseres de nitrógeno de 8 km de altura. Las mareas lo acercan sin remedio: en unos 3,600 millones de años será un anillo.'],
    facts: [['Radio', '1,353.4 km'], ['Distancia a Neptuno', '354,759 km'], ['Órbita', '5.88 días, retrógrada'], ['Temperatura', '−235 °C']] },
  { id: 'caronte', name: 'Caronte', parent: 'pluton', type: 'luna', radius: 606, tex: 'charon', max: 4, normal: 'charon-normal', relief: 1.5, style: 'ice', px: 2.6, color: '#b8b0ab', gain: 1.25, spin: 0, equatorial: true, el: sat(19591, 0.0002, 146.106, 131.07, 0.08, 26.928, 6.38723), phase: 50,
    tagline: 'La otra mitad del planeta doble', body: ['Mide la mitad que Plutón. La mancha rojiza de su polo norte, Mordor Macula, es metano escapado de Plutón que se congela aquí y se transforma en tolinas.'],
    facts: [['Radio', '606 km'], ['Distancia a Plutón', '19,591 km'], ['Órbita', '6.39 días']] },
  // ---------------------------------------------------------------- cometas
  {
    id: 'halley', name: 'Cometa Halley', type: 'cometa', radius: 5.5, shape: [1.4, 0.72, 0.75], tex: '67p', max: 2, style: 'rock', px: 2, color: '#bfe3f2', gain: 5, spin: 52.8, phase: 60, view: 5,
    el: { a: 17.941 * AU, e: 0.96728, i: 162.242, node: 58.42, peri: 111.33, M: 0, P: 75.32 * YR, epoch: J(2446470.95) },
    tagline: 'El cometa que se ve una vez en la vida', alias: '1P Halley',
    body: ['Edmund Halley predijo su regreso en 1705 y demostró que los cometas obedecen a la gravedad. Pasó por el punto más lejano de su órbita en diciembre de 2023 y ya viene de vuelta: brillará en nuestro cielo a mediados de 2061. Adelanta el reloj hasta entonces para ver cómo le crece la cola.'],
    facts: [['Núcleo', '15 × 8 km'], ['Órbita', '≈ 76 años, retrógrada'], ['Perihelio', '0.586 ua'], ['Afelio', '35 ua'], ['Próximo paso', 'julio de 2061']],
    note: 'El núcleo usa el mapa del cometa 67P como aproximación.',
  },
  {
    id: '67p', name: '67P/Churiúmov-Guerasimenko', type: 'cometa', radius: 2, shape: [1.25, 0.8, 0.9], tex: '67p', max: 2, style: 'rock', px: 1.8, color: '#c9d9df', gain: 5, spin: 12.4, phase: 60, view: 5,
    el: dwarf(3.463061, 0.641022, 7.04064, 50.1471, 12.77977, 303.09922, 6.4446365, 2456875.5),
    tagline: 'El primer cometa en el que nos posamos',
    body: ['La sonda europea Rosetta lo acompañó durante dos años y el 12 de noviembre de 2014 soltó el módulo Philae sobre su superficie. Encontró glicina, un aminoácido, y oxígeno molecular.'],
    facts: [['Tamaño', '4.3 × 2.6 × 2.1 km'], ['Órbita', '6.44 años'], ['Perihelio', '1.24 ua'], ['Densidad', '0.53 g/cm³']],
    note: 'La forma de dos lóbulos se representa como un elipsoide.',
  },
];

export interface Probe { id: string; name: string; ra: number; dec: number; au: number; rate: number; epoch: number; tagline: string; body: string; facts: Fact[] }
/** Sondas interestelares: dirección asintótica, distancia en la época y velocidad radial (ua/año). */
export const PROBES: Probe[] = [
  { id: 'voyager1', name: 'Voyager 1', ra: 258.0, dec: 12.1, au: 163.0, rate: 3.57, epoch: Date.UTC(2024, 0, 1), tagline: 'El objeto humano más lejano',
    body: 'Salió de la Tierra en 1977 y cruzó la heliopausa en agosto de 2012. Lleva un disco de oro con saludos en 55 idiomas y una fotografía de 1990 en la que la Tierra es un punto azul pálido.',
    facts: [['Lanzamiento', '5 de septiembre de 1977'], ['Velocidad', '17 km/s (3.57 ua/año)'], ['Medio interestelar desde', '25 de agosto de 2012'], ['Potencia', 'generador de plutonio']] },
  { id: 'voyager2', name: 'Voyager 2', ra: 301.5, dec: -59.2, au: 136.0, rate: 3.17, epoch: Date.UTC(2024, 0, 1), tagline: 'La única nave que visitó Urano y Neptuno',
    body: 'Aprovechó una alineación planetaria que ocurre cada 176 años para visitar los cuatro gigantes con una sola nave. Entró en el espacio interestelar en noviembre de 2018.',
    facts: [['Lanzamiento', '20 de agosto de 1977'], ['Velocidad', '15.4 km/s (3.17 ua/año)'], ['Urano', '24 de enero de 1986'], ['Neptuno', '25 de agosto de 1989']] },
  { id: 'newhorizons', name: 'New Horizons', ra: 289.5, dec: -20.5, au: 58.3, rate: 2.89, epoch: Date.UTC(2024, 0, 1), tagline: 'La nave que nos mostró Plutón',
    body: 'Tardó nueve años y medio en llegar a Plutón, y lo sobrevoló en 2015. En 2019 pasó junto a Arrokoth, el objeto más lejano y primitivo jamás visitado.',
    facts: [['Lanzamiento', '19 de enero de 2006'], ['Velocidad', '13.7 km/s'], ['Plutón', '14 de julio de 2015'], ['Arrokoth', '1 de enero de 2019']] },
];
