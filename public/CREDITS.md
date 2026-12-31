# Errante: credits and licenses

Errante relies on catalogs and images that other people and institutions published so they could be reused. This is the full list.

This use is non-commercial. Two maps, those of Pluto and Charon, only allow that kind of use: anyone who wants to use this project commercially must replace them.


## Catalogs

| Data | Source | License | Changes |
| --- | --- | --- | --- |
| 109,606 stars | HYG Database 4.1, by David Nash (Hipparcos, Yale Bright Star, Gliese). https://github.com/astronexus/HYG-Database | CC BY-SA 4.0 | Selection, conversion to ecliptic coordinates and to a binary format |
| 10,182 galaxies | OpenNGC, by Mattia Verga. https://github.com/mattiaverga/OpenNGC | CC BY-SA 4.0 | Selection and conversion; distance computed from redshift or taken from published measurements |
| 3,803 systems with planets | Open Exoplanet Catalogue. https://github.com/OpenExoplanetCatalogue/open_exoplanet_catalogue | MIT | Summary of fields |
| Constellations from 14 traditions | Stellarium. https://github.com/Stellarium/stellarium | CC BY-SA 4.0 | Conversion to star indices; names in Spanish and revised names in English. Authors below |
| Pulsars | ATNF catalog (Manchester et al., 2005), in the SevenSpheres version. https://github.com/SevenSpheres/atnf-pulsars | CC BY 4.0 | Coordinate conversion |
| Open clusters | Unified Cluster Catalogue (Perren et al., 2023) | CC BY 4.0 | Coordinate conversion |

The files in `data/` derived from CC BY-SA 4.0 sources (`stars.bin`, `stars_meta.txt`, `galaxies.bin`, `galaxies_meta.txt`, `constellations.json` and the `cielos/` folder) are shared under that same license.


## Constellations

The lines and names come from Stellarium's sky cultures, version 2d80ce70. The English names are Stellarium's, some of them shortened or revised. The stories of the official 88 were written for this project.

| Tradition | Authors | License |
| --- | --- | --- |
| The official 88 and popular figures, lines | Stellarium team | CC BY-SA 4.0 |
| The official 88, drawings | Johan Meuris | Free Art License 1.3 |
| China | Karrie Berglund, based on the maps of the Hong Kong Space Museum; Sun Shuwei | CC BY-SA |
| Vedic India | Tanmoy Saha, Vishvas Vasuki and the sanskrit-coders community | CC BY-SA |
| Japan | Alexander Wolf | CC BY-SA |
| Boorong, lines and drawings | John Morieson and Alex Cherney | CC BY-SA |
| Hawaii, lines and drawings | Darren Kamalu, Christopher Blake and students of Kamehameha Schools Kapālama; drawings by Kealoha Kaneakua | CC BY-SA |
| Tukano | Walmir Thomazi Cardoso | CC BY-SA |
| Māori and Tonga | Dan Smale | CC BY-SA |
| Sámi and Norse | Jonas Persson | CC BY-SA |
| Mongolia | Anthony Lagain and Batiste Rousseau | CC BY-SA |
| Blackfoot | Doina Bucur | CC BY-SA |

The drawings were reduced in size and are shown tinted blue over the sky.


## Computation

- Position of the planets, the Moon and Jupiter's moons: Astronomy Engine, by Don Cross. MIT. https://github.com/cosinekitty/astronomy
- Spiral arms of the Milky Way: M. J. Reid et al., 2019, The Astrophysical Journal 885, 131.
- Temperature of the stars from their color: F. J. Ballesteros, 2012, EPL 97, 34008.
- Orbital elements and physical data: NASA/JPL and the publications cited in each field.


## Earth and sky

- Earth's surface, clouds, relief, water and night lights: NASA Visible Earth, NASA Earth Observatory and NASA Scientific Visualization Studio. Public domain. Copy from https://github.com/franky-adl/threejs-earth
- Background sky: ESA/Gaia/DPAC. CC BY-SA 3.0 IGO. Color and contrast modified; the modified version is shared under the same license.


## Maps of planets and moons

They come from CelestiaContent, https://github.com/CelestiaProject/CelestiaContent. All were converted to WebP in several sizes.

### With their own license

