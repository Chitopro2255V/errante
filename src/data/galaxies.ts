import type { Fact } from '../core/types';
import type { GalaxyLook } from '../scene/galaxy';

export interface GalaxyData {
  id: string;
  /** Nombre en el catálogo (OpenNGC). */
  key?: string;
  name: string;
  alias?: string;
  tagline: string;
  body: string[];
  facts?: Fact[];
  look?: Partial<GalaxyLook>;
  /** Posición propia cuando no está en el catálogo: RA, Dec (grados), distancia (Mpc) y radio (kpc). */
  at?: [ra: number, dec: number, mpc: number, kpc: number];
  hubble?: string;
  /** Orientación medida que sustituye a la del catálogo: hacia dónde se inclina la normal (ángulo de posición, grados) e inclinación. */
  pole?: [pa: number, inc: number];
  /** Ángulo del mirador interior dentro del disco (radianes). */
  inside?: number;
  elev?: number;
  view?: number;
  related?: string[];
  prio?: number;
}

export const MILKY_WAY: GalaxyData = {
  id: 'via-lactea', name: 'Vía Láctea', alias: 'Milky Way galaxia', tagline: 'Nuestra galaxia: una espiral barrada de unos 200,000 millones de estrellas',
  body: [
    'El Sol gira alrededor de su centro a unos 230 km/s y tarda cerca de 230 millones de años en dar una vuelta. La última vez que estuvimos en este punto de la órbita empezaban los dinosaurios.',
    'Nadie la ha visto desde fuera. Los brazos que ves siguen las distancias medidas por radiotelescopios a nubes donde nacen estrellas masivas (Reid y colaboradores, 2019); el lado opuesto al Sol, oculto tras el centro, es una extrapolación.',
  ],
  facts: [['Tipo', 'Espiral barrada (SBbc)'], ['Diámetro del disco', '≈ 100,000 años luz'], ['Espesor del disco delgado', '≈ 1,000 años luz'], ['Estrellas', '100,000 a 400,000 millones'], ['Masa total', '≈ 1.2 billones de soles'], ['Distancia del Sol al centro', '26,670 años luz'], ['Edad', '≈ 13,600 millones de años']],
  look: { kind: 3, seed: 3.3, rd: 0.24, hz: 0.0125, bulge: 0.55, bulgeR: 0.07, bulgeFlat: 0.62, bar: 0.29, barAngle: 0.47, young: 1.15, hii: 0.75, dust: 1, gain: 1 },
  related: ['sgr-a', 'andromeda', 'gran-nube-de-magallanes', 'nebulosa-de-orion'], prio: 100,
};

