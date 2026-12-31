import { L } from '../core/lang';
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
  tagline: L('Estrella enana amarilla de tipo G2V', 'G2V yellow dwarf star'),
  body: [
    L('Contiene el 99.86 % de la masa del sistema solar. En su núcleo, a 15.7 millones de kelvin, fusiona unos 600 millones de toneladas de hidrógeno cada segundo y convierte más de 4 millones de ellas en energía pura.', 'It holds 99.86% of the mass of the solar system. In its core, at 15.7 million kelvin, it fuses about 600 million tonnes of hydrogen every second and turns more than 4 million of them into pure energy.'),
    L('Un fotón nacido en el centro tarda del orden de cien mil años en abrirse paso hasta la fotosfera. Después, solo 8 minutos y 20 segundos en llegar a la Tierra. Los gránulos que ves en la superficie son celdas de convección de 1,000 a 1,500 km, casi del tamaño de México, y duran unos diez minutos.', 'A photon born at the center takes on the order of a hundred thousand years to work its way out to the photosphere. After that, it needs just 8 minutes and 20 seconds to reach Earth. The granules you see on the surface are convection cells 1,000 to 1,500 km across, wider than Texas, and they last about ten minutes.'),
  ],
  facts: [
    [L('Radio', 'Radius'), L('695,700 km (109 Tierras)', '695,700 km (109 Earths)')],
    [L('Masa', 'Mass'), '1.989 × 10³⁰ kg'],
    [L('Temperatura superficial', 'Surface temperature'), '5,772 K'],
    [L('Temperatura del núcleo', 'Core temperature'), L('15.7 millones K', '15.7 million K')],
    [L('Edad', 'Age'), L('4,600 millones de años', '4.6 billion years')],
    [L('Rotación', 'Rotation'), L('25 días en el ecuador, 34 en los polos', '25 days at the equator, 34 at the poles')],
    [L('Órbita galáctica', 'Galactic orbit'), L('≈ 230 millones de años', '≈ 230 million years')],
  ] as Fact[],
};

