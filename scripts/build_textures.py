#!/usr/bin/env python3
"""Convierte los mapas planetarios originales a WebP por niveles de detalle.

Uso: python3 scripts/build_textures.py <celestia/textures> <mapas_tierra> public/textures
Licencias y autores en CREDITOS.md.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
CEL, EARTH, OUT = (Path(a) for a in sys.argv[1:4])


def find(n):
    for d in ("hires", "medres", "lores"):
        for e in ("jpg", "png"):
            f = CEL / d / f"{n}.{e}"
            if f.exists():
                return f
    raise FileNotFoundError(n)


def save(im, name, q):
    f = OUT / f"{name}.webp"
    im.save(f, quality=q, method=5)
    return f"{f.name:28s}{im.size[0]:6d}{f.stat().st_size / 1024:9.0f} KB"


def levels(src, name, widths, q=84, mode="RGB", fn=None):
    im = Image.open(src)
    im = im.convert(mode)
    if fn:
        im = fn(im)
    out = []
    for w in widths:
        r = im if im.size[0] == w else im.resize((w, w // 2), Image.LANCZOS)
        out.append(save(r, f"{name}-{w // 1024}k" if w >= 1024 else f"{name}-s", q))
    return out


def body(n):
    f = find(n)
    w = Image.open(f).size[0]
    big = {"moon", "mars", "jupiter", "mercury", "pluto", "io", "europa", "ganymede", "callisto", "titan", "saturn", "venus", "enceladus", "triton", "charon"}
    ws = ([4096] if w >= 4096 and n in big else []) + ([2048] if w >= 2048 else []) + [512]
    return levels(f, n, ws, 91)


def normal(n, w):
    im = Image.open(find(f"{n}-normal")).convert("RGB").resize((w, w // 2), Image.LANCZOS)
    f = OUT / f"{n}-normal.jpg"
    im.save(f, quality=88, subsampling=0, optimize=True)
    return [f"{f.name:28s}{w:6d}{f.stat().st_size / 1024:9.0f} KB"]


def ring(n):
    im = Image.open(find(f"{n}-rings")).convert("RGBA").resize((2048, 1), Image.LANCZOS)
    im = im.resize((2048, 4), Image.NEAREST)
    im.save(OUT / f"{n}-rings.png", optimize=True)
    return [f"{n}-rings.png"]


def uranus(_):
    # Urano visto por Voyager 2 es casi uniforme: gradiente latitudinal con casquete polar claro.
    lat = np.linspace(np.pi / 2, -np.pi / 2, 256)[:, None]
    lon = np.linspace(0, 2 * np.pi, 512, endpoint=False)[None]
    band = .02 * np.sin(lat * 14) + .012 * np.sin(lat * 31 + .4)
    cap = 1 / (1 + np.exp(-(np.degrees(lat) - 48) / 6))
    wave = .004 * np.sin(lon * 5 + lat * 9)
    base = np.array([158, 214, 224])[None, None] * (1 + band + wave)[..., None]
    img = base * (1 - .5 * cap[..., None]) + np.array([214, 238, 240]) * .5 * cap[..., None]
    img *= (.93 + .07 * np.cos(lat))[..., None]
    return [save(Image.fromarray(img.clip(0, 255).astype("u1")), "uranus-s", 95)]


def earth(part):
    if part == "day":
        return levels(EARTH / "1.Albedo.jpg", "earth", [8192, 4096, 2048, 512], 84)
    if part == "night":
        return levels(EARTH / "3.night_lights_modified.png", "earth-night", [8192, 4096, 1024], 80, "L")
    if part == "clouds":
        return levels(EARTH / "2.Clouds.png", "earth-clouds", [4096, 2048, 1024], 86, "L")
    if part == "water":
        a = Image.open(EARTH / "4.Ocean.png")
        a = a.convert("RGB").convert("L")
        return [save(a, "earth-water-4k", 80), save(a.resize((1024, 512), Image.LANCZOS), "earth-water-1k", 85)]
    if part == "height":
        return levels(EARTH / "5.Bump.jpg", "earth-height", [4096, 1024], 88, "L")
    if part == "gaia":
        im = Image.open(EARTH / "6.Gaia_EDR3_darkened.png").convert("RGB")
        return [save(im, "gaia-8k", 80), save(im.resize((4096, 2048), Image.LANCZOS), "gaia-4k", 82), save(im.resize((1024, 512), Image.LANCZOS), "gaia-1k", 80)]


BODIES = """mercury venus venus-clouds mars moon jupiter saturn neptune pluto charon ceres phobos deimos io europa ganymede callisto
mimas enceladus tethys dione rhea titan titan-clouds iapetus miranda ariel umbriel titania oberon triton vesta 67p""".split()

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        jobs = [ex.submit(earth, p) for p in ("day", "gaia", "night", "clouds", "height", "water")]
        jobs += [ex.submit(body, b) for b in BODIES]
        jobs += [ex.submit(normal, *a) for a in (("moon", 4096), ("mars", 4096), ("mercury", 2048), ("ceres", 1024), ("pluto", 2048), ("charon", 1024))]
        jobs += [ex.submit(ring, r) for r in ("saturn", "uranus", "neptune")]
        jobs += [ex.submit(uranus, 0)]
        for j in jobs:
            print("\n".join(j.result()), flush=True)