export const GALAXIES: GalaxyData[] = [
  {
    id: 'andromeda', key: 'NGC0224', name: 'Andrómeda', alias: 'M31 Andromeda NGC 224', tagline: 'La gran espiral vecina, en rumbo hacia nosotros',
    body: [
      'Es el objeto más lejano que se distingue a simple vista: la luz que llega hoy salió cuando apenas aparecían los primeros humanos del género Homo.',
      'Se acerca a unos 110 km/s. Las medidas más recientes de Gaia y Hubble dejan en cerca del 50 % la probabilidad de que choque con la Vía Láctea en los próximos 10,000 millones de años; antes se daba por segura.',
    ],
    facts: [['Estrellas', '≈ 1 billón'], ['Agujero negro central', '≈ 140 millones de soles'], ['Velocidad', '110 km/s hacia nosotros']],
    // El lado noroeste es el cercano y el noreste se aleja: la normal del giro cae hacia el sureste.
    pole: [128, 77.5],
    look: { kind: 5, arms: 2, pitch: 8.5, floc: 0.5, bulge: 0.75, bulgeR: 0.085, rd: 0.27, young: 0.8, hii: 0.5, dust: 1.2, seed: 31, spin: 1 }, related: ['m31-agujero', 'ngc-206', 'v1-de-hubble', 'nova-m31n-2008-12a', 'mayall-ii', 'm32', 'm110', 'triangulo', 'via-lactea'], prio: 95,
  },
  {
    id: 'triangulo', key: 'NGC0598', name: 'Galaxia del Triángulo', alias: 'M33 Triangulum', tagline: 'La tercera grande del Grupo Local',
    body: ['Espiral pequeña y muy activa, sin bulbo apreciable ni un agujero negro central detectable: si lo tiene, no llega a 1,500 soles. Alberga NGC 604, una de las guarderías de estrellas más grandes que se conocen, 40 veces mayor que la parte visible de la nebulosa de Orión.'],
    look: { arms: 3, pitch: 27, floc: 0.85, bulge: 0.07, bulgeR: 0.04, rd: 0.33, young: 1.35, hii: 1.4, dust: 0.75, seed: 33 }, related: ['andromeda', 'via-lactea'], prio: 80,
  },
  {
    id: 'gran-nube-de-magallanes', name: 'Gran Nube de Magallanes', alias: 'LMC Large Magellanic Cloud', at: [80.894, -69.756, 0.0496, 5.2], hubble: 'SBm', tagline: 'Galaxia satélite de la Vía Láctea',
    body: ['Visible sin telescopio desde el hemisferio sur. En 1987 estalló en ella la supernova más cercana en casi cuatro siglos, SN 1987A, y sus neutrinos se detectaron en la Tierra horas antes que la luz.', 'Contiene la nebulosa de la Tarántula: puesta en el lugar de la de Orión, proyectaría sombras en la Tierra.'],
    look: { kind: 2, bar: 0.34, barAngle: 0.4, rd: 0.33, hz: 0.045, bulge: 0.12, bulgeR: 0.09, young: 1.3, hii: 1.6, dust: 0.6, gain: 0.8, seed: 12 }, related: ['nebulosa-tarantula', 'pequena-nube-de-magallanes', 'via-lactea'], prio: 78,
  },
  {
    id: 'pequena-nube-de-magallanes', key: 'NGC0292', name: 'Pequeña Nube de Magallanes', alias: 'SMC NGC 292', tagline: 'Satélite de la Vía Láctea, deformada por las mareas',
    body: ['Al estudiar aquí las estrellas cefeidas, Henrietta Swan Leavitt descubrió en 1912 la relación entre su periodo y su brillo. Esa regla permitió medir por primera vez la distancia a otras galaxias.'],
    look: { kind: 2, bar: 0.2, rd: 0.3, hz: 0.09, bulge: 0.05, young: 1.1, hii: 0.9, dust: 0.3, gain: 0.36, seed: 22 }, related: ['gran-nube-de-magallanes', 'via-lactea'], prio: 70,
  },
  { id: 'm32', key: 'NGC0221', name: 'M32', tagline: 'Elíptica enana y compacta junto a Andrómeda', body: ['Podría ser el núcleo desnudo de una galaxia mayor, a la que Andrómeda arrancó las capas externas hace unos 2,000 millones de años.'], related: ['andromeda'], prio: 45 },
  { id: 'm110', key: 'NGC0205', name: 'M110', tagline: 'Satélite de Andrómeda', body: ['Es una elíptica enana con algo de polvo y estrellas jóvenes en el centro, algo raro en galaxias de su tipo.'], related: ['andromeda'], prio: 44 },
  {
    id: 'remolino', key: 'NGC5194', name: 'Galaxia Remolino', alias: 'M51 Whirlpool', tagline: 'La primera en la que se vio una estructura espiral',
    body: ['Lord Rosse dibujó sus brazos en 1845, ocho décadas antes de saberse que había otras galaxias. Su compañera NGC 5195, que la atraviesa y la rodea, refuerza las ondas de densidad que forman esos brazos tan definidos.'],
    look: { arms: 2, pitch: 19, floc: 0.08, bulge: 0.42, bulgeR: 0.06, rd: 0.3, young: 1.35, hii: 1.35, dust: 1.3, seed: 51 }, related: ['ngc5195', 'molinete'], prio: 82,
  },
  { id: 'ngc5195', key: 'NGC5195', name: 'NGC 5195', tagline: 'La compañera de la Galaxia Remolino', body: ['Pasó por el disco de M51 hace unos cientos de millones de años. Hoy está ligeramente detrás, y los carriles de polvo de su vecina se recortan sobre ella.'], look: { young: 0.15, hii: 0, dust: 0.7 }, related: ['remolino'], prio: 40 },
  {
    id: 'm87', key: 'NGC4486', name: 'M87', alias: 'Virgo A Messier 87', tagline: 'Elíptica gigante en el corazón del cúmulo de Virgo',
    body: ['Tiene varios billones de estrellas y unos 12,000 cúmulos globulares; la Vía Láctea apenas ronda los 160. De su centro sale un chorro de plasma de 5,000 años luz lanzado casi a la velocidad de la luz.', 'Su agujero negro fue el primero en ser fotografiado, en 2019.'],
    look: { kind: 1, q: 0.88, gain: 1.05 }, facts: [['Agujero negro central', '6,500 millones de soles']], related: ['m87-agujero', 'cumulo-de-virgo'], prio: 84,
  },
  {
    id: 'sombrero', key: 'NGC4594', name: 'Galaxia del Sombrero', alias: 'M104 Sombrero', tagline: 'Un bulbo enorme cruzado por un anillo de polvo',
    body: ['Mezcla rasgos de espiral y de elíptica. En su centro hay un agujero negro de unos mil millones de soles, y en el anillo de polvo se concentra casi todo su gas frío.'],
    look: { arms: 0, floc: 1, bulge: 1.15, bulgeR: 0.17, bulgeFlat: 0.72, rd: 0.3, young: 0.12, hii: 0, dust: 1.5, ring: 1.4, hz: 0.012, seed: 104 }, prio: 80,
  },
  {
    id: 'cigarro', key: 'NGC3034', name: 'Galaxia del Cigarro', alias: 'M82 Cigar', tagline: 'Fábrica de estrellas con viento galáctico',
    body: ['El paso cercano de M81 desató un brote de formación estelar diez veces más intenso que el de toda la Vía Láctea. Las supernovas expulsan hidrógeno caliente en dos conos rojos, perpendiculares al disco.'],
    look: { kind: 2, bar: 0.0, rd: 0.26, hz: 0.026, bulge: 0.3, bulgeR: 0.06, young: 0.42, hii: 0.7, dust: 1.6, outflow: 0.55, gain: 0.8, seed: 82 }, elev: 12, related: ['bode'], prio: 74,
  },
  { id: 'bode', key: 'NGC3031', name: 'Galaxia de Bode', alias: 'M81', tagline: 'Espiral de brazos nítidos en la Osa Mayor', body: ['Una de las espirales más brillantes del cielo. Sirvió para calibrar la escala de distancias con las cefeidas del telescopio Hubble.'], look: { arms: 2, pitch: 13, floc: 0.18, bulge: 0.72, bulgeR: 0.09, young: 0.9, hii: 0.55, seed: 81 }, related: ['cigarro'], prio: 72 },
  {
    id: 'centaurus-a', key: 'NGC5128', name: 'Centaurus A', alias: 'NGC 5128', tagline: 'Dos galaxias a medio fundir',
    body: ['La banda oscura es el resto de una espiral que esta elíptica se tragó. Su agujero negro, de 55 millones de soles, alimenta chorros de radio que abarcarían en el cielo 16 lunas llenas en fila.'],
    look: { arms: 0, floc: 1, bulge: 1.35, bulgeR: 0.19, bulgeFlat: 0.93, rd: 0.17, young: 0.3, hii: 0.35, dust: 2.4, ring: 0.3, hz: 0.028, seed: 128 }, prio: 76,
  },
  { id: 'molinete', key: 'NGC5457', name: 'Galaxia del Molinete', alias: 'M101 Pinwheel', tagline: 'Espiral de frente, más ancha que la Vía Láctea', body: ['Mide unos 170,000 años luz y su disco está descentrado por el tirón de galaxias vecinas. En 2023 estalló en uno de sus brazos SN 2023ixf, la supernova de colapso más cercana en una década.'], look: { arms: 4, pitch: 23, floc: 0.5, bulge: 0.14, bulgeR: 0.04, rd: 0.32, young: 1.35, hii: 1.3, dust: 0.85, seed: 101 }, related: ['remolino'], prio: 73 },
  { id: 'ngc1300', key: 'NGC1300', name: 'NGC 1300', tagline: 'La espiral barrada de manual', body: ['Su barra recta canaliza gas hacia el centro, donde se enrosca en una segunda espiral de 3,300 años luz. Los brazos nacen justo de las puntas de la barra.'], look: { arms: 2, pitch: 14, floc: 0.12, bar: 0.42, bulge: 0.45, bulgeR: 0.055, young: 1.05, hii: 0.9, dust: 1.15, rd: 0.3, seed: 130 }, prio: 70 },
  { id: 'ngc1365', key: 'NGC1365', name: 'NGC 1365', alias: 'Gran galaxia barrada', tagline: 'Gran espiral barrada en el cúmulo de Fornax', body: ['Mide unos 200,000 años luz, el doble que la Vía Láctea, y sus dos brazos nacen en las puntas de una barra enorme. Su agujero negro central gira casi a la máxima velocidad que permite la relatividad.'], look: { arms: 2, pitch: 17, floc: 0.15, bar: 0.34, bulge: 0.4, bulgeR: 0.06, young: 1.1, hii: 1, dust: 1.3, seed: 136 }, prio: 60 },
  { id: 'antennae', key: 'NGC4038', name: 'Las Antenas', alias: 'NGC 4038 NGC 4039 Antennae', tagline: 'Dos espirales en plena colisión', body: ['Empezaron a chocar hace unos 600 millones de años. Las estrellas casi nunca se tocan, pero el gas sí: se comprime y nacen miles de cúmulos. Las mareas gravitatorias arrancaron las dos colas largas que les dan nombre. Así podría verse la Vía Láctea si algún día se encuentra con Andrómeda.'], look: { kind: 4, young: 1.2, hii: 1.6, dust: 1.8, bulge: 0.0, bulgeR: 0.05, hz: 0.022, seed: 38 }, related: ['andromeda'], prio: 74 },
  { id: 'escultor', key: 'NGC0253', name: 'Galaxia del Escultor', alias: 'NGC 253 Sculptor', tagline: 'Espiral polvorienta con brote estelar', body: ['La descubrió Caroline Herschel en 1783 mientras buscaba cometas. Es una de las galaxias más brillantes fuera del Grupo Local.'], look: { arms: 2, pitch: 16, floc: 0.7, bar: 0.22, dust: 1.7, young: 1.1, hii: 1.1, seed: 253 }, prio: 62 },
  { id: 'molinete-austral', key: 'NGC5236', name: 'Molinete Austral', alias: 'M83', tagline: 'Espiral barrada en Hidra', body: ['Ha tenido seis supernovas registradas en el último siglo, más que casi cualquier otra galaxia conocida.'], look: { arms: 2, pitch: 17, floc: 0.35, bar: 0.24, young: 1.3, hii: 1.4, dust: 1.2, seed: 83 }, prio: 63 },
  { id: 'aguja', key: 'NGC4565', name: 'Galaxia de la Aguja', alias: 'NGC 4565 Needle', tagline: 'Una espiral vista exactamente de canto', body: ['Desde la Tierra solo vemos el filo de su disco. Rodéala: aquí puedes mirarla de frente, algo que ningún telescopio puede hacer.'], look: { arms: 2, pitch: 12, floc: 0.4, bar: 0.24, bulge: 0.6, dust: 1.4, seed: 456 }, prio: 58 },
  { id: 'ojo-negro', key: 'NGC4826', name: 'Galaxia del Ojo Negro', alias: 'M64 Black Eye', tagline: 'Una galaxia con dos discos que giran al revés', body: ['El gas exterior rota en sentido contrario al interior, huella de una galaxia pequeña absorbida hace más de mil millones de años.'], look: { arms: 2, pitch: 9, floc: 0.75, bulge: 0.85, bulgeR: 0.1, dust: 1.9, young: 0.5, hii: 0.5, seed: 64 }, prio: 57 },
  { id: 'm106', key: 'NGC4258', name: 'M106', alias: 'NGC 4258', tagline: 'La galaxia que ancla la escala de distancias', body: ['Máseres de agua giran alrededor de su agujero negro central. Midiendo sus órbitas se obtuvo su distancia por pura geometría, y con ella se calibran las demás.'], look: { arms: 2, pitch: 15, floc: 0.4, bar: 0.2, seed: 106 }, prio: 54 },
  { id: 'ic1101', key: 'IC1101', name: 'IC 1101', tagline: 'Una de las galaxias más grandes conocidas', body: ['Elíptica supergigante en el centro del cúmulo Abell 2029. Su halo difuso de estrellas se extiende por más de un millón de años luz, restos de docenas de galaxias devoradas.'], look: { kind: 1, q: 0.62, gain: 0.95 }, prio: 60 },
  { id: 'ngc1275', key: 'NGC1275', name: 'Perseus A', alias: 'NGC 1275', tagline: 'Gigante del cúmulo de Perseo', body: ['Su agujero negro infla burbujas en el gas del cúmulo y genera ondas de presión: un si bemol 57 octavas por debajo del do central.'], look: { kind: 1, q: 0.86 }, related: ['cumulo-de-perseo'], prio: 52 },
  { id: 'ngc2207', key: 'NGC2207', name: 'NGC 2207', tagline: 'Espiral en un roce lento con su vecina IC 2163', body: ['En unos mil millones de años las dos serán una sola galaxia.'], look: { arms: 2, pitch: 20, floc: 0.3, bar: 0.16, young: 1.1, hii: 1, seed: 220 }, prio: 42 },
  { id: 'fuegos-artificiales', key: 'NGC6946', name: 'Galaxia de los Fuegos Artificiales', alias: 'NGC 6946', tagline: 'Diez supernovas en cien años', body: ['Es la galaxia con más supernovas observadas: diez entre 1917 y 2017. La Vía Láctea tiene en promedio una o dos por siglo.'], look: { arms: 4, pitch: 24, floc: 0.6, young: 1.4, hii: 1.5, bulge: 0.12, bar: 0.12, seed: 694 }, prio: 56 },
];

