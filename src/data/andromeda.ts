import { L } from '../core/lang';
import type { NebulaData } from './deep';
import type { StarData } from './stars';

/** Lugares reales de Andrómeda. `sky` lleva RA y Dec (grados); la distancia sale de cortar esa línea de visión con el plano del disco. */
export const M31_STARS: (StarData & { sky: [number, number]; Mv: number })[] = [
  {
    id: 'v1-de-hubble', name: L('V1, la estrella de Hubble', 'V1, Hubble\'s star'), alias: 'M31-V1 Hubble variable number one cefeida cepheid', sky: [10.36375, 41.16956], Mv: -5.6, T: 5600, R: 160, M: 8, L: 22000, prio: 72,
    tagline: L('La estrella que agrandó el universo', 'The star that made the universe bigger'),
    body: [L('El 5 de octubre de 1923 Edwin Hubble la fotografió y anotó «VAR!» en la placa. Era una cefeida: una estrella que se hincha y se encoge cada 31.4 días, y cuyo ritmo delata su brillo real.', 'On October 5, 1923, Edwin Hubble photographed it and wrote “VAR!” on the plate. It was a Cepheid: a star that swells and shrinks every 31.4 days, and whose rhythm reveals its true brightness.'), L('Al comparar ese brillo con lo débil que se veía, la distancia salió enorme. Andrómeda no era una nube de la Vía Láctea sino otra galaxia, y el universo pasó a tener muchas.', 'Comparing that brightness with how faint it looked, the distance came out enormous. Andromeda was not a cloud in the Milky Way but another galaxy, and the universe came to have many of them.')],
    facts: [[L('Periodo', 'Period'), L('31.4 días', '31.4 days')], [L('Distancia que calculó Hubble', 'Distance Hubble calculated'), L('900,000 años luz', '900,000 light-years')], [L('Distancia actual', 'Current distance'), L('2.5 millones de años luz', '2.5 million light-years')]], related: ['andromeda', 'm31-agujero', 'polaris'],
  },
  {
    id: 'ae-andromedae', name: 'AE Andromedae', alias: 'AE And variable azul luminosa LBV luminous blue variable', sky: [10.7605, 41.82008], Mv: -7.6, T: 17000, R: 92, M: 45, L: 640000, prio: 60,
    tagline: L('Una estrella al borde de deshacerse', 'A star on the verge of coming apart'),
    body: [L('Brilla cientos de miles de veces más que el Sol, tanto que su propia luz le arranca las capas externas. Cuando se descubrió, en 1928, era la estrella más brillante de toda Andrómeda, y siguió así unos veinte años.', 'It shines hundreds of thousands of times brighter than the Sun, so brightly that its own light strips away its outer layers. When it was discovered, in 1928, it was the brightest star in all of Andromeda, and it stayed that way for some twenty years.'), L('Es una variable azul luminosa, la misma clase de Eta Carinae: estrellas enormes que cada tanto pierden en poco tiempo una parte de sí mismas.', 'It is a luminous blue variable, the same class as Eta Carinae: enormous stars that every so often lose part of themselves in a short time.')],
    related: ['eta-carinae', 'andromeda', 'ngc-206'],
  },
  {
    id: 'nova-m31n-2008-12a', name: 'Nova M31N 2008-12a', alias: 'M31N 2008-12a nova recurrente enana blanca recurrent nova white dwarf', sky: [11.37037, 41.90283], Mv: 0.5, T: 120000, R: 0.012, M: 1.38, L: 26, prio: 64,
    tagline: L('Una enana blanca que estalla todos los años', 'A white dwarf that explodes every year'),
    body: [L('Roba gas a su compañera hasta que la capa acumulada detona como una bomba de hidrógeno. A casi todas las novas les lleva siglos o milenios repetir; a esta, unos 12 meses. Desde 2008 se repite cada año, casi con puntualidad.', 'It steals gas from its companion until the accumulated layer detonates like a hydrogen bomb. Almost all novae take centuries or millennia to repeat; this one, about 12 months. It has done so every year since 2008, almost like clockwork.'), L('Pesa unas 1.38 masas solares, casi el máximo que una enana blanca soporta. Los cálculos le dan menos de 20,000 años antes de destruirse como supernova.', 'It weighs about 1.38 solar masses, nearly the maximum a white dwarf can bear. Calculations give it less than 20,000 years before it destroys itself as a supernova.')],
    companion: { id: 'm31n-2008-12a-compania', name: L('Estrella donante', 'Donor star'), T: 4900, R: 14, M: 0.9, a: 0.16, e: 0, P: 15.6, tagline: L('La estrella que alimenta a la nova', 'The star that feeds the nova'), body: [L('Una gigante que pierde gas sobre la enana blanca. Su tamaño y su órbita son una estimación: a esta distancia no se distinguen.', 'A giant losing gas to the white dwarf. Its size and orbit are an estimate: at this distance they cannot be made out.')] },
    related: ['andromeda', 'sirio-b', 's-andromedae'],
  },
];

