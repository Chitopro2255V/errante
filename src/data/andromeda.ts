import type { NebulaData } from './deep';
import type { StarData } from './stars';

/** Lugares reales de Andrómeda. `sky` lleva RA y Dec (grados); la distancia sale de cortar esa línea de visión con el plano del disco. */
export const M31_STARS: (StarData & { sky: [number, number]; Mv: number })[] = [
  {
    id: 'v1-de-hubble', name: 'V1, la estrella de Hubble', alias: 'M31-V1 Hubble variable number one cefeida', sky: [10.36375, 41.16956], Mv: -5.6, T: 5600, R: 160, M: 8, L: 22000, prio: 72,
    tagline: 'La estrella que agrandó el universo',
    body: ['El 5 de octubre de 1923 Edwin Hubble la fotografió y anotó «VAR!» en la placa. Era una cefeida: una estrella que se hincha y se encoge cada 31.4 días, y cuyo ritmo delata su brillo real.', 'Al comparar ese brillo con lo débil que se veía, la distancia salió enorme. Andrómeda no era una nube de la Vía Láctea sino otra galaxia, y el universo pasó a tener muchas.'],
    facts: [['Periodo', '31.4 días'], ['Distancia que calculó Hubble', '900,000 años luz'], ['Distancia actual', '2.5 millones de años luz']], related: ['andromeda', 'm31-agujero', 'polaris'],
  },
  {
    id: 'ae-andromedae', name: 'AE Andromedae', alias: 'AE And variable azul luminosa LBV', sky: [10.7605, 41.82008], Mv: -7.6, T: 17000, R: 92, M: 45, L: 640000, prio: 60,
    tagline: 'Una estrella al borde de deshacerse',
    body: ['Brilla cientos de miles de veces más que el Sol, tanto que su propia luz le arranca las capas externas. Cuando se descubrió, en 1928, era la estrella más brillante de toda Andrómeda, y siguió así unos veinte años.', 'Es una variable azul luminosa, la misma clase de Eta Carinae: estrellas enormes que cada tanto pierden en poco tiempo una parte de sí mismas.'],
    related: ['eta-carinae', 'andromeda', 'ngc-206'],
  },
  {
    id: 'nova-m31n-2008-12a', name: 'Nova M31N 2008-12a', alias: 'M31N 2008-12a nova recurrente enana blanca', sky: [11.37037, 41.90283], Mv: 0.5, T: 120000, R: 0.012, M: 1.38, L: 26, prio: 64,
    tagline: 'Una enana blanca que estalla todos los años',
    body: ['Roba gas a su compañera hasta que la capa acumulada detona como una bomba de hidrógeno. A casi todas las novas les lleva siglos o milenios repetir; a esta, unos 12 meses. Desde 2008 se repite cada año, casi con puntualidad.', 'Pesa unas 1.38 masas solares, casi el máximo que una enana blanca soporta. Los cálculos le dan menos de 20,000 años antes de destruirse como supernova.'],
    companion: { id: 'm31n-2008-12a-compania', name: 'Estrella donante', T: 4900, R: 14, M: 0.9, a: 0.16, e: 0, P: 15.6, tagline: 'La estrella que alimenta a la nova', body: ['Una gigante que pierde gas sobre la enana blanca. Su tamaño y su órbita son una estimación: a esta distancia no se distinguen.'] },
    related: ['andromeda', 'sirio-b', 's-andromedae'],
  },
];