export interface StructureData { id: string; name: string; alias?: string; at: [number, number, number]; r: number; tagline: string; body: string[]; facts: Fact[]; related?: string[]; min: number; max: number; view?: number; prio: number; note?: string }

/** Cúmulos y estructuras. Distancias y radios en Mpc; min/max: distancia de cámara a la que se muestra el nombre. */
export const STRUCTURES: StructureData[] = [
  { id: 'grupo-local', name: 'Grupo Local', at: [10.68, 41.27, 0.38], r: 1.1, tagline: 'Nuestro vecindario: unas cien galaxias', body: ['Andrómeda y la Vía Láctea concentran casi toda la masa; el resto son enanas que orbitan a una de las dos. La gravedad lo mantiene unido, y por eso la expansión del universo no lo separa.'], facts: [['Diámetro', '≈ 10 millones de años luz'], ['Galaxias', 'más de 80 conocidas'], ['Masa', '≈ 2 billones de soles']], related: ['via-lactea', 'andromeda', 'triangulo', 'cumulo-de-virgo'], min: 2.6, max: 30, view: 3, prio: 92 },
  { id: 'cumulo-de-virgo', name: 'Cúmulo de Virgo', alias: 'Virgo cluster', at: [187.7, 12.39, 16.5], r: 2.2, tagline: 'El gran cúmulo más cercano', body: ['Más de 1,300 galaxias con M87 en el centro. Entre ellas hay gas a decenas de millones de grados que pesa más que todas sus estrellas juntas.'], facts: [['Distancia', '54 millones de años luz'], ['Masa', '≈ 1,200 billones de soles']], related: ['m87', 'laniakea'], min: 3, max: 160, prio: 90 },
  { id: 'cumulo-de-fornax', name: 'Cúmulo de Fornax', at: [54.62, -35.45, 19.3], r: 1.2, tagline: 'El segundo cúmulo rico más cercano', body: ['Compacto y maduro, con la elíptica NGC 1399 en el centro y la barrada NGC 1365 cayendo hacia él.'], facts: [['Distancia', '62 millones de años luz']], related: ['ngc1365'], min: 3, max: 90, prio: 70 },
  { id: 'cumulo-de-perseo', name: 'Cúmulo de Perseo', at: [49.95, 41.51, 72], r: 2.6, tagline: 'Uno de los objetos más masivos del universo cercano', body: ['Miles de galaxias envueltas en gas tan caliente que solo se ve en rayos X, donde es el cúmulo más brillante del cielo.'], facts: [['Distancia', '240 millones de años luz']], related: ['ngc1275'], min: 8, max: 260, prio: 76 },
  { id: 'cumulo-de-coma', name: 'Cúmulo de Coma', at: [194.95, 27.98, 100], r: 3.2, tagline: 'Donde apareció la materia oscura', body: ['En 1933 Fritz Zwicky notó que sus galaxias se movían demasiado rápido para la masa visible. Propuso que había «materia oscura». Tardaron cuarenta años en tomarlo en serio.'], facts: [['Distancia', '330 millones de años luz'], ['Galaxias', 'más de 1,000 identificadas']], min: 8, max: 320, prio: 80 },
  { id: 'gran-atractor', name: 'Gran Atractor', alias: 'Great Attractor Norma', at: [243.6, -60.9, 68], r: 7, tagline: 'Hacia aquí caemos, y casi no podemos verlo', body: ['La Vía Láctea y miles de galaxias se desvían hacia esta región a unos 600 km/s. Está detrás del disco de nuestra propia galaxia, que tapa la vista; solo se estudia en rayos X, infrarrojo y radio.'], facts: [['Distancia', '≈ 220 millones de años luz'], ['Objeto principal', 'Cúmulo de Norma (Abell 3627)']], related: ['laniakea', 'supercumulo-de-shapley'], min: 25, max: 420, prio: 74 },
  { id: 'laniakea', name: 'Laniakea', alias: 'supercúmulo', at: [236, -48, 45], r: 78, tagline: 'Nuestro supercúmulo: «cielo inmenso» en hawaiano', body: ['Abarca unas 100,000 galaxias cuyos movimientos, descontada la expansión del universo, confluyen en el Gran Atractor. Se definió en 2014 midiendo hacia dónde se mueve cada galaxia, no solo dónde está.'], facts: [['Diámetro', '≈ 520 millones de años luz'], ['Masa', '≈ 100,000 billones de soles']], related: ['gran-atractor', 'cumulo-de-virgo', 'grupo-local'], note: 'Las líneas de galaxias que parecen apuntar hacia nosotros son un efecto real de los datos, los «dedos de Dios»: la velocidad propia dentro de cada cúmulo falsea la distancia calculada con el corrimiento al rojo.', min: 110, max: 900, view: 2.7, prio: 88 },
  { id: 'supercumulo-de-shapley', name: 'Supercúmulo de Shapley', at: [202, -31, 200], r: 26, tagline: 'La mayor concentración de galaxias del universo cercano', body: ['Más de 8,000 galaxias en 25 cúmulos. Su gravedad explica buena parte del movimiento que se atribuía solo al Gran Atractor.'], facts: [['Distancia', '650 millones de años luz']], related: ['gran-atractor'], min: 60, max: 800, prio: 72 },
  { id: 'vacio-de-bootes', name: 'Vacío de Boötes', alias: 'Gran Vacío Bootes', at: [221, 26, 215], r: 50, tagline: 'Un hueco casi sin galaxias', body: ['Una esfera de 330 millones de años luz de diámetro donde solo se han encontrado unas 60 galaxias; en una región normal de ese tamaño habría miles. Si la Vía Láctea estuviera en el centro, no habríamos sabido de otras galaxias hasta los años sesenta.'], facts: [['Diámetro', '330 millones de años luz'], ['Distancia al centro', '≈ 700 millones de años luz']], min: 90, max: 900, prio: 71, note: 'Las galaxias a esta distancia proceden en parte de la simulación; el vacío se señala en su posición real.' },
];