export const M31_NEBULAE: (Omit<NebulaData, 'at'> & { sky: [number, number]; /** Fuera del disco: distancia respecto del centro de la galaxia, pc hacia nosotros. */ off?: number })[] = [
  {
    id: 'ngc-206', name: 'NGC 206', alias: 'nube estelar Andrómeda asociación OB star cloud Andromeda OB association', sky: [10.13042, 40.73917], r: 610, kind: 'asociación', mode: 3, c0: [0.3, 0.5, 1], c1: [0.55, 0.72, 1], c2: [0.8, 0.88, 1], dens: 0.12, dust: 0.2, gain: 0.8, stars: 700, view: 2.4, max: 45000,
    tagline: L('La nube de estrellas más brillante de Andrómeda', 'The brightest star cloud in Andromeda'),
    body: [L('Se ve desde la Tierra con un telescopio pequeño como una mancha clara en un extremo del disco. Es una asociación de cientos de estrellas azules, enormes y jóvenes, que nacieron casi a la vez donde se cruzan dos brazos.', 'Through a small telescope it shows up from Earth as a pale patch at one end of the disk. It is an association of hundreds of enormous, young blue stars, born almost at once where two arms cross.'), L('Las más masivas ya barrieron el gas que quedaba: por eso apenas hay nebulosa alrededor.', 'The most massive ones have already swept away the leftover gas, which is why there is hardly any nebula around.')],
    facts: [[L('Tamaño', 'Size'), L('≈ 4,000 años luz', '≈ 4,000 light-years')], [L('Descubierta por', 'Discovered by'), 'William Herschel, 1786']], related: ['andromeda', 'v1-de-hubble', 'nebulosa-tarantula'], prio: 78,
  },
  {
    id: 'mayall-ii', name: 'Mayall II', alias: 'G1 cúmulo globular Andrómeda globular cluster Andromeda', sky: [8.19392, 39.57794], off: 0, r: 40, kind: 'globular', mode: 6, c0: [1, 0.82, 0.6], c1: [1, 0.9, 0.74], c2: [1, 0.72, 0.46], dens: 1, stars: 9000, view: 2.2, max: 90000,
    tagline: L('El cúmulo globular más brillante del Grupo Local', 'The brightest globular cluster in the Local Group'),
    body: [L('Una bola de estrellas casi tan viejas como el universo, muy lejos del disco. Pesa más del doble que Omega Centauri, el mayor de la Vía Láctea.', 'A ball of stars almost as old as the universe, far away from the disk. It weighs more than twice as much as Omega Centauri, the biggest in the Milky Way.'), L('Es tan masivo que quizá no nació como cúmulo: podría ser el corazón de una galaxia pequeña que Andrómeda devoró.', 'It is so massive that it may not have been born as a cluster: it could be the heart of a small galaxy that Andromeda devoured.')],
    facts: [[L('Distancia al centro de Andrómeda', 'Distance to the center of Andromeda'), L('≈ 130,000 años luz', '≈ 130,000 light-years')], [L('Masa', 'Mass'), L('7 a 17 millones de soles, según el método', '7 to 17 million Suns, depending on the method')]], related: ['andromeda', 'omega-centauri', 'm32'], prio: 70,
  },
  {
    id: 's-andromedae', name: 'S Andromedae', alias: 'SN 1885A supernova Andrómeda Andromeda', sky: [10.67967, 41.26756], off: 120, r: 1.4, kind: 'supernova', mode: 2, c0: [1, 0.42, 0.2], c1: [0.5, 0.6, 0.9], c2: [0.9, 0.7, 0.4], dens: 0.9, dust: 0, max: 5000,
    tagline: L('La primera supernova vista en otra galaxia', 'The first supernova seen in another galaxy'),
    body: [L('Apareció en agosto de 1885 a un paso del núcleo y por unos días casi se pudo ver a simple vista. Brilló como más de mil millones de soles, pero entonces se creía que Andrómeda era una nebulosa cercana y nadie entendió qué había visto.', 'It appeared in August 1885 right next to the nucleus, and for a few days it was almost visible to the naked eye. It shone like more than a billion Suns, but at the time Andromeda was thought to be a nearby nebula and nobody understood what they had seen.'), L('De ella queda una nube de hierro que el Hubble detectó como una sombra oscura sobre el resplandor de las estrellas de detrás.', 'What remains is a cloud of iron that Hubble detected as a dark shadow against the glow of the stars behind it.')],
    facts: [[L('Se vio en', 'Seen in'), L('agosto de 1885', 'August 1885')], [L('Magnitud máxima', 'Peak magnitude'), '5.8']], related: ['andromeda', 'm31-agujero', 'nebulosa-del-cangrejo'], prio: 58,
  },
];

