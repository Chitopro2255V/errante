import type { Fact } from '../core/types';
import type { StarData } from './stars';

export interface HoleData {
  id: string; name: string; alias?: string; at?: [number, number, number]; /** Galaxia anfitriona: se coloca en su centro. */ host?: string; /** Compañera de una estrella. */ star?: StarData;
  mass: number; /** Disco: radio interior y exterior (radios de Schwarzschild), temperatura aparente, brillo. */ disk: [number, number, number, number]; jet?: number; incl: [number, number, number];
  tagline: string; body: string[]; facts?: Fact[]; related?: string[]; prio: number; min?: number; max: number;
}
/** Masas en soles. at: RA, Dec (grados), distancia (pc). max: distancia de cámara (pc) hasta la que se etiqueta. */
export const HOLES: HoleData[] = [
  {
    id: 'sgr-a', name: 'Sagitario A*', alias: 'Sgr A* Sagittarius agujero negro centro galaxia', at: [266.41684, -29.00781, 8178], mass: 4.297e6, disk: [3, 13, 5200, 0.85], incl: [0.35, 0.85, 0.4], max: 30000, prio: 86,
    tagline: 'El agujero negro en el centro de la Vía Láctea',
    body: ['Durante tres décadas se siguieron estrellas que giran a su alrededor; una, S2, pasa a 7,650 km/s y completa su órbita en 16 años. Solo un objeto con 4.3 millones de masas solares en un espacio menor que la órbita de Mercurio lo explica. Andrea Ghez y Reinhard Genzel recibieron el Nobel por ello en 2020.', 'Hoy apenas come. El disco que ves está muy realzado: en realidad es una niebla tenue de gas caliente que se fotografió en ondas de radio en 2022.'],
    related: ['via-lactea', 'm87-agujero', 'cygnus-x-1'],
  },
  {
    id: 'm87-agujero', name: 'M87*', alias: 'Pōwehi agujero negro Virgo A Event Horizon', host: 'm87', mass: 6.5e9, disk: [3, 15, 5600, 1.1], jet: 1, incl: [0.28, 0.9, 0.33], max: 60000, prio: 88,
    tagline: 'El primer agujero negro fotografiado',
    body: ['El 10 de abril de 2019 el Telescopio del Horizonte de Sucesos publicó su silueta, un anillo de luz del tamaño de una dona en la Luna vista desde la Tierra. Hizo falta combinar radiotelescopios de cuatro continentes.', 'Su horizonte es más ancho que las órbitas de todos los planetas del sistema solar juntas. Lanza un chorro de plasma de miles de años luz.'],
    related: ['m87', 'sgr-a', 'ton-618'],
  },
  {
    id: 'm31-agujero', name: 'M31*', alias: 'Andrómeda agujero negro central núcleo', host: 'andromeda', mass: 1.4e8, disk: [3, 12, 5000, 0.55], incl: [-0.3, 0.9, 0.31], max: 15000, prio: 80,
    tagline: 'El agujero negro en el corazón de Andrómeda',
    body: ['Pesa unos 140 millones de soles, más de treinta veces lo que Sagitario A*. En las imágenes del Hubble el núcleo parece doble: es un anillo ovalado de estrellas viejas que gira a su alrededor y se amontona en un extremo.', 'Más cerca aún hay un disco de estrellas azules que nacieron hace unos 200 millones de años, donde nadie esperaba que pudieran formarse. Hoy apenas come: el disco de gas que ves está muy realzado.'],
    related: ['andromeda', 's-andromedae', 'sgr-a', 'm87-agujero'],
  },
  {
    id: 'ton-618', name: 'TON 618', alias: 'cuásar agujero negro más grande', at: [187.0987, 31.4772, 5.62e9], mass: 4.07e10, disk: [3, 17, 8200, 1.7], jet: 0.4, incl: [0.2, 0.94, 0.26], max: 7e9, min: 0, prio: 76,
    tagline: 'Uno de los agujeros negros más masivos conocidos',
    body: ['Es un cuásar: el gas que cae brilla como 140 billones de soles y oculta por completo a su galaxia. La luz que recibimos salió hace unos 10,400 millones de años.', 'El diámetro de su horizonte es unas 50 veces la distancia entre el Sol y Neptuno. A la luz le tomaría nueve días recorrerlo.'],
    facts: [['Corrimiento al rojo', 'z = 2.219'], ['Masa', '40,700 a 66,000 millones de soles según el método']], related: ['m87-agujero', 'universo-observable'],
  },
  {
    id: 'cygnus-x-1', name: 'Cygnus X-1', alias: 'Cisne X-1 HDE 226868', mass: 21.2, disk: [3, 16, 15000, 1.5], jet: 0.5, incl: [0.1, 0.9, 0.42], max: 900, prio: 74,
    star: { id: 'hde-226868', name: 'HDE 226868', at: [299.5903, 35.2016, 2220], T: 31000, R: 22.3, M: 40.6, L: 420000, tagline: 'La supergigante azul que alimenta a Cygnus X-1', body: ['Pierde gas por un viento intenso. Parte cae hacia el agujero negro, se calienta a millones de grados y brilla en rayos X.'] },
    tagline: 'El primer agujero negro aceptado como tal',
    body: ['Stephen Hawking apostó en 1974 con Kip Thorne a que no lo era, y en 1990 admitió que había perdido. Pesa 21 soles en una esfera de 125 km de diámetro y gira casi tan rápido como permite la física.', 'Le roba gas a una supergigante azul cada 5.6 días de órbita.'],
    related: ['hde-226868', 'gaia-bh1', 'sgr-a'],
  },
  {
    id: 'gaia-bh1', name: 'Gaia BH1', alias: 'agujero negro más cercano', mass: 9.62, disk: [3, 9, 4200, 0], incl: [0.1, 0.95, 0.2], max: 500, prio: 66,
    star: { id: 'gaia-bh1-estrella', name: 'Compañera de Gaia BH1', at: [262.1712, -0.5811, 480], T: 5850, R: 0.99, M: 0.93, tagline: 'Una estrella como el Sol que gira alrededor de nada visible', body: ['Su vaivén, medido por el satélite Gaia, delató al agujero negro.'] },
    tagline: 'El agujero negro más cercano que se conoce',
    body: ['Está a 1,560 años luz y es completamente oscuro: no tiene gas alrededor. Lo que ves es solo cómo dobla la luz de las estrellas de fondo.', 'Se descubrió en 2022 porque una estrella parecida al Sol gira cada 186 días alrededor de un punto donde no hay nada.'],
    related: ['gaia-bh1-estrella', 'cygnus-x-1'],
  },
];
export const HOLE_ORBIT: Record<string, { a: number; e: number; P: number }> = { 'cygnus-x-1': { a: 0.244, e: 0.019, P: 5.6 }, 'gaia-bh1': { a: 1.4, e: 0.45, P: 185.6 } };