const HUB: [RegExp, string][] = [
  [/^E-S0|^S0-a|^S0/, 'Lenticular'], [/^E/, 'Elíptica'], [/^SAB(\w*)/, 'Espiral con barra débil'], [/^SB(\w*)/, 'Espiral barrada'], [/^S/, 'Espiral'], [/^I/, 'Irregular'],
];
export function hubbleName(h: string): string {
  if (!h) return 'Sin clasificar';
  for (const [re, n] of HUB) if (re.test(h)) return `${n} (${h.replace('?', '')})`;
  return h;
}
export const TYPE_BODY = [
  'Galaxia elíptica: un enjambre de estrellas viejas en órbitas sin un plano común, con muy poco gas para formar otras nuevas. Muchas se armaron al fundirse galaxias más pequeñas.',
  'Galaxia lenticular: conserva el disco de una espiral, pero ya perdió o gastó casi todo su gas y sus brazos se borraron.',
  'Espiral de brazos muy cerrados y bulbo grande, dominada por estrellas viejas y amarillentas.',
  'Espiral de brazos definidos, con equilibrio entre un bulbo de estrellas viejas y un disco donde siguen naciendo otras.',
  'Espiral de brazos abiertos y bulbo pequeño. Las manchas rosadas son nubes de hidrógeno iluminadas por estrellas recién nacidas.',
  'Galaxia irregular: sin simetría clara, suele ser pequeña, rica en gas y activa formando estrellas.',
  'Espiral barrada de brazos cerrados. La barra es una onda de estrellas que empuja gas hacia el centro.',
  'Espiral barrada: los brazos nacen en los extremos de una barra de estrellas. La Vía Láctea es de este grupo.',
  'Espiral barrada de brazos abiertos, con mucha formación estelar en el disco.',
];
