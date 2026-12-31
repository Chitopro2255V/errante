#!/usr/bin/env python3
"""Convierte catálogos astronómicos públicos en binarios compactos para la web.

Uso:  python3 scripts/build_catalogs.py <carpeta_fuentes> public/data

Fuentes (ver CREDITOS.md):
  hyg.csv            HYG v4.1               CC BY-SA 4.0
  NGC.csv            OpenNGC                CC BY-SA 4.0
  systems.xml.gz     Open Exoplanet Cat.    MIT
  skyculture.json    Stellarium (modern)    CC BY-SA 4.0
  pulsars.stc        ATNF vía Celestia      CC BY 4.0
  openclusters.dsc   UCC (Perren+ 2023)     CC BY 4.0

Marco de referencia de salida: eclíptica J2000 con Y hacia el polo norte eclíptico:
  (x, y, z)_mundo = (x_ecl, z_ecl, -y_ecl)
"""
import csv, gzip, hashlib, json, math, re, sys
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
EPS = math.radians(23.4392911)
C_KMS, H0, OM = 299792.458, 70.0, 0.3
LY_PER_PC = 3.2615637769


def eq_to_world(v):
    v = np.asarray(v, float)
    x, y, z = v[..., 0], v[..., 1], v[..., 2]
    ye = math.cos(EPS) * y + math.sin(EPS) * z
    ze = -math.sin(EPS) * y + math.cos(EPS) * z
    return np.stack([x, ze, -ye], -1)


def unit_eq(ra_deg, dec_deg):
    r, d = np.radians(ra_deg), np.radians(dec_deg)
    return np.stack([np.cos(d) * np.cos(r), np.cos(d) * np.sin(r), np.sin(d)], -1)


def sexa(s, hours):
    p = re.split(r"[:\s]+", s.strip())
    sign = -1 if p[0].startswith("-") else 1
    a = [abs(float(q)) for q in p] + [0, 0]
    return sign * (a[0] + a[1] / 60 + a[2] / 3600) * (15 if hours else 1)


def h01(s):
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 0xFFFFFFFF


