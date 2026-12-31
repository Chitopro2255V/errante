# Errante

https://universo-errante.vercel.app

*A navigable atlas of the known universe, in English and Spanish.*

Un atlas navegable del universo conocido, en el navegador. Se viaja sin cortes de la superficie de la Tierra al fondo cósmico de microondas, y cada objeto que se pulsa muestra su ficha.

![Errante](public/portada.jpg)

## Qué contiene

- **Sistema solar**: Sol, planetas, lunas principales, anillos, cinturones, cometas y sondas, en la posición que les corresponde en la fecha del reloj.
- **Estrellas**: 109,606 del catálogo Hipparcos y otros, con su distancia, brillo y color.
- **Constelaciones**: las 88 oficiales, con su historia y su dibujo, y otras 495 figuras de 13 tradiciones más. Cada una se puede mirar de lado para ver a qué distancia está cada estrella.
- **Exoplanetas**: 3,803 sistemas visitables, con órbitas y zona habitable.
- **Agujeros negros**: se traza cada rayo de luz por el espacio curvo de Schwarzschild.
- **Nebulosas, púlsares y cúmulos**: volúmenes de gas y catálogos completos.
- **Galaxias**: la Vía Láctea y 10,182 más, colocadas según su distancia medida. Se puede entrar en ellas; Andrómeda tiene además sus propias estrellas, cúmulos y nebulosas.
- **Gran escala**: Laniakea, la red cósmica y el borde del universo observable.

La interfaz incluye buscador, control del tiempo, regla de escalas, recorrido guiado de 16 paradas y enlaces directos, como `/#saturno` o `/#con-ori`.

## Idiomas

La web abre en inglés. El español se elige en la portada o con el botón «ES» de la barra superior, y se recuerda para la próxima visita. En la dirección va como `?lang=es`, de modo que un enlace copiado en español se abre en español.

Los dos textos se escriben juntos en el código, `L('Buscar', 'Search')`, y una prueba comprueba que ninguno se quede en el otro idioma. Los nombres de las constelaciones están en `scripts/cielos_es.json` y `scripts/cielos_en.json`.

## Volar

El botón «Volar», o cualquiera de las teclas W A S D, suelta la cámara: se avanza con W, se sube y baja con R y F, y se gira con el ratón o las flechas. La velocidad se adapta a lo que haya cerca, así que el mismo mando sirve para rozar la Luna y para cruzar entre galaxias. En el teléfono hay una palanca táctil.

## Desarrollo

Requiere Node 22 o posterior.

```bash
npm install
```

```bash
npm run dev
```

| Orden | Qué hace |
| --- | --- |
| `npm run dev` | Servidor local en http://127.0.0.1:5173 |
| `npm test` | Pruebas de efemérides, cámara, constelaciones, idiomas y coherencia de los datos |
| `npm run build` | Comprueba tipos y genera `dist/` |

Parámetros útiles en la dirección: `?calidad=baja`, `?calidad=media` o `?calidad=alta`. Sin parámetro, la calidad se ajusta sola al equipo.

La portada se abre con una imagen de la Tierra ya calculada (`public/inicio`, una cada dos horas y para tres estaciones), en el sitio exacto que ocupará la escena, que la releva sin salto cuando está lista. Si cambia el aspecto de la Tierra o su encuadre, se regeneran con `node scripts/portada_tierra.mjs` y el servidor local en marcha; necesita Playwright.

## Cómo está hecho

TypeScript, three.js y shaders propios, sin framework ni servidor: es un sitio estático.

- Las posiciones se guardan en kilómetros con doble precisión y la cámara está siempre en el origen, así que la misma escena sirve para 400 km y para 93,000 millones de años luz.
- Los vuelos siguen la trayectoria óptima de zoom y desplazamiento de van Wijk y Nuij.
- La imagen se calcula en HDR, con destello y mapeo de tonos neutro.
- Cuando un mapa se queda sin resolución, los planetas pasan a filtro bicúbico y el detalle restante es procedimental.

```
src/core     cámara, vuelo, reloj, efemérides, post-proceso
src/scene    lo que se dibuja: planetas, estrellas, galaxias, agujeros negros…
src/data     textos y datos de las fichas
src/ui       ficha, buscador, regla, tiempo, recorrido, cartas de constelaciones
scripts      conversión de catálogos y mapas originales (Python)
public       mapas y catálogos ya convertidos
```

## Créditos

Autores y licencias de cada catálogo y mapa: [public/CREDITOS.md](public/CREDITOS.md), y en inglés [public/CREDITS.md](public/CREDITS.md). Los mapas de Plutón y Caronte solo permiten uso no comercial.
