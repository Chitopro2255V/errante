"""Convierte las culturas del cielo de Stellarium al formato de Errante.

Uso: python3 -I scripts/build_sky.py CARPETA
CARPETA contiene c/<cultura>/index.json, po/<cultura>.es.po e img/<cultura>/*.webp,
descargados de https://github.com/Stellarium/stellarium-skycultures
"""
import json
import re
import shutil
import sys
from pathlib import Path

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
OUT = DATA / "cielos"
TEX = ROOT / "public" / "textures" / "cielo"
NAMES = json.load(open(Path(__file__).with_name("cielos_es.json")))
ENGLISH = json.load(open(Path(__file__).with_name("cielos_en.json")))

hip = {}
for i, line in enumerate((DATA / "stars_meta.txt").read_text().split("\n")):
    h = line.split("|", 1)[0]
    if h:
        hip[int(h)] = i


def po(culture):
    """Traducciones de un archivo .po."""
    out = {}
    path = SRC / "po" / f"{culture}.es.po"
    text = lambda x: "".join(json.loads(q) for q in re.findall(r'"(?:[^"\\]|\\.)*"', x))
    for block in path.read_text().split("\n\n"):
        m = re.search(r'msgid ((?:"(?:[^"\\]|\\.)*"\s*)+)msgstr ((?:"(?:[^"\\]|\\.)*"\s*)+)', block)
        if m:
            out[text(m[1])] = text(m[2])
    return out


def english(culture, key, c):
    """Nombre inglés: el revisado a mano o, si no, el de Stellarium sin la aclaración entre paréntesis."""
    name = ENGLISH.get(culture, {}).get(key) or re.sub(r"\s*\(.*\)$", "", c["common_name"]["english"])
    return name[0].upper() + name[1:]


def segments(lines):
    """Pares de índices de estrella. Una estrella sola se guarda como par repetido."""
    segs, lost = [], 0
    for line in lines:
        line = [h for h in line if isinstance(h, int)]
        for a, b in zip(line, line[1:] if len(line) > 1 else line):
            if a in hip and b in hip:
                segs += [hip[a], hip[b]]
            else:
                lost += 1
    return segs, lost


def figure(culture, c):
    """Dibujo de la figura: archivo, tamaño y tres estrellas de anclaje (x, y, índice)."""
    im = c.get("image")
    if not im:
        return None
    name = Path(im["file"]).name
    src = SRC / "img" / culture / name
    if not src.exists() or not all(a["hip"] in hip for a in im["anchors"]):
        print("  sin dibujo", culture, c["id"])
        return None
    TEX.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, TEX / name)
    return [name, *im["size"], *[v for a in im["anchors"] for v in (*a["pos"], hip[a["hip"]])]]


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print(path.name, len(data), f"{path.stat().st_size / 1024:.0f} KB")


def load(culture):
    return json.load(open(SRC / "c" / culture / "index.json"))


# Las 88 oficiales: se conservan los trazos y se añade el dibujo.
west = load("western")
cons = json.load(open(DATA / "constellations.json"))
by = {{"Tra": "TrA"}.get(c["iau"], c["iau"]): c for c in west["constellations"]}
assert set(ENGLISH["western"]) == {c["id"] for c in cons}
for c in cons:
    c["e"] = ENGLISH["western"][c["id"]]
    f = figure("western", by[c["id"]])
    if f:
        c["f"] = f
write(DATA / "constellations.json", cons)

OUT.mkdir(exist_ok=True)
for culture in ["chinese", "indian", "japanese_moon_stations", "boorong", "hawaiian_starlines", "tukano", "tongan", "sami", "maori", "norse", "mongolian", "blackfoot"]:
    es = po(culture)
    fixed = NAMES[culture]
    res = []
    for c in load(culture)["constellations"]:
        key = c["id"].split()[-1]
        segs, lost = segments(c.get("lines", []))
        if not segs:
            continue
        if lost:
            print("  trazos perdidos", culture, key, lost)
        cn = c["common_name"]
        name = fixed.get(key)
        if not name:
            name = re.sub(r"\s*\(.*\)$", "", es[cn["english"]])
            name = name[0] + name[1:].lower()
        native = re.sub(r"\s*\(.*\)$", "", cn.get("native") or NAMES["nativos"].get(f"{culture}/{key}", ""))
        said = NAMES["pronunciacion"].get(f"{culture}/{key}") or re.sub(r"\s*\(.*\)$", "", cn.get("pronounce", ""))
        item = {"i": key.lower(), "n": name, "e": english(culture, key, c), "s": segs}
        if culture.startswith(("hawaiian", "tongan")):
            native = re.sub(r"[`'’]", "ʻ", native)
        if native:
            item["l"] = native
        if said:
            item["p"] = said
        f = figure(culture, c)
        if f:
            item["f"] = f
        res.append(item)
    write(OUT / f"{culture.split('_')[0]}.json", res)

res = []
for a in west["asterisms"]:
    key = a["id"].split()[-1]
    if key in NAMES["asterismos"]:
        segs, lost = segments(a["lines"])
        if lost:
            print("  trazos perdidos", key, lost)
        res.append({"i": key.lower(), "n": NAMES["asterismos"][key], "e": english("asterismos", key, a), "s": segs})
assert len(res) == len(NAMES["asterismos"])
write(OUT / "asterismos.json", res)