def write_json(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
    print(f"{name:24s}{(OUT / name).stat().st_size / 1024:9.0f} KB")


def write_bin(name, *arrays):
    with open(OUT / name, "wb") as f:
        for a in arrays:
            f.write(np.ascontiguousarray(a).tobytes())
            f.write(b"\0" * (-f.tell() % 4))
    print(f"{name:24s}{(OUT / name).stat().st_size / 1024:9.0f} KB")


# ------------------------------------------------------------------ estrellas
def guess_distance(r):
    """Distancia (pc) de una estrella visible sin paralaje fiable, por su tipo espectral y su luminosidad."""
    known = {"26220": 412, "26221": 412}  # Trapecio de Orión
    if r["hip"] in known:
        return known[r["hip"]]
    sp, m = r["spect"], float(r["mag"])
    t = sp[:1]
    if re.search(r"Ia-?0|Ia\+", sp):
        M = -8.6
    elif "Ia" in sp:
        M = -7.0
    elif "Ib" in sp or "I" in sp and "II" not in sp and "IV" not in sp:
        M = -5.4
    elif "II" in sp and "III" not in sp:
        M = -3.0
    elif "III" in sp:
        M = {"O": -5.4, "B": -3.4, "A": 0.0, "F": 1.0}.get(t, 0.3)
    else:
        M = {"O": -5.0, "B": -2.6, "A": 1.3, "F": 3.0, "G": 4.8, "W": -4.5, "C": -2.2}.get(t, 1.0)
    d = 500.0
    for _ in range(40):  # Extinción media de 0.7 magnitudes por kilopársec.
        d = 10 ** ((m - M + 5 - 0.7 * d / 1000) / 5)
    return min(max(d, 30), 3500)


rows = []
for r in csv.DictReader(open(SRC / "hyg.csv")):
    if r["proper"] == "Sol":
        continue
    if float(r["dist"]) >= 99999:
        # Sin distancia medida solo se guardan las que se ven a simple vista: sin ellas faltarían trazos de constelaciones.
        if float(r["mag"]) > 6.5:
            continue
        d = guess_distance(r)
        k = d / float(r["dist"])
        r.update({c: float(r[c]) * k for c in "xyz"}, dist=d, absmag=float(r["mag"]) - 5 * math.log10(d / 10), guess="~")
    rows.append(r)
rows.sort(key=lambda r: float(r["mag"]))
pos = eq_to_world([[float(r["x"]), float(r["y"]), float(r["z"])] for r in rows])
absmag = np.array([float(r["absmag"]) for r in rows])


def color_index(r):
    if r["ci"]:
        return float(r["ci"])
    base = {"O": -.3, "B": -.17, "A": .1, "F": .45, "G": .68, "K": 1.05, "M": 1.5, "D": .1, "W": -.2, "L": 2, "C": 2}
    return base.get(r["spect"][:1].upper(), .7)


ci = np.clip([color_index(r) for r in rows], -.4, 3)
write_bin("stars.bin", pos.astype("<f4"), np.round(absmag * 1000).astype("<i2"), np.round(ci * 1000).astype("<i2"))
hip_index = {int(r["hip"]): i for i, r in enumerate(rows) if r["hip"]}
hd_index = {int(r["hd"]): i for i, r in enumerate(rows) if r["hd"]}
(OUT / "stars_meta.txt").write_text("\n".join(
    "|".join([r["hip"], r["hd"], r["gl"].replace(" ", ""), r["proper"], r["bayer"], r["flam"], r["con"], r["spect"], r["rv"].rstrip("0").rstrip("."), *([r["guess"]] if "guess" in r else [])])
    for r in rows))
print("estrellas", len(rows))
named = {r["proper"]: i for i, r in enumerate(rows) if r["proper"]}

# ------------------------------------------------------------- constelaciones
sc = json.load(open(SRC / "skyculture.json"))
CON_ES = json.load(open(Path(__file__).with_name("constelaciones_es.json")))
cons, missing = [], 0
for c in sc["constellations"]:
    segs = []
    for line in c["lines"]:
        line = [h for h in line if isinstance(h, int)]
        for a, b in zip(line, line[1:]):
            if a in hip_index and b in hip_index:
                segs += [hip_index[a], hip_index[b]]
            else:
                missing += 1
    cid = c["id"].split()[-1]
    cons.append({"id": cid, "n": CON_ES[cid], "l": c["common_name"].get("native") or c["common_name"]["english"], "s": segs})
write_json("constellations.json", cons)
print("constelaciones", len(cons), "segmentos sin estrella", missing)

# ------------------------------------------------------------------ galaxias
# Distancias medidas (Mpc) para galaxias cercanas, donde la ley de Hubble no sirve.
D = {"NGC0224": .765, "NGC0598": .84, "NGC0205": .82, "NGC0221": .763, "NGC0185": .617, "NGC0147": .676, "IC0010": .75,
     "NGC6822": .5, "IC1613": .73, "NGC0300": 1.94, "NGC0055": 1.94, "NGC0253": 3.5, "NGC3031": 3.63, "NGC3034": 3.53,
     "NGC2403": 3.18, "NGC5128": 3.8, "NGC5236": 4.6, "NGC5457": 6.4, "NGC5194": 8.6, "NGC5195": 8.65, "NGC4594": 9.55,
     "NGC4486": 16.8, "NGC4826": 5.3, "NGC5055": 8.9, "NGC4736": 4.4, "NGC4258": 7.6, "NGC0628": 9.8, "NGC1068": 14.0,
     "NGC6946": 7.7, "NGC4449": 4.0, "NGC4631": 7.4, "NGC4565": 12.7, "NGC0891": 9.1, "NGC1300": 18.8, "NGC1365": 18.1,
     "NGC1316": 19.0, "NGC2903": 9.0, "NGC3115": 10.2, "NGC3627": 11.1, "NGC3623": 11.0, "NGC3628": 11.1, "NGC3351": 10.0,
     "NGC3368": 10.9, "NGC3379": 11.0, "NGC4038": 22.0, "NGC4039": 22.03, "NGC1569": 3.2, "NGC4214": 2.9, "NGC3109": 1.3,
     "NGC4395": 4.5, "NGC7793": 3.6, "NGC0247": 3.6, "IC0342": 3.4, "NGC2976": 3.6, "NGC3077": 3.8, "NGC4236": 4.4,
     "NGC4945": 3.7, "NGC5102": 3.7, "NGC5253": 3.6, "NGC0404": 3.1, "NGC1313": 4.3, "NGC1705": 5.5, "NGC4490": 7.0,
     "NGC7331": 14.7, "NGC2841": 14.1, "NGC1232": 21.0, "NGC1097": 14.5, "ESO056-115": .0496, "NGC0292": .0624,
     "NGC1275": 72.0, "NGC5866": 15.3, "NGC2683": 9.4, "NGC4244": 4.3, "NGC2366": 3.3, "IC2574": 3.9, "NGC4605": 5.5,
     "NGC5474": 6.8, "NGC5907": 17.0, "NGC4559": 8.9, "NGC4725": 12.4, "NGC4414": 17.7, "NGC4889": 94.0, "NGC4874": 94.5}


def comoving_mpc(z):
    zz = np.linspace(0, z, 24)
    return float(np.trapezoid(C_KMS / H0 / np.sqrt(OM * (1 + zz) ** 3 + 1 - OM), zz))


TYPES = ["E", "S0", "Sa", "Sb", "Sc", "Irr", "SBa", "SBb", "SBc"]


def classify(t):
    t = (t or "").replace("?", "")
    if t.startswith("E-S0") or t.startswith("S0"):
        return 1
    if t.startswith("E"):
        return 0
    if t.startswith("I") or t in ("Sm", "SBm", "SABm"):
        return 5
    bar = t.startswith("SB")
    core = re.sub(r"^S(AB|B|A)?", "", t)
    k = 2 if core.startswith("a") else 3 if core.startswith("b") else 4 if core[:1] in ("c", "d", "m") else 3
    return {2: 6, 3: 7, 4: 8}[k] if bar else k


ES = {"Andromeda Galaxy": "Galaxia de Andrómeda", "Triangulum Galaxy": "Galaxia del Triángulo", "Bode's Galaxy": "Galaxia de Bode",
      "Cigar Galaxy": "Galaxia del Cigarro", "Spindle Galaxy": "Galaxia del Huso", "Antennae Galaxies": "Galaxias Antennae",
      "Virgo Galaxy": "Virgo A", "Cocoon Galaxy": "Galaxia del Capullo", "Needle Galaxy": "Galaxia de la Aguja",
      "Sombrero Galaxy": "Galaxia del Sombrero", "Whale Galaxy": "Galaxia de la Ballena", "Umbrella Galaxy": "Galaxia del Paraguas",
      "Mice Galaxy": "Galaxias de los Ratones", "Black Eye Galaxy": "Galaxia del Ojo Negro", "Sunflower Galaxy": "Galaxia del Girasol",
      "Whirlpool Galaxy": "Galaxia Remolino", "Southern Pinwheel Galaxy": "Molinete Austral", "Fireworks Galaxy": "Galaxia de los Fuegos Artificiales",
      "Barnard's Galaxy": "Galaxia de Barnard", "Small Magellanic Cloud": "Pequeña Nube de Magallanes", "Butterfly Galaxies": "Galaxias Mariposa",
      "Medusa Galaxy Merger": "Galaxia Medusa", "Coma Pinwheel": "Molinete de Coma", "Eyes": "Los Ojos"}
gal, meta = [], []
VLG = 300.0  # corrección al baricentro del Grupo Local, hacia l=90°, b=0°
lgdir = unit_eq(np.array(318.0), np.array(48.3))
m87, coma = unit_eq(187.7059, 12.3911), unit_eq(194.95, 27.98)
for r in csv.DictReader(open(SRC / "NGC.csv"), delimiter=";"):
    if not (r["Type"].startswith("G") and r["Type"] not in ("GCl",)) or not r["RA"]:
        continue
    if not r["Redshift"] and r["Name"] not in D:
        continue
    ra, dec = sexa(r["RA"], True), sexa(r["Dec"], False)
    u = unit_eq(np.array(ra), np.array(dec))
    z = float(r["Redshift"] or 0)
    v = z * C_KMS + VLG * float(u @ lgdir)
    if r["Name"] in D:
        d, measured = D[r["Name"]], 1
    else:
        measured = 0
        sv, sc_ = math.degrees(math.acos(min(1, u @ m87))), math.degrees(math.acos(min(1, u @ coma)))
        g = math.sqrt(-2 * math.log(max(1e-9, h01(r["Name"] + "a")))) * math.cos(2 * math.pi * h01(r["Name"] + "b"))
        if sv < 8 and v < 2700:
            d = 16.5 + 1.6 * g  # cúmulo de Virgo: se elimina el «dedo de Dios»
        elif sc_ < 2.2 and 4200 < z * C_KMS < 9800:
            d = 99 + 2.2 * g
        elif v < 150:
            continue
        else:
            d = comoving_mpc(v / C_KMS)
    if d > 400:
        continue
    maj = float(r["MajAx"] or 0.8)
    mn = float(r["MinAx"] or maj * .7)
    pa = math.radians(float(r["PosAng"] or 360 * h01(r["Name"] + "p")))
    q = min(1, max(.05, mn / maj))
    ty = classify(r["Hubble"])
    diam = d * 1000 * math.radians(maj / 60)  # kpc
    north = np.array([-math.sin(math.radians(dec)) * math.cos(math.radians(ra)), -math.sin(math.radians(dec)) * math.sin(math.radians(ra)), math.cos(math.radians(dec))])
    east = np.array([-math.sin(math.radians(ra)), math.cos(math.radians(ra)), 0])
    major = math.cos(pa) * north + math.sin(pa) * east
    minor = math.cos(pa) * east - math.sin(pa) * north
    q0 = .55 if ty == 0 else .4 if ty == 5 else .16
    ci_ = math.sqrt(max(0, (q * q - q0 * q0) / (1 - q0 * q0)))
    si = math.sqrt(1 - ci_ * ci_) * (1 if h01(r["Name"]) > .5 else -1)
    normal = -ci_ * u + si * minor
    mag = r["V-Mag"] or r["B-Mag"] or (str(float(r["K-Mag"]) + 3) if r["K-Mag"] else "14")
    M = float(mag) - 5 * math.log10(d * 1e5)
    name = r["Common names"].split(",")[0]
    gal.append((*(eq_to_world(u) * d), min(diam, 160), *eq_to_world(normal), *eq_to_world(major), ty, max(-24, min(-10, M))))
    mm = f"M{int(r['M'])}" if r["M"] else ""
    meta.append("|".join([r["Name"], mm, ES.get(name, name), r["Hubble"], r["Const"], f"{z:.5f}" if r["Redshift"] else "", f"{float(mag):.1f}", str(measured)]))
order = sorted(range(len(gal)), key=lambda i: gal[i][11])
G = np.array([gal[i] for i in order])
write_bin("galaxies.bin", G[:, :3].astype("<f4"), G[:, 3].astype("<f4"), np.round(G[:, 4:7] * 127).astype("i1"), np.round(G[:, 7:10] * 127).astype("i1"),
          G[:, 10].astype("u1"), np.round((G[:, 11] + 25) * 15).clip(0, 255).astype("u1"))
(OUT / "galaxies_meta.txt").write_text("\n".join(meta[i] for i in order))
print("galaxias", len(G), "dist. mediana Mpc", np.median(np.linalg.norm(G[:, :3], axis=1)))

# --------------------------------------------------------------- exoplanetas
def num(e, tag):
    x = e.find(tag)
    if x is None or not (x.text or "").strip():
        return None
    try:
        return float(x.text)
    except ValueError:
        return None


def rnd(x, n=4):
    return None if x is None else float(f"{x:.{n}g}")


root = ET.fromstring(gzip.open(SRC / "systems.xml.gz").read())
exo, npl = [], 0
for s in root.iter("system"):
    ra, dec, dist = s.findtext("rightascension"), s.findtext("declination"), num(s, "distance")
    if not ra or not dec or not dist or s.findtext("name") == "Sun":
        continue
    stars = []
    hyg = -1
    for st in s.iter("star"):
        ps = []
        for p in st.findall("planet"):
            if "Confirmed" not in " ".join(l.text or "" for l in p.findall("list")):
                continue
            ps.append([p.findtext("name"), rnd(num(p, "mass")), rnd(num(p, "radius")), rnd(num(p, "period"), 6), rnd(num(p, "semimajoraxis")),
                       rnd(num(p, "eccentricity"), 3), rnd(num(p, "temperature")), int(num(p, "discoveryyear") or 0) or None, p.findtext("discoverymethod")])
        for n in st.findall("name"):
            m = re.match(r"HIP (\d+)", n.text or "")
            if m and int(m[1]) in hip_index:
                hyg = hip_index[int(m[1])]
            m = re.match(r"HD (\d+)$", n.text or "")
            if m and hyg < 0 and int(m[1]) in hd_index:
                hyg = hd_index[int(m[1])]
        if ps:
            npl += len(ps)
            stars.append([st.findtext("name"), rnd(num(st, "temperature")), rnd(num(st, "radius")), rnd(num(st, "mass")), st.findtext("spectraltype"), rnd(num(st, "magV")), ps])
    circ = []
    for b in s.iter("binary"):
        for p in b.findall("planet"):
            circ.append([p.findtext("name"), rnd(num(p, "mass")), rnd(num(p, "radius")), rnd(num(p, "period"), 6), rnd(num(p, "semimajoraxis")),
                         rnd(num(p, "eccentricity"), 3), rnd(num(p, "temperature")), int(num(p, "discoveryyear") or 0) or None, p.findtext("discoverymethod")])
        if circ and not stars:
            ss = b.findall("star")
            st = ss[0] if ss else None
            comp = ss[1] if len(ss) > 1 else None
            stars.append([s.findtext("name"), rnd(num(st, "temperature")) if st is not None else None, rnd(num(st, "radius")) if st is not None else None,
                          rnd(num(st, "mass")) if st is not None else None, st.findtext("spectraltype") if st is not None else None, None, circ,
                          [rnd(num(comp, "temperature")), rnd(num(comp, "radius")), rnd(num(comp, "mass")), rnd(num(b, "period"), 6), rnd(num(b, "semimajoraxis"))] if comp is not None else None])
            npl += len(circ)
    if not stars:
        continue
    st = max(stars, key=lambda x: len(x[6]))
    if hyg >= 0:
        p = pos[hyg]
    else:
        p = eq_to_world(unit_eq(np.array(sexa(ra, True)), np.array(sexa(dec, False)))) * dist
    exo.append([st[0], [round(float(c), 5) for c in p], hyg, st[1], st[2], st[3], st[4], st[5], st[6]] + ([st[7]] if len(st) > 7 and st[7] else []))
exo.sort(key=lambda e: math.hypot(*e[1]))
write_json("exoplanets.json", exo)
print("sistemas", len(exo), "planetas", npl)

# --------------------------------------------------------- púlsares y cúmulos
def blocks(path, kw):
    for m in re.finditer(kw + r'\s*"([^"]+)"\s*\{(.*?)\}', open(path).read(), re.S):
        kv = dict(re.findall(r"^\s*(\w+)\s+([-\d.eE+]+)", m[2], re.M))
        yield m[1], {k: float(v) for k, v in kv.items()}


P, pm = [], []
for n, k in blocks(SRC / "pulsars.stc", r"(?m)^"):
    if "Distance" not in k or not n.startswith("PSR"):
        continue
    d = k["Distance"] / LY_PER_PC
    if not 10 < d < 30000:
        continue
    P.append(eq_to_world(unit_eq(np.array(k["RA"]), np.array(k["Dec"]))) * d)
    pm.append(f"{n[4:]}|{k.get('RotationPeriod', 0) * 3600:.6g}")
write_bin("pulsars.bin", np.array(P).astype("<f4"))
(OUT / "pulsars_meta.txt").write_text("\n".join(pm))
print("púlsares", len(P))
K, km = [], []
for n, k in blocks(SRC / "openclusters.dsc", "OpenCluster"):
    if "Distance" not in k:
        continue
    d = k["Distance"] / LY_PER_PC
    K.append((*(eq_to_world(unit_eq(np.array(k["RA"] * 15), np.array(k["Dec"]))) * d), k.get("Radius", 10) / LY_PER_PC))
    km.append(n.split(":")[0])
write_bin("clusters.bin", np.array(K).astype("<f4"))
(OUT / "clusters_meta.txt").write_text("\n".join(km))
print("cúmulos", len(K))
write_json("manifest.json", {"stars": len(rows), "galaxies": len(G), "exosystems": len(exo), "exoplanets": npl, "pulsars": len(P), "clusters": len(K)})
