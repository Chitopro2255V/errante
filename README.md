# Errante

**Ábrelo aquí: [universo-errante.vercel.app](https://universo-errante.vercel.app)**

[![Errante, con la Tierra vista desde el espacio](public/portada.jpg)](https://universo-errante.vercel.app)

Un atlas navegable del universo conocido, en el navegador. Se viaja sin cortes de la superficie de la Tierra al fondo cósmico de microondas, y cada objeto que se pulsa muestra su ficha. Funciona en la computadora y en el teléfono, sin instalar nada.

*In English: a navigable atlas of the known universe, from the surface of Earth to the cosmic microwave background, with real data. It runs in the browser, on desktop and phone: [open it](https://universo-errante.vercel.app).*

| [Saturno](https://universo-errante.vercel.app/?lang=es#saturno) | [Orión](https://universo-errante.vercel.app/?lang=es#con-ori) |
| --- | --- |
| [![Saturno y sus anillos](docs/saturno.jpg)](https://universo-errante.vercel.app/?lang=es#saturno) | [![La constelación de Orión, con su dibujo](docs/orion.jpg)](https://universo-errante.vercel.app/?lang=es#con-ori) |
| [Sagitario A\*](https://universo-errante.vercel.app/?lang=es#sgr-a) | [Andrómeda](https://universo-errante.vercel.app/?lang=es#andromeda) |
| [![El agujero negro Sagitario A*](docs/agujero.jpg)](https://universo-errante.vercel.app/?lang=es#sgr-a) | [![La galaxia de Andrómeda](docs/andromeda.jpg)](https://universo-errante.vercel.app/?lang=es#andromeda) |

## Qué contiene

- **Sistema solar**: Sol, planetas, lunas principales, anillos, cinturones, cometas y sondas, en la posición que les corresponde en la fecha del reloj.
- **Estrellas**: 109,606 del catálogo Hipparcos y otros, con su distancia, brillo y color.
- **Constelaciones**: las 88 oficiales, con su historia y su dibujo, y otras 495 figuras de 13 tradiciones más. Cada una se puede mirar de lado para ver a qué distancia está cada estrella.
- **Exoplanetas**: 3,803 sistemas visitables, con órbitas y zona habitable.
- **Agujeros negros**: se traza cada rayo de luz por el espacio curvo de Schwarzschild.
- **Nebulosas, púlsares y cúmulos**: volúmenes de gas y catálogos completos.
- **Galaxias**: la Vía Láctea y 10,182 más, colocadas según su distancia medida. Se puede entrar en ellas; Andrómeda tiene además sus propias estrellas, cúmulos y nebulosas.
- **Gran escala**: Laniakea, la red cósmica y el borde del universo observable.

La interfaz incluye buscador, control del tiempo, regla de escalas, recorrido guiado de 16 paradas y enlaces directos a cada objeto, como [`/#saturno`](https://universo-errante.vercel.app/#saturno) o [`/#con-ori`](https://universo-errante.vercel.app/#con-ori).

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
| `npm test` | Pruebas de efemérides, cámara, portada, constelaciones, idiomas y coherencia de los datos |
| `npm run build` | Comprueba tipos y genera `dist/` |
| `npm run preview` | Sirve `dist/` en local, tal como se publica |

La web está en Vercel: cada cambio que se sube a la rama principal del repositorio se publica solo.

Parámetros útiles en la dirección: `?calidad=baja`, `?calidad=media` o `?calidad=alta`. Sin parámetro, la calidad se ajusta sola al equipo.

La portada se abre con una imagen de la Tierra ya calculada (`public/inicio`, una cada dos horas y para tres estaciones), en el sitio exacto que ocupará la escena, que la releva sin salto cuando está lista. Si cambia el aspecto de la Tierra o su encuadre, se regeneran con `node scripts/portada_tierra.mjs` y el servidor local en marcha; necesita Playwright.

## Cómo está hecho

TypeScript, three.js y shaders propios, sin framework ni servidor: es un sitio estático.

- Las posiciones se guardan en kilómetros con doble precisión y la cámara está siempre en el origen, así que la misma escena sirve para 400 km y para 93,000 millones de años luz.
- Los vuelos siguen la trayectoria óptima de zoom y desplazamiento de van Wijk y Nuij.
- La imagen se calcula en HDR, con destello y mapeo de tonos neutro.
- De las galaxias y nebulosas solo se calcula la parte de la pantalla que ocupan.
- Nada pesado ocurre de golpe: los shaders se compilan en segundo plano, las imágenes se decodifican en otro hilo y suben por franjas, y los modelos de galaxias y el cielo que curva un agujero negro se dibujan por partes, en varios cuadros.
- Primero se descarga lo que se ve al entrar; lo que pesa y queda lejos, al final.
- Si el equipo no da más de sí, baja la resolución lo justo y la recupera cuando puede.
- Cuando un mapa se queda sin resolución, los planetas pasan a filtro bicúbico y el detalle restante es procedimental.

```
src/core     cámara, vuelo, reloj, efemérides, post-proceso
src/scene    lo que se dibuja: planetas, estrellas, galaxias, agujeros negros…
src/data     textos y datos de las fichas
src/ui       ficha, buscador, regla, tiempo, recorrido, cartas de constelaciones
scripts      conversión de catálogos y mapas originales (Python) e imágenes de la portada
public       mapas y catálogos ya convertidos
tests        pruebas
docs         capturas de este documento
```

## Créditos

Autores y licencias de cada catálogo y mapa: [public/CREDITOS.md](public/CREDITOS.md), y en inglés [public/CREDITS.md](public/CREDITS.md). Los mapas de Plutón y Caronte solo permiten uso no comercial.