export interface PulsarData { id: string; name: string; alias?: string; at: [number, number, number]; P: number; tagline: string; body: string[]; facts?: Fact[]; related?: string[]; prio: number; magnetar?: boolean }
export const PULSARS: PulsarData[] = [
  { id: 'pulsar-del-cangrejo', name: 'Púlsar del Cangrejo', alias: 'Crab PSR B0531+21', at: [83.6331, 22.0145, 2000], P: 0.0335, prio: 62, tagline: 'Una estrella de neutrones que gira 30 veces por segundo', body: ['Es lo que quedó de la supernova que astrónomos chinos anotaron el 4 de julio de 1054, visible de día durante 23 días. Más masa que el Sol comprimida en una bola de 24 km.', 'Al frenarse pierde energía equivalente a 100,000 soles, y esa energía es la que ilumina toda la nebulosa.'], related: ['nebulosa-del-cangrejo', 'pulsar-de-vela'] },
  { id: 'pulsar-de-vela', name: 'Púlsar de Vela', alias: 'PSR B0833-45', at: [128.8359, -45.1764, 287], P: 0.0893, prio: 56, tagline: 'Once vueltas por segundo, con tropiezos', body: ['De vez en cuando se acelera de golpe. Esos saltos revelan que su interior es un superfluido que gira a otro ritmo que la corteza.'], related: ['pulsar-del-cangrejo'] },
  { id: 'cp-1919', name: 'CP 1919', alias: 'PSR B1919+21 LGM-1 primer púlsar', at: [290.4367, 21.884, 300], P: 1.3373, prio: 54, tagline: 'El primer púlsar', body: ['Jocelyn Bell Burnell lo descubrió en 1967. La señal era tan regular que la apodaron LGM-1, por «hombrecitos verdes». El Nobel de 1974 se lo dieron a su director de tesis y no a ella. Su gráfica de pulsos es la portada de Unknown Pleasures, de Joy Division.'], related: ['pulsar-del-cangrejo'] },
  { id: 'magnetar-sgr-1806', name: 'SGR 1806−20', alias: 'magnetar', at: [272.1639, -20.411, 8700], P: 7.55, prio: 55, magnetar: true, tagline: 'Magnetar: el campo magnético más intenso conocido', body: ['El 27 de diciembre de 2004 un temblor en su corteza liberó en una décima de segundo más energía que el Sol en 150,000 años. Llegó a alterar la ionosfera de la Tierra desde el otro lado de la galaxia.', 'Su campo magnético borraría una tarjeta de crédito desde la mitad de la distancia a la Luna.'], related: ['pulsar-de-vela'] },
];