export const BODIES: BodyData[] = [
  {
    id: 'mercurio', name: L('Mercurio', 'Mercury'), type: 'planeta', ae: 'Mercury', radius: 2439.7, tex: 'mercury', max: 4, normal: 'mercury-normal', relief: 1.5, style: 'rock', px: 4, color: '#b7a99a', gain: 1.75, phase: 58,
    tagline: L('El planeta más pequeño y más veloz', 'The smallest planet, and the fastest'),
    body: [
      L('Recorre su órbita a 47 km/s de media. Su resonancia 3:2 hace que gire tres veces sobre sí mismo cada dos vueltas al Sol, así que entre un amanecer y el siguiente pasan 176 días terrestres: dos años mercurianos.', 'It moves along its orbit at an average of 47 km/s. Its 3:2 resonance makes it spin three times for every two trips around the Sun, so 176 Earth days pass between one sunrise and the next: two Mercurian years.'),
      L('Su núcleo de hierro ocupa cerca del 85 % del radio. En cráteres polares que nunca reciben luz, la sonda MESSENGER confirmó hielo de agua, a pocos kilómetros de un suelo que alcanza 430 °C.', 'Its iron core takes up about 85% of its radius. In polar craters that never see sunlight, the MESSENGER probe confirmed water ice, a few kilometers from ground that reaches 430 °C.'),
    ],
    facts: [[L('Radio', 'Radius'), '2,439.7 km'], [L('Masa', 'Mass'), L('0.055 Tierras', '0.055 Earths')], [L('Gravedad', 'Gravity'), '3.70 m/s²'], [L('Año', 'Year'), L('87.97 días', '87.97 days')], [L('Rotación', 'Rotation'), L('58.65 días', '58.65 days')], [L('Temperatura', 'Temperature'), L('−180 a 430 °C', '−180 to 430 °C')], [L('Lunas', 'Moons'), L('Ninguna', 'None')]],
  },
  {
    id: 'venus', name: 'Venus', type: 'planeta', ae: 'Venus', radius: 6051.8, tex: 'venus-clouds', max: 2, style: 'cloud', px: 6, color: '#ecd9a8', gain: 0.72, tint: [1.05, 0.95, 0.76], phase: 60,
    atmo: { ray: [6, 9, 12], mie: 26, mieColor: [1, 0.93, 0.74], hr: 0.004, hm: 0.0032, top: 0.03, g: 0.7, gain: 0.9 },
    tagline: L('Un invernadero desbocado bajo nubes de ácido sulfúrico', 'A runaway greenhouse beneath clouds of sulfuric acid'),
    body: [
      L('Es casi gemelo de la Tierra en tamaño, pero su superficie está a 464 °C: más caliente que Mercurio, aunque se encuentra al doble de distancia del Sol. La causa es una atmósfera de CO₂ con 92 veces la presión de la nuestra.', 'It is almost Earth\'s twin in size, but its surface sits at 464 °C: hotter than Mercury, even though it is twice as far from the Sun. The cause is a CO₂ atmosphere with 92 times the pressure of ours.'),
      L('Gira al revés y muy despacio: su día sideral (243 días) es más largo que su año (225). Las nubes, en cambio, dan la vuelta al planeta en solo cuatro días.', 'It spins backwards and very slowly: its sidereal day (243 days) is longer than its year (225). The clouds, on the other hand, circle the planet in just four days.'),
    ],
    facts: [[L('Radio', 'Radius'), '6,051.8 km'], [L('Masa', 'Mass'), L('0.815 Tierras', '0.815 Earths')], [L('Gravedad', 'Gravity'), '8.87 m/s²'], [L('Año', 'Year'), L('224.7 días', '224.7 days')], [L('Rotación', 'Rotation'), L('243 días, retrógrada', '243 days, retrograde')], [L('Presión en superficie', 'Surface pressure'), L('92 atmósferas', '92 atmospheres')], [L('Temperatura', 'Temperature'), '464 °C'], [L('Lunas', 'Moons'), L('Ninguna', 'None')]],
    note: L('En luz visible Venus es casi liso; el contraste de las nubes está ligeramente realzado.', 'In visible light Venus is almost featureless; the contrast of the clouds is slightly enhanced.'),
  },
  {
    id: 'tierra', name: L('Tierra', 'Earth'), type: 'planeta', ae: 'Earth', radius: 6371, flat: 0.00335, tex: 'earth', max: 8, style: 'earth', px: 6.5, color: '#7db7ff', view: 3.3, phase: 48, elev: 16,
    atmo: { ray: [5.8, 13.5, 33.1], mie: 3.2, absorb: [0.9, 2.6, 0.12], hr: 0.0046, hm: 0.0018, top: 0.034, g: 0.76, gain: 1 },
    alias: 'Terra Earth mundo hogar world home',
    tagline: L('El único lugar donde sabemos que hay vida', 'The only place where we know there is life'),
    body: [
      L('Estás viendo la Tierra tal como está iluminada en la fecha del reloj: la línea del día y la noche, la inclinación del eje y la posición de la Luna se calculan con efemérides reales. En el lado oscuro se encienden las ciudades.', 'You are seeing Earth exactly as it is lit on the date shown by the clock: the day and night line, the tilt of the axis and the position of the Moon are computed from real ephemerides. On the dark side, the cities light up.'),
      L('El azul del borde es la atmósfera dispersando la luz solar: el 99 % de su masa cabe en los primeros 30 km, menos del 0.5 % del radio del planeta.', 'The blue at the edge is the atmosphere scattering sunlight: 99% of its mass fits in the first 30 km, less than 0.5% of the planet\'s radius.'),
    ],
    facts: [[L('Radio medio', 'Mean radius'), '6,371 km'], [L('Masa', 'Mass'), '5.972 × 10²⁴ kg'], [L('Gravedad', 'Gravity'), '9.81 m/s²'], [L('Año', 'Year'), L('365.256 días', '365.256 days')], [L('Rotación', 'Rotation'), '23 h 56 min 4 s'], [L('Inclinación del eje', 'Axial tilt'), '23.44°'], [L('Agua en superficie', 'Surface water'), '71 %'], [L('Edad', 'Age'), L('4,540 millones de años', '4.54 billion years')], [L('Lunas', 'Moons'), '1']],
    note: L('Superficie: Blue Marble de la NASA. Las nubes son un mosaico real de satélite, no el clima de hoy.', 'Surface: NASA\'s Blue Marble. The clouds are a real satellite mosaic, not today\'s weather.'),
  },
  {
    id: 'marte', name: L('Marte', 'Mars'), type: 'planeta', ae: 'Mars', radius: 3389.5, flat: 0.00589, tex: 'mars', max: 4, normal: 'mars-normal', relief: 2.2, style: 'rock', px: 5, color: '#e08a58', gain: 2.35, tint: [1.12, 0.9, 0.8], phase: 52,
    atmo: { ray: [0.5, 0.6, 0.8], mie: 7, mieColor: [1, 0.74, 0.5], hr: 0.006, hm: 0.0052, top: 0.036, g: 0.62, gain: 0.55 },
    alias: 'Mars planeta rojo red planet',
    tagline: L('Un desierto frío que alguna vez tuvo ríos', 'A cold desert that once had rivers'),
    body: [
      L('Su color viene del óxido de hierro del polvo. Aquí están el volcán más alto conocido, el monte Olimpo (unos 22 km), y Valles Marineris, un sistema de cañones de 4,000 km que cruzaría Norteamérica de costa a costa.', 'Its color comes from iron oxide in the dust. Here you find the tallest known volcano, Olympus Mons (about 22 km), and Valles Marineris, a 4,000 km canyon system that would stretch across North America from coast to coast.'),
      L('Lechos de ríos, deltas y minerales hidratados muestran que hace más de 3,500 millones de años hubo agua líquida estable. Hoy la presión es menos del 1 % de la terrestre y el agua hierve o se congela.', 'Riverbeds, deltas and hydrated minerals show that stable liquid water existed more than 3.5 billion years ago. Today the pressure is less than 1% of Earth\'s, and water boils or freezes.'),
    ],
    facts: [[L('Radio', 'Radius'), '3,389.5 km'], [L('Masa', 'Mass'), L('0.107 Tierras', '0.107 Earths')], [L('Gravedad', 'Gravity'), '3.71 m/s²'], [L('Año', 'Year'), L('686.98 días', '686.98 days')], [L('Día solar', 'Solar day'), '24 h 39 min 35 s'], [L('Temperatura', 'Temperature'), L('−125 a 20 °C', '−125 to 20 °C')], [L('Atmósfera', 'Atmosphere'), L('95 % CO₂, 6 mbar', '95% CO₂, 6 mbar')], [L('Lunas', 'Moons'), '2']],
  },
  {
    id: 'jupiter', name: L('Júpiter', 'Jupiter'), type: 'planeta', ae: 'Jupiter', radius: 69911, flat: 0.06487, tex: 'jupiter', max: 4, style: 'gas', px: 12, color: '#e3c19a', gain: 0.7, tint: [1.04, 0.95, 0.86], phase: 40, elev: 8, view: 3.6,
    tagline: L('El gigante que da forma al sistema solar', 'The giant that shapes the solar system'),
    body: [
      L('Pesa dos veces y media lo que todos los demás planetas juntos. Su rotación de menos de diez horas estira las nubes en bandas de amoníaco y achata los polos: la diferencia se nota a simple vista en la silueta.', 'It weighs two and a half times as much as all the other planets combined. Spinning in under ten hours, it stretches its clouds into bands of ammonia and flattens at the poles: you can see it in its outline.'),
      L('La Gran Mancha Roja es un anticiclón más ancho que la Tierra, observado de forma continua desde al menos 1831. Lleva más de un siglo encogiéndose.', 'The Great Red Spot is an anticyclone wider than Earth, observed continuously since at least 1831. It has been shrinking for more than a century.'),
    ],
    facts: [[L('Radio medio', 'Mean radius'), '69,911 km'], [L('Masa', 'Mass'), L('317.8 Tierras', '317.8 Earths')], [L('Gravedad', 'Gravity'), '24.79 m/s²'], [L('Año', 'Year'), L('11.86 años', '11.86 years')], [L('Rotación', 'Rotation'), '9 h 55 min 30 s'], [L('Temperatura a 1 bar', 'Temperature at 1 bar'), '−108 °C'], [L('Composición', 'Composition'), L('≈ 90 % H₂, 10 % He', '≈ 90% H₂, 10% He')], [L('Lunas confirmadas', 'Confirmed moons'), L('más de 95', 'more than 95')]],
  },
  {
    id: 'saturno', name: L('Saturno', 'Saturn'), type: 'planeta', ae: 'Saturn', radius: 58232, flat: 0.09796, tex: 'saturn', max: 4, style: 'gas', px: 11, color: '#ecd6a5', gain: 0.68, tint: [1.08, 0.94, 0.82], phase: 38, elev: 17, view: 5.6,
    rings: { tex: 'saturn-rings', inner: 74510, outer: 140245, gain: 1.15 },
    tagline: L('Hielo en órbita, con el grosor de un edificio', 'Ice in orbit, as thick as a building'),
    body: [
      L('Sus anillos principales miden 280,000 km de extremo a extremo y, en la mayor parte, apenas unos 10 metros de grosor. Son casi puro hielo de agua, desde granos hasta bloques del tamaño de una casa. Las mediciones de Cassini sugieren que podrían tener solo unos cientos de millones de años.', 'Its main rings span 280,000 km from end to end and, for the most part, are only about 10 meters thick. They are almost pure water ice, from grains to blocks the size of a house. Cassini\'s measurements suggest they may be only a few hundred million years old.'),
      L('Es menos denso que el agua. En su polo norte gira un hexágono de nubes de unos 30,000 km, un patrón de onda que lleva décadas estable.', 'It is less dense than water. A hexagon of clouds about 30,000 km wide turns at its north pole, a wave pattern that has held steady for decades.'),
    ],
    facts: [[L('Radio medio', 'Mean radius'), '58,232 km'], [L('Masa', 'Mass'), L('95.2 Tierras', '95.2 Earths')], [L('Densidad', 'Density'), '0.687 g/cm³'], [L('Año', 'Year'), L('29.45 años', '29.45 years')], [L('Rotación', 'Rotation'), '10 h 33 min'], [L('Anillos', 'Rings'), L('74,500 a 140,220 km', '74,500 to 140,220 km')], [L('Temperatura a 1 bar', 'Temperature at 1 bar'), '−139 °C'], [L('Lunas confirmadas', 'Confirmed moons'), L('más de 270', 'more than 270')]],
    alias: 'anillos',
  },
  {
    id: 'urano', name: L('Urano', 'Uranus'), type: 'planeta', ae: 'Uranus', radius: 25362, flat: 0.02293, tex: 'uranus', max: 0, style: 'gas', px: 8.5, color: '#a9e2e8', gain: 0.78, phase: 40, view: 4,
    rings: { tex: 'uranus-rings', inner: 41660, outer: 51800, gain: 0.55 },
    tagline: L('El planeta que rueda de lado', 'The planet that rolls on its side'),
    body: [
      L('Su eje está inclinado 98°, probablemente por un impacto gigante. Cada polo pasa 42 años seguidos con sol y 42 en la oscuridad.', 'Its axis is tilted 98°, probably by a giant impact. Each pole spends 42 years in sunlight and 42 in darkness.'),
      L('El metano de la alta atmósfera absorbe el rojo y deja el tono cian. Tiene la atmósfera más fría medida en un planeta, −224 °C, y solo lo ha visitado una nave: Voyager 2, en 1986.', 'Methane in the upper atmosphere absorbs red and leaves the cyan tint. It has the coldest atmosphere measured on any planet, −224 °C, and only one spacecraft has visited: Voyager 2, in 1986.'),
    ],
    facts: [[L('Radio medio', 'Mean radius'), '25,362 km'], [L('Masa', 'Mass'), L('14.5 Tierras', '14.5 Earths')], [L('Gravedad', 'Gravity'), '8.69 m/s²'], [L('Año', 'Year'), L('84.02 años', '84.02 years')], [L('Rotación', 'Rotation'), L('17 h 14 min, retrógrada', '17 h 14 min, retrograde')], [L('Inclinación del eje', 'Axial tilt'), '97.8°'], [L('Temperatura mínima', 'Lowest temperature'), '−224 °C'], [L('Lunas confirmadas', 'Confirmed moons'), L('más de 28', 'more than 28')]],
    note: L('Mapa sintético: en luz visible Urano es casi uniforme, con un casquete polar más claro.', 'Synthetic map: in visible light Uranus is almost uniform, with a lighter polar cap.'),
  },
  {
    id: 'neptuno', name: L('Neptuno', 'Neptune'), type: 'planeta', ae: 'Neptune', radius: 24622, flat: 0.01708, tex: 'neptune', max: 2, style: 'gas', px: 8.5, color: '#7fb4e6', gain: 0.85, tint: [0.82, 0.96, 1.12], phase: 42, view: 3.8,
    rings: { tex: 'neptune-rings', inner: 40900, outer: 62947, gain: 0.4 },
    tagline: L('Descubierto con lápiz y papel', 'Discovered with pencil and paper'),
    body: [
      L('Le Verrier calculó dónde debía estar a partir de las irregularidades de la órbita de Urano; Galle lo encontró en 1846 a menos de un grado del lugar predicho. Desde entonces ha completado poco más de una vuelta al Sol.', 'Le Verrier worked out where it had to be from irregularities in the orbit of Uranus; Galle found it in 1846 less than one degree from the predicted spot. Since then it has completed little more than one trip around the Sun.'),
      L('Tiene los vientos más rápidos del sistema solar, de hasta 2,000 km/h. Un reanálisis de 2024 mostró que su color real es un azul verdoso pálido, muy parecido al de Urano.', 'It has the fastest winds in the solar system, up to 2,000 km/h. A 2024 reanalysis showed that its true color is a pale greenish blue, very much like that of Uranus.'),
    ],
    facts: [[L('Radio medio', 'Mean radius'), '24,622 km'], [L('Masa', 'Mass'), L('17.1 Tierras', '17.1 Earths')], [L('Gravedad', 'Gravity'), '11.15 m/s²'], [L('Año', 'Year'), L('164.8 años', '164.8 years')], [L('Rotación', 'Rotation'), '16 h 6 min'], [L('Vientos', 'Winds'), L('hasta 2,000 km/h', 'up to 2,000 km/h')], [L('Temperatura a 1 bar', 'Temperature at 1 bar'), '−201 °C'], [L('Lunas confirmadas', 'Confirmed moons'), '16']],
  },
  // ---------------------------------------------------------------- planetas enanos
  {
    id: 'pluton', name: L('Plutón', 'Pluto'), type: 'enano', ae: 'Pluto', radius: 1188.3, tex: 'pluto', max: 4, normal: 'pluto-normal', relief: 1.6, style: 'ice', px: 4, color: '#d9c3a5', gain: 0.95, phase: 45, view: 4.2,
    atmo: { ray: [1.2, 2.6, 5.4], mie: 0.8, hr: 0.03, hm: 0.02, top: 0.12, g: 0.5, gain: 0.35 },
    tagline: L('Un corazón de nitrógeno helado', 'A heart of frozen nitrogen'),
    body: [
      L('La llanura brillante es Sputnik Planitia: un glaciar de nitrógeno sólido de unos 1,000 km que se renueva por convección y no conserva un solo cráter. New Horizons la fotografió el 14 de julio de 2015.', 'The bright plain is Sputnik Planitia: a glacier of solid nitrogen about 1,000 km across that renews itself by convection and keeps not a single crater. New Horizons photographed it on July 14, 2015.'),
      L('Con su luna Caronte forma casi un planeta doble: ambos giran alrededor de un punto que queda en el espacio, fuera de Plutón, mostrándose siempre la misma cara.', 'With its moon Charon it is almost a double planet: both circle a point that lies in space, outside Pluto, always showing each other the same face.'),
    ],
    facts: [[L('Radio', 'Radius'), '1,188.3 km'], [L('Masa', 'Mass'), L('0.0022 Tierras', '0.0022 Earths')], [L('Distancia media', 'Mean distance'), L('39.5 ua', '39.5 au')], [L('Año', 'Year'), L('247.9 años', '247.9 years')], [L('Rotación', 'Rotation'), L('6.39 días, retrógrada', '6.39 days, retrograde')], [L('Temperatura', 'Temperature'), '≈ −230 °C'], [L('Lunas', 'Moons'), '5']],
    note: L('El hemisferio sur no se ha fotografiado: esa zona del mapa es un relleno uniforme.', 'The southern hemisphere has not been photographed: that part of the map is a uniform fill.'),
  },
  {
    id: 'ceres', name: 'Ceres', type: 'enano', radius: 469.7, flat: 0.075, tex: 'ceres', max: 2, normal: 'ceres-normal', relief: 1.6, style: 'rock', px: 2.6, color: '#b9b4ad', gain: 4.2, spin: 9.074, phase: 50,
    el: dwarf(2.767678, 0.0758235, 10.59299, 80.32902, 72.57245, 114.56008, 4.60449, 2457087.5),
    tagline: L('El mayor objeto del cinturón de asteroides', 'The largest object in the asteroid belt'),
    body: [L('Reúne cerca de un tercio de la masa del cinturón. Las manchas brillantes del cráter Occator son sales de carbonato de sodio que ascendieron con salmuera desde un depósito líquido profundo, según la misión Dawn.', 'It holds about a third of the belt\'s mass. The bright spots in Occator crater are sodium carbonate salts that rose with brine from a deep liquid reservoir, according to the Dawn mission.')],
    facts: [[L('Radio', 'Radius'), '469.7 km'], [L('Distancia media', 'Mean distance'), L('2.77 ua', '2.77 au')], [L('Año', 'Year'), L('4.60 años', '4.60 years')], [L('Rotación', 'Rotation'), '9 h 4 min'], [L('Descubrimiento', 'Discovery'), 'Piazzi, 1801']],
  },
  {
    id: 'haumea', name: 'Haumea', type: 'enano', radius: 780, shape: [1.45, 0.66, 1.06], tex: 'umbriel', max: 0, style: 'ice', px: 2.6, color: '#dfe6ee', gain: 2.6, spin: 3.915, phase: 50, view: 4.5,
    el: dwarf(43.10428, 0.19496, 28.20394, 121.94278, 239.96756, 190.40083, 282.81),
    tagline: L('Un huevo de hielo que gira cada cuatro horas', 'An egg of ice that spins every four hours'),
    body: [L('Rota tan rápido que se ha deformado en un elipsoide de unos 2,300 × 1,700 × 1,000 km. En 2017 una ocultación estelar reveló que tiene un anillo.', 'It rotates so fast that it has been stretched into an ellipsoid of about 2,300 × 1,700 × 1,000 km. In 2017 a stellar occultation revealed that it has a ring.')],
    facts: [[L('Semiejes', 'Semi-axes'), '1,161 × 852 × 513 km'], [L('Distancia media', 'Mean distance'), L('43.1 ua', '43.1 au')], [L('Año', 'Year'), L('283 años', '283 years')], [L('Rotación', 'Rotation'), '3 h 55 min'], [L('Lunas', 'Moons'), L('Hiʻiaka y Namaka', 'Hiʻiaka and Namaka')]],
    note: L('Superficie ilustrativa: ninguna nave lo ha visitado.', 'Illustrative surface: no spacecraft has visited it.'),
  },
  {
    id: 'makemake', name: 'Makemake', type: 'enano', radius: 715, tex: 'triton', max: 0, style: 'ice', px: 2.6, color: '#e0b48d', gain: 0.9, spin: 22.83, phase: 50,
    el: dwarf(45.49889, 0.160387, 29.00199, 79.44279, 296.06876, 140.1043, 306.7),
    tagline: L('Metano congelado en el cinturón de Kuiper', 'Frozen methane in the Kuiper belt'),
    body: [L('Su superficie rojiza y muy reflectante está cubierta de metano y etano helados. Lleva el nombre del dios creador de Rapa Nui porque se descubrió pocos días después de la Pascua de 2005.', 'Its reddish, highly reflective surface is covered in methane and ethane ice. It is named after the creator god of Rapa Nui because it was discovered a few days after Easter 2005.')],
    facts: [[L('Radio', 'Radius'), '≈ 715 km'], [L('Distancia media', 'Mean distance'), L('45.5 ua', '45.5 au')], [L('Año', 'Year'), L('307 años', '307 years')], [L('Rotación', 'Rotation'), '22.8 h'], [L('Lunas', 'Moons'), '1 (S/2015 (136472) 1)']],
    note: L('Superficie ilustrativa: ninguna nave lo ha visitado.', 'Illustrative surface: no spacecraft has visited it.'),
  },
  {
    id: 'eris', name: 'Eris', type: 'enano', radius: 1163, tex: 'enceladus', max: 0, style: 'ice', px: 2.8, color: '#e8e6e2', gain: 0.9, spin: 378.86, phase: 50,
    el: dwarf(67.83627, 0.438417, 43.9929, 35.9765, 151.22036, 193.84458, 558.35),
    tagline: L('El cuerpo que degradó a Plutón', 'The body that demoted Pluto'),
    body: [L('Es un 27 % más masivo que Plutón. Su hallazgo en 2005 obligó a la Unión Astronómica Internacional a definir por primera vez qué es un planeta, y ambos quedaron como planetas enanos.', 'It is 27% more massive than Pluto. Its discovery in 2005 forced the International Astronomical Union to define for the first time what a planet is, and both ended up as dwarf planets.')],
    facts: [[L('Radio', 'Radius'), '1,163 km'], [L('Distancia', 'Distance'), L('38 a 98 ua', '38 to 98 au')], [L('Año', 'Year'), L('558 años', '558 years')], ['Albedo', L('0.96: más reflectante que la nieve', '0.96: more reflective than snow')], [L('Lunas', 'Moons'), L('Disnomia', 'Dysnomia')]],
    note: L('Superficie ilustrativa: ninguna nave lo ha visitado.', 'Illustrative surface: no spacecraft has visited it.'),
  },
  {
    id: 'sedna', name: 'Sedna', type: 'enano', radius: 500, tex: 'mars', max: 0, style: 'ice', px: 2.4, color: '#d0704a', gain: 1.8, spin: 10.27, phase: 50,
    el: dwarf(506, 0.8496, 11.93, 144.25, 311.35, 358.12, 11390, 2459000.5),
    tagline: L('Un viajero de la frontera de la nube de Oort', 'A traveler from the edge of the Oort cloud'),
    body: [L('Tarda unos 11,400 años en dar una vuelta y se aleja hasta más de 900 ua. Pasará por su punto más cercano al Sol en 2076. Ningún planeta conocido explica por qué su perihelio está tan lejos.', 'It takes about 11,400 years to complete one orbit and recedes to more than 900 au. It will pass its closest point to the Sun in 2076. No known planet explains why its perihelion is so far out.')],
    facts: [[L('Radio', 'Radius'), '≈ 500 km'], [L('Distancia', 'Distance'), L('76 a ≈ 936 ua', '76 to ≈ 936 au')], [L('Año', 'Year'), L('≈ 11,400 años', '≈ 11,400 years')], [L('Descubrimiento', 'Discovery'), '2003']],
    note: L('Superficie ilustrativa. Es candidato a planeta enano.', 'Illustrative surface. It is a dwarf planet candidate.'),
  },
  // ---------------------------------------------------------------- lunas
  {
    id: 'luna', name: L('Luna', 'Moon'), parent: 'tierra', type: 'luna', ae: 'Moon', radius: 1737.4, tex: 'moon', max: 4, normal: 'moon-normal', relief: 1.7, style: 'rock', px: 3, color: '#cfcbc2', gain: 3.3, tint: [1.0, 0.965, 1.03], phase: 55, view: 3.6,
    tagline: L('Nuestra compañera, a 1.3 segundos luz', 'Our companion, 1.3 light-seconds away'),
    body: [
      L('Se formó hace unos 4,500 millones de años con los restos de un choque entre la Tierra joven y un cuerpo del tamaño de Marte. Las manchas oscuras son mares de basalto: lava que inundó cuencas de impacto.', 'It formed about 4.5 billion years ago from the debris of a collision between the young Earth and a body the size of Mars. The dark patches are basalt seas: lava that flooded impact basins.'),
      L('Se aleja de nosotros 3.8 cm al año, medido con láser sobre los espejos que dejaron las misiones Apolo. Por ahora, su tamaño aparente coincide casi exactamente con el del Sol, y por eso existen los eclipses totales.', 'It drifts away from us 3.8 cm a year, measured with lasers bounced off the mirrors left by the Apollo missions. For now its apparent size matches the Sun\'s almost exactly, which is why total eclipses exist.'),
    ],
    facts: [[L('Radio', 'Radius'), '1,737.4 km'], [L('Masa', 'Mass'), L('1/81 de la Tierra', '1/81 of Earth')], [L('Distancia media', 'Mean distance'), '384,400 km'], [L('Órbita', 'Orbit'), L('27.32 días', '27.32 days')], [L('Gravedad', 'Gravity'), '1.62 m/s²'], [L('Temperatura', 'Temperature'), L('−173 a 127 °C', '−173 to 127 °C')]],
  },
  { id: 'fobos', name: L('Fobos', 'Phobos'), parent: 'marte', type: 'luna', radius: 11.27, shape: [1.15, 0.8, 1.0], tex: 'phobos', max: 2, style: 'rock', px: 1.6, color: '#8f857c', gain: 7, spin: 0, equatorial: true, el: sat(9376, 0.0151, 150.057, 91.059, 1.075, 207.784, 0.31891023), phase: 50, view: 5,
    tagline: L('Una luna condenada', 'A doomed moon'), body: [L('Orbita más rápido de lo que Marte gira: sale por el oeste y se pone por el este dos veces al día. Cae 1.8 metros por siglo y en unos 50 millones de años se romperá en un anillo o se estrellará.', 'It orbits faster than Mars turns: it rises in the west and sets in the east twice a day. It falls 1.8 meters per century, and in about 50 million years it will break up into a ring or crash.')],
    facts: [[L('Dimensiones', 'Dimensions'), '27 × 22 × 18 km'], [L('Distancia a Marte', 'Distance from Mars'), '9,376 km'], [L('Órbita', 'Orbit'), '7 h 39 min'], [L('Cráter Stickney', 'Stickney crater'), '9 km']] },
  { id: 'deimos', name: 'Deimos', parent: 'marte', type: 'luna', radius: 6.2, shape: [1.2, 0.83, 0.98], tex: 'deimos', max: 2, style: 'rock', px: 1.5, color: '#a39686', gain: 6, spin: 0, equatorial: true, el: sat(23458, 0.0002, 260.729, 325.329, 1.788, 24.525, 1.2624407), phase: 50, view: 5,
    tagline: L('La más pequeña de las dos lunas de Marte', 'The smaller of the two moons of Mars'), body: [L('Una capa de regolito de hasta 100 metros suaviza sus cráteres. Su gravedad es tan débil que un buen salto bastaría para ponerte en órbita.', 'A layer of regolith up to 100 meters deep softens its craters. Its gravity is so weak that a good jump would be enough to put you in orbit.')],
    facts: [[L('Dimensiones', 'Dimensions'), '15 × 12 × 11 km'], [L('Distancia a Marte', 'Distance from Mars'), '23,458 km'], [L('Órbita', 'Orbit'), '30.3 h']] },
  { id: 'io', name: L('Ío', 'Io'), parent: 'jupiter', type: 'luna', ae: 'Io', radius: 1821.6, tex: 'io', max: 4, style: 'rock', px: 2.6, color: '#e8d982', gain: 1.25, spin: 0, phase: 50,
    tagline: L('El mundo más volcánico conocido', 'The most volcanic world known'), body: [L('Júpiter, Europa y Ganímedes la estiran y comprimen en cada vuelta; la fricción mantiene más de 400 volcanes activos con penachos de azufre de hasta 400 km. Su superficie se renueva tan rápido que no se le ha encontrado un solo cráter de impacto.', 'Jupiter, Europa and Ganymede stretch and squeeze it on every orbit; the friction keeps more than 400 volcanoes active, with sulfur plumes up to 400 km high. Its surface renews itself so quickly that not a single impact crater has been found.')],
    facts: [[L('Radio', 'Radius'), '1,821.6 km'], [L('Distancia a Júpiter', 'Distance from Jupiter'), '421,800 km'], [L('Órbita', 'Orbit'), L('1.77 días', '1.77 days')], ['Lava', L('hasta ≈ 1,300 °C', 'up to ≈ 1,300 °C')]] },
  { id: 'europa', name: 'Europa', parent: 'jupiter', type: 'luna', ae: 'Europa', radius: 1560.8, tex: 'europa', max: 4, style: 'ice', px: 2.4, color: '#d9d2c4', gain: 0.98, spin: 0, phase: 50,
    tagline: L('Un océano bajo la corteza de hielo', 'An ocean beneath a crust of ice'), body: [L('Bajo kilómetros de hielo guarda un océano salado con aproximadamente el doble de agua que todos los mares de la Tierra. Las líneas rojizas son fracturas teñidas por sales irradiadas. La nave Europa Clipper, lanzada en 2024, llegará en 2030 para estudiar si es habitable.', 'Beneath kilometers of ice it hides a salty ocean with roughly twice as much water as all of Earth\'s seas. The reddish lines are fractures stained by irradiated salts. The Europa Clipper spacecraft, launched in 2024, will arrive in 2030 to study whether it is habitable.')],
    facts: [[L('Radio', 'Radius'), '1,560.8 km'], [L('Distancia a Júpiter', 'Distance from Jupiter'), '671,100 km'], [L('Órbita', 'Orbit'), L('3.55 días', '3.55 days')], [L('Temperatura', 'Temperature'), '≈ −160 °C']] },
  { id: 'ganimedes', name: L('Ganímedes', 'Ganymede'), parent: 'jupiter', type: 'luna', ae: 'Ganymede', radius: 2634.1, tex: 'ganymede', max: 4, style: 'ice', px: 3, color: '#bdb3a6', gain: 1.15, spin: 0, phase: 50,
    tagline: L('La luna más grande del sistema solar', 'The largest moon in the solar system'), body: [L('Es mayor que Mercurio y la única luna con campo magnético propio, capaz de producir auroras. El vaivén de esas auroras, visto con el Hubble, delató un océano subterráneo. La sonda europea JUICE entrará en órbita a su alrededor en 2034.', 'It is bigger than Mercury and the only moon with its own magnetic field, able to produce auroras. The rocking of those auroras, seen by Hubble, gave away an underground ocean. Europe\'s JUICE probe will enter orbit around it in 2034.')],
    facts: [[L('Radio', 'Radius'), '2,634.1 km'], [L('Distancia a Júpiter', 'Distance from Jupiter'), '1,070,400 km'], [L('Órbita', 'Orbit'), L('7.15 días', '7.15 days')], [L('Masa', 'Mass'), L('2 veces la Luna', 'Twice the Moon')]] },
  { id: 'calisto', name: L('Calisto', 'Callisto'), parent: 'jupiter', type: 'luna', ae: 'Callisto', radius: 2410.3, tex: 'callisto', max: 4, style: 'ice', px: 2.8, color: '#a0917f', gain: 1.5, spin: 0, phase: 50,
    tagline: L('La superficie más antigua y craterizada', 'The oldest, most cratered surface'), body: [L('Lleva unos 4,000 millones de años sin actividad geológica que borre sus cicatrices. Queda fuera de los cinturones de radiación más intensos de Júpiter, por lo que se ha propuesto como base para una futura misión tripulada.', 'For some 4 billion years it has had no geological activity to erase its scars. It lies outside Jupiter\'s most intense radiation belts, so it has been proposed as a base for a future crewed mission.')],
    facts: [[L('Radio', 'Radius'), '2,410.3 km'], [L('Distancia a Júpiter', 'Distance from Jupiter'), '1,882,700 km'], [L('Órbita', 'Orbit'), L('16.69 días', '16.69 days')], [L('Cuenca Valhalla', 'Valhalla basin'), L('3,800 km de diámetro', '3,800 km across')]] },
  { id: 'mimas', name: 'Mimas', parent: 'saturno', type: 'luna', radius: 198.2, tex: 'mimas', max: 2, style: 'ice', px: 1.7, color: '#d6d6d4', gain: 0.92, spin: 0, equatorial: true, el: sat(185539, 0.0196, 332.499, 14.848, 1.574, 173.027, 0.942421959), phase: 50,
    tagline: L('La luna que parece la Estrella de la Muerte', 'The moon that looks like the Death Star'), body: [L('El cráter Herschel mide casi un tercio de su diámetro; un golpe algo mayor la habría destruido. En 2024, cambios sutiles en su órbita revelaron un océano joven bajo 20 a 30 km de hielo.', 'Herschel crater is almost a third as wide as the moon itself; a slightly bigger blow would have destroyed it. In 2024, subtle changes in its orbit revealed a young ocean beneath 20 to 30 km of ice.')],
    facts: [[L('Radio', 'Radius'), '198.2 km'], [L('Distancia a Saturno', 'Distance from Saturn'), '185,539 km'], [L('Órbita', 'Orbit'), '22.6 h'], [L('Cráter Herschel', 'Herschel crater'), '139 km']] },
  { id: 'encelado', name: L('Encélado', 'Enceladus'), parent: 'saturno', type: 'luna', radius: 252.1, tex: 'enceladus', max: 4, style: 'ice', px: 1.9, color: '#f1f6fa', gain: 0.95, spin: 0, equatorial: true, el: sat(238042, 0.0047, 0.076, 199.686, 0.009, 342.507, 1.370217855), phase: 50,
    tagline: L('Géiseres que lanzan su océano al espacio', 'Geysers that launch its ocean into space'), body: [L('Por las «rayas de tigre» de su polo sur escapan más de cien chorros de vapor y hielo que alimentan el anillo E de Saturno. Cassini los atravesó y encontró sales, moléculas orgánicas, hidrógeno y fosfatos: los ingredientes básicos para la vida.', 'More than a hundred jets of vapor and ice escape through the “tiger stripes” at its south pole and feed Saturn\'s E ring. Cassini flew through them and found salts, organic molecules, hydrogen and phosphates: the basic ingredients for life.')],
    facts: [[L('Radio', 'Radius'), '252.1 km'], [L('Distancia a Saturno', 'Distance from Saturn'), '238,042 km'], [L('Órbita', 'Orbit'), L('1.37 días', '1.37 days')], ['Albedo', L('el más alto del sistema solar', 'the highest in the solar system')]] },
  { id: 'tetis', name: L('Tetis', 'Tethys'), parent: 'saturno', type: 'luna', radius: 531.1, tex: 'tethys', max: 2, style: 'ice', px: 2, color: '#e3e1da', gain: 0.88, spin: 0, equatorial: true, el: sat(294672, 0.0001, 45.202, 243.367, 1.091, 259.842, 1.88780216), phase: 50,
    tagline: L('Hielo casi puro', 'Almost pure ice'), body: [L('Su densidad, apenas inferior a la del agua, indica que es casi enteramente hielo. La cruza Ithaca Chasma, un valle de 2,000 km que abarca tres cuartas partes de su circunferencia.', 'Its density, barely below that of water, shows that it is almost entirely ice. It is crossed by Ithaca Chasma, a 2,000 km valley that spans three quarters of its circumference.')],
    facts: [[L('Radio', 'Radius'), '531.1 km'], [L('Distancia a Saturno', 'Distance from Saturn'), '294,672 km'], [L('Órbita', 'Orbit'), L('1.89 días', '1.89 days')]] },
  { id: 'dione', name: 'Dione', parent: 'saturno', type: 'luna', radius: 561.4, tex: 'dione', max: 2, style: 'ice', px: 2, color: '#d8d8d6', gain: 0.88, spin: 0, equatorial: true, el: sat(377415, 0.0022, 284.315, 322.232, 0.028, 290.415, 2.736914742), phase: 50,
    tagline: L('Acantilados de hielo brillante', 'Cliffs of bright ice'), body: [L('Los trazos claros de su cara posterior son paredes de hielo de cientos de metros, abiertas por fracturas tectónicas.', 'The pale streaks on its trailing side are walls of ice hundreds of meters high, opened by tectonic fractures.')],
    facts: [[L('Radio', 'Radius'), '561.4 km'], [L('Distancia a Saturno', 'Distance from Saturn'), '377,415 km'], [L('Órbita', 'Orbit'), L('2.74 días', '2.74 days')]] },
  { id: 'rea', name: L('Rea', 'Rhea'), parent: 'saturno', type: 'luna', radius: 763.8, tex: 'rhea', max: 2, style: 'ice', px: 2.2, color: '#d9d5cb', gain: 0.92, spin: 0, equatorial: true, el: sat(527068, 0.001, 241.619, 179.781, 0.333, 351.042, 4.517500436), phase: 50,
    tagline: L('La segunda luna de Saturno', 'Saturn\'s second-largest moon'), body: [L('Una bola de nieve sucia, tres cuartas partes hielo. Tiene una envoltura tenue de oxígeno y dióxido de carbono liberada por la radiación.', 'A dirty snowball, three quarters ice. It has a tenuous envelope of oxygen and carbon dioxide released by radiation.')],
    facts: [[L('Radio', 'Radius'), '763.8 km'], [L('Distancia a Saturno', 'Distance from Saturn'), '527,068 km'], [L('Órbita', 'Orbit'), L('4.52 días', '4.52 days')]] },
  { id: 'titan', name: L('Titán', 'Titan'), parent: 'saturno', type: 'luna', radius: 2574.7, tex: 'titan-clouds', max: 2, style: 'cloud', px: 3.2, color: '#e0a659', gain: 1.0, spin: 0, equatorial: true, el: sat(1221865, 0.0288, 180.532, 163.31, 0.306, 28.06, 15.94542068), phase: 55,
    atmo: { ray: [2, 4, 14], mie: 14, mieColor: [1, 0.74, 0.36], hr: 0.016, hm: 0.012, top: 0.09, g: 0.6, gain: 0.7 },
    tagline: L('Lluvia, ríos y mares de metano', 'Rain, rivers and seas of methane'), body: [L('Es la única luna con atmósfera densa: 1.5 veces la presión terrestre, sobre todo nitrógeno. Bajo la bruma anaranjada hay dunas, ríos y mares de metano y etano líquidos; Kraken Mare supera en superficie al mar Caspio.', 'It is the only moon with a dense atmosphere: 1.5 times Earth\'s pressure, mostly nitrogen. Beneath the orange haze lie dunes, rivers and seas of liquid methane and ethane; Kraken Mare is larger than the Caspian Sea.'), L('Huygens aterrizó aquí en 2005. El dron nuclear Dragonfly, con lanzamiento previsto para 2028, volará entre sus dunas en la década de 2030.', 'Huygens landed here in 2005. The nuclear-powered drone Dragonfly, due to launch in 2028, will fly among its dunes in the 2030s.')],
    facts: [[L('Radio', 'Radius'), '2,574.7 km'], [L('Distancia a Saturno', 'Distance from Saturn'), '1,221,865 km'], [L('Órbita', 'Orbit'), L('15.95 días', '15.95 days')], [L('Temperatura', 'Temperature'), '−179 °C'], [L('Presión', 'Pressure'), L('1.45 atmósferas', '1.45 atmospheres')]] },
  { id: 'japeto', name: L('Jápeto', 'Iapetus'), parent: 'saturno', type: 'luna', radius: 734.5, flat: 0.045, tex: 'iapetus', max: 2, style: 'ice', px: 2.2, color: '#a79b88', gain: 0.98, spin: 0, equatorial: true, el: sat(3560854, 0.0293, 271.606, 201.789, 8.298, 81.105, 79.3301825), phase: 50,
    tagline: L('Una cara negra y otra blanca', 'One black face and one white'), body: [L('Su hemisferio delantero barre polvo oscuro de la luna Febe; al calentarse, pierde hielo y se oscurece todavía más. Una cordillera de hasta 20 km de alto recorre su ecuador como la costura de una nuez.', 'Its leading hemisphere sweeps up dark dust from the moon Phoebe; as it warms, it loses ice and darkens even more. A mountain range up to 20 km high runs along its equator like the seam of a walnut.')],
    facts: [[L('Radio', 'Radius'), '734.5 km'], [L('Distancia a Saturno', 'Distance from Saturn'), '3,560,854 km'], [L('Órbita', 'Orbit'), L('79.3 días', '79.3 days')]] },
  { id: 'miranda', name: 'Miranda', parent: 'urano', type: 'luna', radius: 235.8, tex: 'miranda', max: 2, style: 'ice', px: 1.8, color: '#c9ccd0', gain: 1.15, spin: 0, equatorial: true, el: sat(129900, 0.0013, 68.312, 311.33, 4.338, 326.438, 1.413479), phase: 50,
    tagline: L('Un rompecabezas mal armado', 'A badly assembled jigsaw puzzle'), body: [L('Alberga Verona Rupes, el acantilado más alto conocido: unos 20 km. Una piedra soltada desde el borde tardaría unos doce minutos en llegar al fondo.', 'It is home to Verona Rupes, the tallest known cliff: about 20 km. A stone dropped from the edge would take some twelve minutes to reach the bottom.')],
    facts: [[L('Radio', 'Radius'), '235.8 km'], [L('Distancia a Urano', 'Distance from Uranus'), '129,900 km'], [L('Órbita', 'Orbit'), L('1.41 días', '1.41 days')]] },
  { id: 'ariel', name: 'Ariel', parent: 'urano', type: 'luna', radius: 578.9, tex: 'ariel', max: 2, style: 'ice', px: 2, color: '#c8c9c9', gain: 1.1, spin: 0, equatorial: true, el: sat(190900, 0.0012, 115.349, 39.481, 0.041, 22.394, 2.520379), phase: 50,
    tagline: L('La más brillante de las lunas de Urano', 'The brightest of the moons of Uranus'), body: [L('Una red de cañones con el fondo liso indica que fluyeron líquidos helados por su superficie.', 'A network of canyons with smooth floors shows that icy liquids once flowed across its surface.')],
    facts: [[L('Radio', 'Radius'), '578.9 km'], [L('Distancia a Urano', 'Distance from Uranus'), '190,900 km'], [L('Órbita', 'Orbit'), L('2.52 días', '2.52 days')]] },
  { id: 'umbriel', name: 'Umbriel', parent: 'urano', type: 'luna', radius: 584.7, tex: 'umbriel', max: 2, style: 'ice', px: 2, color: '#8d8f93', gain: 1.0, spin: 0, equatorial: true, el: sat(266000, 0.0039, 84.709, 12.469, 0.128, 33.485, 4.144177), phase: 50,
    tagline: L('La más oscura', 'The darkest one'), body: [L('Refleja solo el 16 % de la luz. El anillo claro del cráter Wunda, cerca del ecuador, sigue sin explicación definitiva.', 'It reflects only 16% of the light. The bright ring in Wunda crater, near the equator, still has no definitive explanation.')],
    facts: [[L('Radio', 'Radius'), '584.7 km'], [L('Distancia a Urano', 'Distance from Uranus'), '266,000 km'], [L('Órbita', 'Orbit'), L('4.14 días', '4.14 days')]] },
  { id: 'titania', name: 'Titania', parent: 'urano', type: 'luna', radius: 788.4, tex: 'titania', max: 2, style: 'ice', px: 2.2, color: '#b9b1a8', gain: 1.2, spin: 0, equatorial: true, el: sat(436300, 0.0011, 284.4, 24.614, 0.079, 99.771, 8.705872), phase: 50,
    tagline: L('La mayor luna de Urano', 'The largest moon of Uranus'), body: [L('Messina Chasma, un cañón de 1,500 km, se abrió cuando el agua interior se congeló y se expandió. Como todas las lunas de Urano, toma su nombre de Shakespeare o de Pope.', 'Messina Chasma, a 1,500 km canyon, opened when the water inside froze and expanded. Like all the moons of Uranus, it takes its name from Shakespeare or Pope.')],
    facts: [[L('Radio', 'Radius'), '788.4 km'], [L('Distancia a Urano', 'Distance from Uranus'), '436,300 km'], [L('Órbita', 'Orbit'), L('8.71 días', '8.71 days')]] },
  { id: 'oberon', name: L('Oberón', 'Oberon'), parent: 'urano', type: 'luna', radius: 761.4, tex: 'oberon', max: 2, style: 'ice', px: 2.2, color: '#a89c92', gain: 1.25, spin: 0, equatorial: true, el: sat(583500, 0.0014, 104.4, 283.088, 0.068, 279.771, 13.463239), phase: 50,
    tagline: L('La luna exterior de Urano', 'The outermost large moon of Uranus'), body: [L('Conserva la superficie más craterizada del sistema uraniano, con material oscuro en el fondo de los cráteres y una montaña de unos 11 km.', 'It keeps the most cratered surface in the Uranian system, with dark material on the crater floors and a mountain about 11 km high.')],
    facts: [[L('Radio', 'Radius'), '761.4 km'], [L('Distancia a Urano', 'Distance from Uranus'), '583,500 km'], [L('Órbita', 'Orbit'), L('13.46 días', '13.46 days')]] },
  { id: 'triton', name: L('Tritón', 'Triton'), parent: 'neptuno', type: 'luna', radius: 1353.4, tex: 'triton', max: 4, style: 'ice', px: 2.6, color: '#e2cdc4', gain: 1.0, spin: 0, equatorial: true, el: sat(354759, 0, 66.142, 352.257, 156.865, 177.608, 5.876854), phase: 50,
    tagline: L('Un mundo capturado que orbita al revés', 'A captured world that orbits backwards'), body: [L('Su órbita retrógrada delata que fue un objeto del cinturón de Kuiper atrapado por Neptuno. A −235 °C, Voyager 2 vio géiseres de nitrógeno de 8 km de altura. Las mareas lo acercan sin remedio: en unos 3,600 millones de años será un anillo.', 'Its retrograde orbit gives it away as a Kuiper belt object captured by Neptune. At −235 °C, Voyager 2 saw nitrogen geysers 8 km high. Tides are pulling it in with no way back: in about 3.6 billion years it will be a ring.')],
    facts: [[L('Radio', 'Radius'), '1,353.4 km'], [L('Distancia a Neptuno', 'Distance from Neptune'), '354,759 km'], [L('Órbita', 'Orbit'), L('5.88 días, retrógrada', '5.88 days, retrograde')], [L('Temperatura', 'Temperature'), '−235 °C']] },
  { id: 'caronte', name: L('Caronte', 'Charon'), parent: 'pluton', type: 'luna', radius: 606, tex: 'charon', max: 4, normal: 'charon-normal', relief: 1.5, style: 'ice', px: 2.6, color: '#b8b0ab', gain: 1.25, spin: 0, equatorial: true, el: sat(19591, 0.0002, 146.106, 131.07, 0.08, 26.928, 6.38723), phase: 50,
    tagline: L('La otra mitad del planeta doble', 'The other half of the double planet'), body: [L('Mide la mitad que Plutón. La mancha rojiza de su polo norte, Mordor Macula, es metano escapado de Plutón que se congela aquí y se transforma en tolinas.', 'It is half the size of Pluto. The reddish stain at its north pole, Mordor Macula, is methane that escaped from Pluto, freezes here and turns into tholins.')],
    facts: [[L('Radio', 'Radius'), '606 km'], [L('Distancia a Plutón', 'Distance from Pluto'), '19,591 km'], [L('Órbita', 'Orbit'), L('6.39 días', '6.39 days')]] },
  // ---------------------------------------------------------------- cometas
  {
    id: 'halley', name: L('Cometa Halley', 'Halley\'s Comet'), type: 'cometa', radius: 5.5, shape: [1.4, 0.72, 0.75], tex: '67p', max: 2, style: 'rock', px: 2, color: '#bfe3f2', gain: 5, spin: 52.8, phase: 60, view: 5,
    el: { a: 17.941 * AU, e: 0.96728, i: 162.242, node: 58.42, peri: 111.33, M: 0, P: 75.32 * YR, epoch: J(2446470.95) },
    tagline: L('El cometa que se ve una vez en la vida', 'The comet you see once in a lifetime'), alias: '1P Halley',
    body: [L('Edmund Halley predijo su regreso en 1705 y demostró que los cometas obedecen a la gravedad. Pasó por el punto más lejano de su órbita en diciembre de 2023 y ya viene de vuelta: brillará en nuestro cielo a mediados de 2061. Adelanta el reloj hasta entonces para ver cómo le crece la cola.', 'Edmond Halley predicted its return in 1705 and proved that comets obey gravity. It passed the farthest point of its orbit in December 2023 and is already on its way back: it will shine in our sky in mid-2061. Run the clock forward to then and watch its tail grow.')],
    facts: [[L('Núcleo', 'Nucleus'), '15 × 8 km'], [L('Órbita', 'Orbit'), L('≈ 76 años, retrógrada', '≈ 76 years, retrograde')], [L('Perihelio', 'Perihelion'), L('0.586 ua', '0.586 au')], [L('Afelio', 'Aphelion'), L('35 ua', '35 au')], [L('Próximo paso', 'Next return'), L('julio de 2061', 'July 2061')]],
    note: L('El núcleo usa el mapa del cometa 67P como aproximación.', 'The nucleus uses the map of comet 67P as an approximation.'),
  },
  {
    id: '67p', name: L('67P/Churiúmov-Guerasimenko', '67P/Churyumov–Gerasimenko'), type: 'cometa', radius: 2, shape: [1.25, 0.8, 0.9], tex: '67p', max: 2, style: 'rock', px: 1.8, color: '#c9d9df', gain: 5, spin: 12.4, phase: 60, view: 5,
    el: dwarf(3.463061, 0.641022, 7.04064, 50.1471, 12.77977, 303.09922, 6.4446365, 2456875.5),
    tagline: L('El primer cometa en el que nos posamos', 'The first comet we ever landed on'),
    body: [L('La sonda europea Rosetta lo acompañó durante dos años y el 12 de noviembre de 2014 soltó el módulo Philae sobre su superficie. Encontró glicina, un aminoácido, y oxígeno molecular.', 'Europe\'s Rosetta probe traveled with it for two years, and on November 12, 2014 it released the Philae lander onto its surface. It found glycine, an amino acid, and molecular oxygen.')],
    facts: [[L('Tamaño', 'Size'), '4.3 × 2.6 × 2.1 km'], [L('Órbita', 'Orbit'), L('6.44 años', '6.44 years')], [L('Perihelio', 'Perihelion'), L('1.24 ua', '1.24 au')], [L('Densidad', 'Density'), '0.53 g/cm³']],
    note: L('La forma de dos lóbulos se representa como un elipsoide.', 'Its two-lobed shape is represented as an ellipsoid.'),
  },
];