/** Cúmulos globulares de la Vía Láctea: RA, Dec (grados) y distancia (pc). */
export const GLOBULARS: NebulaData[] = [
  {
    id: 'omega-centauri', name: 'Omega Centauri', alias: 'NGC 5139 ω Cen cúmulo globular globular cluster', at: [201.697, -47.4795, 5430], r: 26, kind: 'globular', mode: 6, c0: [1, 0.84, 0.62], c1: [1, 0.92, 0.78], c2: [1, 0.72, 0.48], dens: 1, stars: 9000, view: 2.2, max: 20000,
    tagline: L('Diez millones de estrellas en una bola', 'Ten million stars in a ball'),
    body: [L('Se ve a simple vista desde el sur como una estrella borrosa. En su centro las estrellas están tan juntas que, desde un planeta de allí, la noche nunca sería oscura.', 'From the south it can be seen with the naked eye as a blurry star. At its center the stars are so close together that, on a planet there, the night would never be dark.'), L('Tiene generaciones de estrellas de edades distintas y, según medidas del Hubble de 2024, un agujero negro de al menos 8,200 soles. Parece el núcleo de una galaxia enana que la Vía Láctea se tragó.', 'It has generations of stars of different ages and, according to Hubble measurements from 2024, a black hole of at least 8,200 Suns. It looks like the core of a dwarf galaxy that the Milky Way swallowed.')],
    facts: [[L('Diámetro', 'Diameter'), L('≈ 150 años luz', '≈ 150 light-years')], [L('Edad', 'Age'), L('≈ 12,000 millones de años', '≈ 12 billion years')]], related: ['47-tucanae', 'm13', 'mayall-ii', 'via-lactea'], prio: 66,
  },
  {
    id: '47-tucanae', name: '47 Tucanae', alias: 'NGC 104 47 Tuc cúmulo globular globular cluster', at: [6.0236, -72.0813, 4450], r: 20, kind: 'globular', mode: 6, c0: [1, 0.8, 0.55], c1: [1, 0.9, 0.72], c2: [1, 0.68, 0.42], dens: 1.1, stars: 8000, view: 2.2, max: 16000,
    tagline: L('El segundo cúmulo globular más brillante del cielo', 'The second brightest globular cluster in the sky'),
    body: [L('Aparece junto a la Pequeña Nube de Magallanes, aunque está unas catorce veces más cerca. Contiene decenas de púlsares que giran cientos de veces por segundo, acelerados con el gas que robaron a otras estrellas.', 'It appears next to the Small Magellanic Cloud, although it is about fourteen times closer. It contains dozens of pulsars that spin hundreds of times per second, sped up by gas they stole from other stars.')],
    facts: [[L('Diámetro', 'Diameter'), L('≈ 120 años luz', '≈ 120 light-years')], [L('Edad', 'Age'), L('≈ 12,000 millones de años', '≈ 12 billion years')]], related: ['omega-centauri', 'pequena-nube-de-magallanes'], prio: 56,
  },
  {
    id: 'm13', name: L('Cúmulo de Hércules', 'Hercules Cluster'), alias: 'M13 NGC 6205 cúmulo globular Hércules Arecibo globular cluster Hercules', at: [250.4235, 36.4613, 7100], r: 23, kind: 'globular', mode: 6, c0: [1, 0.84, 0.62], c1: [1, 0.92, 0.78], c2: [1, 0.72, 0.48], dens: 0.95, stars: 7000, view: 2.3, max: 14000,
    tagline: L('Hacia aquí enviamos un saludo en 1974', 'Where we sent a greeting in 1974'),
    body: [L('El radiotelescopio de Arecibo le mandó un mensaje de 1,679 bits con un dibujo de una persona, el ADN y el sistema solar. Llegará dentro de unos 23,000 años, cuando el cúmulo ya se haya movido de sitio.', 'The Arecibo radio telescope sent it a 1,679-bit message with a drawing of a person, DNA and the solar system. It will arrive in about 23,000 years, when the cluster will already have moved on.'), L('Edmond Halley lo descubrió en 1714.', 'Edmond Halley discovered it in 1714.')],
    facts: [[L('Diámetro', 'Diameter'), L('≈ 150 años luz', '≈ 150 light-years')], [L('Estrellas', 'Stars'), L('varios cientos de miles', 'several hundred thousand')]], related: ['omega-centauri', 'vega'], prio: 54,
  },
];