export const M31_NEBULAE: (Omit<NebulaData, 'at'> & { sky: [number, number]; /** Fuera del disco: distancia respecto del centro de la galaxia, pc hacia nosotros. */ off?: number })[] = [
  {
    id: 'ngc-206', name: 'NGC 206', alias: 'nube estelar Andrómeda asociación OB', sky: [10.13042, 40.73917], r: 610, kind: 'asociación', mode: 3, c0: [0.3, 0.5, 1], c1: [0.55, 0.72, 1], c2: [0.8, 0.88, 1], dens: 0.12, dust: 0.2, gain: 0.8, stars: 700, view: 2.4, max: 45000,
    tagline: 'La nube de estrellas más brillante de Andrómeda',
    body: ['Se ve desde la Tierra con un telescopio pequeño como una mancha clara en un extremo del disco. Es una asociación de cientos de estrellas azules, enormes y jóvenes, que nacieron casi a la vez donde se cruzan dos brazos.', 'Las más masivas ya barrieron el gas que quedaba: por eso apenas hay nebulosa alrededor.'],
    facts: [['Tamaño', '≈ 4,000 años luz'], ['Descubierta por', 'William Herschel, 1786']], related: ['andromeda', 'v1-de-hubble', 'nebulosa-tarantula'], prio: 78,
  },
  {
    id: 'mayall-ii', name: 'Mayall II', alias: 'G1 cúmulo globular Andrómeda', sky: [8.19392, 39.57794], off: 0, r: 40, kind: 'globular', mode: 6, c0: [1, 0.82, 0.6], c1: [1, 0.9, 0.74], c2: [1, 0.72, 0.46], dens: 1, stars: 9000, view: 2.2, max: 90000,
    tagline: 'El cúmulo globular más brillante del Grupo Local',
    body: ['Una bola de estrellas casi tan viejas como el universo, muy lejos del disco. Pesa más del doble que Omega Centauri, el mayor de la Vía Láctea.', 'Es tan masivo que quizá no nació como cúmulo: podría ser el corazón de una galaxia pequeña que Andrómeda devoró.'],
    facts: [['Distancia al centro de Andrómeda', '≈ 130,000 años luz'], ['Masa', '7 a 17 millones de soles, según el método']], related: ['andromeda', 'omega-centauri', 'm32'], prio: 70,
  },
  {
    id: 's-andromedae', name: 'S Andromedae', alias: 'SN 1885A supernova Andrómeda', sky: [10.67967, 41.26756], off: 120, r: 1.4, kind: 'supernova', mode: 2, c0: [1, 0.42, 0.2], c1: [0.5, 0.6, 0.9], c2: [0.9, 0.7, 0.4], dens: 0.9, dust: 0, max: 5000,
    tagline: 'La primera supernova vista en otra galaxia',
    body: ['Apareció en agosto de 1885 a un paso del núcleo y por unos días casi se pudo ver a simple vista. Brilló como más de mil millones de soles, pero entonces se creía que Andrómeda era una nebulosa cercana y nadie entendió qué había visto.', 'De ella queda una nube de hierro que el Hubble detectó como una sombra oscura sobre el resplandor de las estrellas de detrás.'],
    facts: [['Se vio en', 'agosto de 1885'], ['Magnitud máxima', '5.8']], related: ['andromeda', 'm31-agujero', 'nebulosa-del-cangrejo'], prio: 58,
  },
];

/** Cúmulos globulares de la Vía Láctea: RA, Dec (grados) y distancia (pc). */
export const GLOBULARS: NebulaData[] = [
  {
    id: 'omega-centauri', name: 'Omega Centauri', alias: 'NGC 5139 ω Cen cúmulo globular', at: [201.697, -47.4795, 5430], r: 26, kind: 'globular', mode: 6, c0: [1, 0.84, 0.62], c1: [1, 0.92, 0.78], c2: [1, 0.72, 0.48], dens: 1, stars: 9000, view: 2.2, max: 20000,
    tagline: 'Diez millones de estrellas en una bola',
    body: ['Se ve a simple vista desde el sur como una estrella borrosa. En su centro las estrellas están tan juntas que, desde un planeta de allí, la noche nunca sería oscura.', 'Tiene generaciones de estrellas de edades distintas y, según medidas del Hubble de 2024, un agujero negro de al menos 8,200 soles. Parece el núcleo de una galaxia enana que la Vía Láctea se tragó.'],
    facts: [['Diámetro', '≈ 150 años luz'], ['Edad', '≈ 12,000 millones de años']], related: ['47-tucanae', 'm13', 'mayall-ii', 'via-lactea'], prio: 66,
  },
  {
    id: '47-tucanae', name: '47 Tucanae', alias: 'NGC 104 47 Tuc cúmulo globular', at: [6.0236, -72.0813, 4450], r: 20, kind: 'globular', mode: 6, c0: [1, 0.8, 0.55], c1: [1, 0.9, 0.72], c2: [1, 0.68, 0.42], dens: 1.1, stars: 8000, view: 2.2, max: 16000,
    tagline: 'El segundo cúmulo globular más brillante del cielo',
    body: ['Aparece junto a la Pequeña Nube de Magallanes, aunque está unas catorce veces más cerca. Contiene decenas de púlsares que giran cientos de veces por segundo, acelerados con el gas que robaron a otras estrellas.'],
    facts: [['Diámetro', '≈ 120 años luz'], ['Edad', '≈ 12,000 millones de años']], related: ['omega-centauri', 'pequena-nube-de-magallanes'], prio: 56,
  },
  {
    id: 'm13', name: 'Cúmulo de Hércules', alias: 'M13 NGC 6205 cúmulo globular Hércules Arecibo', at: [250.4235, 36.4613, 7100], r: 23, kind: 'globular', mode: 6, c0: [1, 0.84, 0.62], c1: [1, 0.92, 0.78], c2: [1, 0.72, 0.48], dens: 0.95, stars: 7000, view: 2.3, max: 14000,
    tagline: 'Hacia aquí enviamos un saludo en 1974',
    body: ['El radiotelescopio de Arecibo le mandó un mensaje de 1,679 bits con un dibujo de una persona, el ADN y el sistema solar. Llegará dentro de unos 23,000 años, cuando el cúmulo ya se haya movido de sitio.', 'Edmond Halley lo descubrió en 1714.'],
    facts: [['Diámetro', '≈ 150 años luz'], ['Estrellas', 'varios cientos de miles']], related: ['omega-centauri', 'vega'], prio: 54,
  },
];