export interface Probe { id: string; name: string; ra: number; dec: number; au: number; rate: number; epoch: number; tagline: string; body: string; facts: Fact[] }
/** Sondas interestelares: dirección asintótica, distancia en la época y velocidad radial (ua/año). */
export const PROBES: Probe[] = [
  { id: 'voyager1', name: 'Voyager 1', ra: 258.0, dec: 12.1, au: 163.0, rate: 3.57, epoch: Date.UTC(2024, 0, 1), tagline: L('El objeto humano más lejano', 'The most distant human-made object'),
    body: L('Salió de la Tierra en 1977 y cruzó la heliopausa en agosto de 2012. Lleva un disco de oro con saludos en 55 idiomas y una fotografía de 1990 en la que la Tierra es un punto azul pálido.', 'It left Earth in 1977 and crossed the heliopause in August 2012. It carries a golden record with greetings in 55 languages, and in 1990 it took the photograph in which Earth is a pale blue dot.'),
    facts: [[L('Lanzamiento', 'Launch'), L('5 de septiembre de 1977', 'September 5, 1977')], [L('Velocidad', 'Speed'), L('17 km/s (3.57 ua/año)', '17 km/s (3.57 au/year)')], [L('Medio interestelar desde', 'In interstellar space since'), L('25 de agosto de 2012', 'August 25, 2012')], [L('Potencia', 'Power'), L('generador de plutonio', 'plutonium generator')]] },
  { id: 'voyager2', name: 'Voyager 2', ra: 301.5, dec: -59.2, au: 136.0, rate: 3.17, epoch: Date.UTC(2024, 0, 1), tagline: L('La única nave que visitó Urano y Neptuno', 'The only spacecraft to visit Uranus and Neptune'),
    body: L('Aprovechó una alineación planetaria que ocurre cada 176 años para visitar los cuatro gigantes con una sola nave. Entró en el espacio interestelar en noviembre de 2018.', 'It took advantage of a planetary alignment that happens every 176 years to visit all four giants with a single spacecraft. It entered interstellar space in November 2018.'),
    facts: [[L('Lanzamiento', 'Launch'), L('20 de agosto de 1977', 'August 20, 1977')], [L('Velocidad', 'Speed'), L('15.4 km/s (3.17 ua/año)', '15.4 km/s (3.17 au/year)')], [L('Urano', 'Uranus'), L('24 de enero de 1986', 'January 24, 1986')], [L('Neptuno', 'Neptune'), L('25 de agosto de 1989', 'August 25, 1989')]] },
  { id: 'newhorizons', name: 'New Horizons', ra: 289.5, dec: -20.5, au: 58.3, rate: 2.89, epoch: Date.UTC(2024, 0, 1), tagline: L('La nave que nos mostró Plutón', 'The spacecraft that showed us Pluto'),
    body: L('Tardó nueve años y medio en llegar a Plutón, y lo sobrevoló en 2015. En 2019 pasó junto a Arrokoth, el objeto más lejano y primitivo jamás visitado.', 'It took nine and a half years to reach Pluto and flew past it in 2015. In 2019 it passed Arrokoth, the most distant and primitive object ever visited.'),
    facts: [[L('Lanzamiento', 'Launch'), L('19 de enero de 2006', 'January 19, 2006')], [L('Velocidad', 'Speed'), '13.7 km/s'], [L('Plutón', 'Pluto'), L('14 de julio de 2015', 'July 14, 2015')], ['Arrokoth', L('1 de enero de 2019', 'January 1, 2019')]] },
];