export type NebKind = 'emisión' | 'planetaria' | 'supernova' | 'cúmulo' | 'asociación' | 'globular';
export const NEB_TYPE: Record<NebKind, string> = { emisión: 'Nebulosa de emisión', planetaria: 'Nebulosa planetaria', supernova: 'Remanente de supernova', cúmulo: 'Cúmulo abierto', asociación: 'Asociación estelar', globular: 'Cúmulo globular' };
export interface NebulaData {
  id: string; name: string; alias?: string; at: [number, number, number]; /** Radio (pc). */ r: number; kind: NebKind; tagline: string; body: string[]; facts: Fact[]; related?: string[]; prio: number; max?: number;
  /** Sombreado: 0 región H II con cavidad, 1 cáscara o anillo, 2 filamentos de supernova, 3 reflexión con cúmulo, 4 pilares, 5 bipolar, 6 cúmulo globular. */
  mode: number; c0: [number, number, number]; c1: [number, number, number]; c2: [number, number, number]; axis?: [number, number, number]; dens?: number; dust?: number; gain?: number; stars?: number; view?: number; central?: { T: number; R: number; name: string };
}
export const NEBULAE: NebulaData[] = [
  { id: 'nebulosa-de-orion', name: 'Nebulosa de Orión', alias: 'M42 Orion', at: [83.8187, -5.3897, 412], r: 3.7, kind: 'emisión', mode: 0, c0: [1, 0.28, 0.36], c1: [0.36, 0.72, 0.78], c2: [1, 0.62, 0.44], dens: 1.15, dust: 1.2, stars: 90, tagline: 'La guardería de estrellas grande más cercana', body: ['Se ve a simple vista como una mancha en la espada de Orión. Cuatro estrellas jóvenes, el Trapecio, excavaron con su luz la cavidad brillante del centro.', 'Contiene unas 700 estrellas en distintas fases de formación y más de 150 discos donde quizá nacen planetas.'], facts: [['Diámetro', '24 años luz'], ['Edad del cúmulo', '≈ 1 millón de años']], related: ['betelgeuse', 'rigel', 'nebulosa-del-aguila'], prio: 80 },
  { id: 'nebulosa-del-cangrejo', name: 'Nebulosa del Cangrejo', alias: 'M1 Crab supernova 1054', at: [83.6331, 22.0145, 2000], r: 1.7, kind: 'supernova', mode: 2, c0: [1, 0.36, 0.17], c1: [0.32, 0.55, 1], c2: [0.3, 0.92, 0.56], dens: 1.1, dust: 0.25, tagline: 'Restos de la supernova del año 1054', body: ['Los filamentos son las capas externas de la estrella que estalló y siguen expandiéndose a 1,500 km/s. El resplandor azul viene de electrones que giran en el campo magnético del púlsar casi a la velocidad de la luz.'], facts: [['Diámetro', '11 años luz']], related: ['pulsar-del-cangrejo'], prio: 74 },
  { id: 'nebulosa-del-aguila', name: 'Nebulosa del Águila', alias: 'M16 Eagle Pilares de la Creación', at: [274.7, -13.807, 1740], r: 9, kind: 'emisión', mode: 4, c0: [0.95, 0.46, 0.3], c1: [0.22, 0.56, 0.66], c2: [1, 0.76, 0.42], dens: 0.9, dust: 1.9, stars: 80, tagline: 'Donde están los Pilares de la Creación', body: ['Las columnas de gas y polvo miden unos cinco años luz. La radiación de estrellas recién nacidas las erosiona, y en las puntas se forman otras nuevas. El Hubble las hizo famosas en 1995.'], facts: [['Diámetro', '≈ 70 años luz'], ['Altura de los pilares', '4 a 5 años luz']], related: ['nebulosa-de-orion', 'nebulosa-de-carina'], prio: 72 },
  { id: 'nebulosa-de-carina', name: 'Nebulosa de Carina', alias: 'NGC 3372 Eta Carinae', at: [161.265, -59.6844, 2300], r: 42, kind: 'emisión', mode: 0, c0: [1, 0.34, 0.28], c1: [0.3, 0.6, 0.86], c2: [1, 0.72, 0.42], dens: 1, dust: 1.5, stars: 140, tagline: 'Cuatro veces más grande que la de Orión', body: ['Reúne algunas de las estrellas más masivas de la galaxia, entre ellas Eta Carinae. De aquí salió la primera imagen pública del James Webb, los «acantilados cósmicos».'], facts: [['Diámetro', '≈ 300 años luz']], related: ['eta-carinae', 'nebulosa-de-orion'], prio: 70 },
  { id: 'nebulosa-del-anillo', name: 'Nebulosa del Anillo', alias: 'M57 Ring', at: [283.3962, 33.0292, 790], r: 0.33, kind: 'planetaria', mode: 1, c0: [1, 0.3, 0.16], c1: [0.2, 0.66, 0.86], c2: [0.5, 0.96, 0.5], dens: 1, dust: 0, central: { T: 125000, R: 0.03, name: 'Estrella central' }, tagline: 'El último suspiro de una estrella como el Sol', body: ['Hace unos 4,000 años una gigante roja soltó sus capas externas. En el centro queda su núcleo, una enana blanca naciente a 125,000 grados que hace brillar el gas: oxígeno en azul verdoso y nitrógeno en rojo.'], facts: [['Diámetro', '≈ 2 años luz'], ['Expansión', '20 a 30 km/s']], related: ['nebulosa-de-la-helice', 'ojo-de-gato'], prio: 66 },
  { id: 'nebulosa-de-la-helice', name: 'Nebulosa de la Hélice', alias: 'NGC 7293 Helix Ojo de Dios', at: [337.4107, -20.8371, 200], r: 0.88, kind: 'planetaria', mode: 1, c0: [1, 0.25, 0.14], c1: [0.16, 0.56, 0.78], c2: [0.96, 0.62, 0.36], dens: 0.9, dust: 0.2, central: { T: 104000, R: 0.025, name: 'Estrella central' }, tagline: 'La nebulosa planetaria brillante más cercana', body: ['En su borde interior hay miles de nudos de gas con cola, cada uno del tamaño del sistema solar y apuntando hacia fuera.'], facts: [['Diámetro', '≈ 5.7 años luz']], related: ['nebulosa-del-anillo'], prio: 62 },
  { id: 'ojo-de-gato', name: 'Nebulosa Ojo de Gato', alias: 'NGC 6543 Cat Eye', at: [269.6392, 66.633, 1000], r: 0.24, kind: 'planetaria', mode: 5, c0: [1, 0.28, 0.2], c1: [0.2, 0.72, 0.8], c2: [0.6, 0.94, 0.42], dens: 1.1, dust: 0, central: { T: 80000, R: 0.65, name: 'Estrella central' }, tagline: 'Una muerte estelar por capas', body: ['La estrella expulsó gas en pulsos cada 1,500 años, que formaron al menos once cáscaras concéntricas. Su estructura interior sugiere que en el centro hay dos estrellas.'], facts: [['Descubierta por', 'William Herschel, 1786']], related: ['nebulosa-del-anillo'], prio: 60 },
  { id: 'nebulosa-del-velo', name: 'Nebulosa del Velo', alias: 'Veil Cygnus Loop', at: [312.75, 30.67, 735], r: 18.5, kind: 'supernova', mode: 2, c0: [1, 0.27, 0.22], c1: [0.2, 0.72, 0.92], c2: [0.28, 0.86, 0.68], dens: 0.75, dust: 0, tagline: 'La onda expansiva de una supernova prehistórica', body: ['La estrella estalló hace entre 10,000 y 20,000 años. El frente de choque barre el gas interestelar y lo enciende en filamentos finísimos vistos de canto.'], facts: [['Diámetro', '≈ 120 años luz']], related: ['nebulosa-del-cangrejo'], prio: 58 },
  { id: 'nebulosa-tarantula', name: 'Nebulosa de la Tarántula', alias: '30 Doradus', at: [84.6767, -69.1009, 49600], r: 95, kind: 'emisión', mode: 0, c0: [1, 0.33, 0.32], c1: [0.34, 0.68, 0.86], c2: [1, 0.7, 0.52], dens: 1.1, dust: 1, stars: 160, max: 90000, tagline: 'La región de formación estelar más violenta del Grupo Local', body: ['En su cúmulo central, R136, hay estrellas de más de 150 veces la masa del Sol, cerca del límite de lo que puede existir.'], facts: [['Diámetro', '≈ 600 años luz'], ['Galaxia', 'Gran Nube de Magallanes']], related: ['gran-nube-de-magallanes'], prio: 58 },
  { id: 'pleyades', name: 'Las Pléyades', alias: 'M45 siete hermanas Subaru', at: [56.6, 24.1, 136], r: 3.6, kind: 'cúmulo', mode: 3, c0: [0.24, 0.42, 1], c1: [0.4, 0.62, 1], c2: [0.6, 0.76, 1], dens: 0.55, dust: 0.1, stars: 0, tagline: 'Un cúmulo de estrellas jóvenes a simple vista', body: ['Nacieron juntas hace unos 100 millones de años, cuando ya había dinosaurios. Las envuelve una niebla azul: polvo que atraviesan por casualidad y que refleja su luz.', 'Están en los relatos de casi todas las culturas. Los mayas las llamaban Tzab-ek, el cascabel de la serpiente.'], facts: [['Estrellas', 'más de 1,000'], ['Distancia', '444 años luz']], related: ['aldebaran'], prio: 72 },
];

export const DEEP_NOTE: Record<NebKind, string> = {
  emisión: 'Volumen modelado a partir de su tamaño, distancia y colores. La forma del gas es una interpretación, no una reconstrucción exacta.',
  planetaria: 'Modelo tridimensional con las proporciones de la nebulosa real; los colores siguen las imágenes en banda estrecha del telescopio Hubble.',
  supernova: 'Modelo tridimensional. Los filamentos son procedimentales, con el tamaño y los colores observados.',
  cúmulo: 'Las estrellas son las reales del catálogo Hipparcos. La niebla es un modelo.',
  asociación: 'Posición, tamaño y colores reales. Las estrellas concretas son una recreación estadística.',
  globular: 'Tamaño y posición reales. Las estrellas siguen el perfil de densidad típico de un cúmulo globular; ninguna es una estrella concreta.',
};
