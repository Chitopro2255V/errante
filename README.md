# Errante

https://universo-errante.vercel.app

Un atlas navegable del universo conocido, en el navegador. Se viaja sin cortes de la superficie de la Tierra al fondo cósmico de microondas, y cada objeto que se pulsa muestra su ficha.

![Errante](public/portada.jpg)

## Qué contiene

- **Sistema solar**: Sol, planetas, lunas principales, anillos, cinturones, cometas y sondas, en la posición que les corresponde en la fecha del reloj.
- **Estrellas**: 109,400 del catálogo Hipparcos y otros, con su distancia, brillo y color.
- **Exoplanetas**: 3,803 sistemas visitables, con órbitas y zona habitable.
- **Agujeros negros**: se traza cada rayo de luz por el espacio curvo de Schwarzschild.
- **Nebulosas, púlsares y cúmulos**: volúmenes de gas y catálogos completos.
- **Galaxias**: la Vía Láctea y 10,182 más, colocadas según su distancia medida.
- **Gran escala**: Laniakea, la red cósmica y el borde del universo observable.

La interfaz incluye buscador, control del tiempo, regla de escalas, recorrido guiado de 14 paradas y enlaces directos, como `/#saturno`.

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
| `npm test` | Pruebas de efemérides, vuelo de la cámara y coherencia de los datos |
| `npm run build` | Comprueba tipos y genera `dist/` |

Parámetros útiles en la dirección: `?calidad=baja`, `?calidad=media` o `?calidad=alta`. Sin parámetro, la calidad se ajusta sola al equipo.

## Cómo está hecho

TypeScript, three.js y shaders propios, sin framework ni servidor: es un sitio estático.

- Las posiciones se guardan en kilómetros con doble precisión y la cámara está siempre en el origen, así que la misma escena sirve para 400 km y para 93,000 millones de años luz.
- Los vuelos siguen la trayectoria óptima de zoom y desplazamiento de van Wijk y Nuij.
- La imagen se calcula en HDR, con destello y mapeo de tonos neutro.

```
src/core     cámara, vuelo, reloj, efemérides, post-proceso
src/scene    lo que se dibuja: planetas, estrellas, galaxias, agujeros negros…
src/data     textos y datos de las fichas
src/ui       ficha, buscador, regla, tiempo, recorrido
scripts      conversión de catálogos y mapas originales (Python)
public       mapas y catálogos ya convertidos
```

## Créditos

Autores y licencias de cada catálogo y mapa: [public/CREDITOS.md](public/CREDITOS.md). Los mapas de Plutón y Caronte solo permiten uso no comercial.