| World | Authors | License |
| --- | --- | --- |
| Jupiter | Askaniy Anpilogov, 2018; NASA / JPL-Caltech / SSI / SwRI / MSSS / ASI / INAF / JIRAM / Björn Jónsson | CC BY 3.0 |
| Saturn | Askaniy Anpilogov, 2019; NASA/JPL-Caltech/Björn Jónsson | CC BY 3.0 |
| Neptune | ItzImcool, 2026; NASA/JPL | CC BY 4.0 |
| Io | ItzImcool, 2024-2025; AstroChara, 2026; NASA/JPL-Caltech/ASI/USGS; NASA/JPL/SwRI/MSSS/Gerald Eichstädt/Jason Perry/John Rogers | CC BY 4.0 |
| Ganymede | Askaniy Anpilogov, 2019; NASA/JPL-Caltech/ASI/USGS; Björn Jónsson; SwRI/MSSS/Brian Swift | CC BY 3.0 |
| Titan, surface | Askaniy Anpilogov, Pedro Garcia and AstroChara, 2026; Martonchik and Orton, 1994; Karkoschka et al., 2016; Seignovert et al., 2019; NASA/JPL-Caltech/ASI/USGS; Univ. of Arizona; LPG-Univ. of Nantes-CNRS | CC BY 3.0 |
| Titan, atmosphere | Gordan Ugarković; Kevin M. Gill; ShadowDragon777, 2025; AstroChara, 2026 | CC BY 4.0 |
| Miranda, Ariel, Titania, Oberon | ItzImcool, 2024-2026; Paul Schenk, 2020; NASA/JPL/Ted Stryk | CC BY-SA 4.0 |
| Umbriel | ItzImcool, 2025-2026; Paul Schenk, 2020; Phil Stooke, 2006; NASA/JPL/Ted Stryk | CC BY-SA 4.0 |
| Triton | Askaniy Anpilogov, 2018; NASA/JPL-Caltech/ASI/USGS | CC BY 3.0 |
| Pluto | Askaniy Anpilogov, 2018, based on maps by USGS and NASA, with parts by Björn Jónsson and Astra-Planetshine | CC BY-NC-SA 3.0 |
| Charon | Askaniy Anpilogov, 2018, based on maps by Steve Albers, USGS and Marc Buie | CC BY-NC-SA 3.0 |
| Phobos | Askaniy Anpilogov, 2019; Phil Stooke, Stooke Small Bodies Maps V3.0, NASA Planetary Data System, 2015 | CC BY 3.0 |
| Deimos | Phil Stooke, Stooke Small Bodies Maps V3.0, NASA Planetary Data System, 2015 | CC0 1.0 |
| Comet 67P | ItzImcool, 2026; ESA/Rosetta/NAVCAM, CC BY-SA IGO 3.0; ESA/Rosetta/MPS for OSIRIS Team MPS/UPD/LAM/IAA/SSO/INTA/UPM/DASP/IDA | CC BY-SA 4.0 |
| Rings of Uranus | Elvis O. Mendes, 2026; NASA/PDS | CC0 1.0 |

### Without an individual license

CelestiaContent does not state a separate license for these files. The repository that distributes them is GPL-2.0 or later, and its README gives this origin:

- Mercury, Mars, Ceres and Vesta, and their relief: FarGetaNik, from maps and elevation models by USGS and NASA.
- Venus: surface by FarGetaNik over a map by John Van Vliet; clouds by Björn Jónsson.
- Moon: FarGetaNik, from Lunar Reconnaissance Orbiter data and NASA's CGI Moon Kit.
- Mimas, Enceladus, Tethys, Dione, Rhea and Iapetus: FarGetaNik, from Paul Schenk's maps in NASA's Photojournal; Rhea, also from a map by Björn Jónsson.
- Europa: John Van Vliet. Callisto: Askaniy, based on John Van Vliet.
- Relief of Pluto and Charon: elevation models by USGS.
- Rings of Saturn: data by Björn Jónsson. Rings of Neptune: FarGetaNik, from Voyager images.

### Made for this project

- Uranus: a synthetic map with bands and tones based on Voyager 2 and Hubble images. It is not a photograph.
- Cosmic microwave background: a random field with the spectrum of spots that Planck measured. The statistics are realistic; the individual spots are not.
- Cosmic web, exoplanets, stars, nebulae and galaxies: generated by the program itself.


## Software and typefaces

- three.js. MIT. https://threejs.org
- Jost, by Owen Earl (indestructible type*). SIL Open Font License 1.1.
- Spectral, by Production Type. SIL Open Font License 1.1.
