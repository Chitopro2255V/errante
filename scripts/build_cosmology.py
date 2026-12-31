#!/usr/bin/env python3
"""Genera la red cósmica y el fondo de microondas a partir del modelo ΛCDM.

- web.bin:  partículas de una caja periódica con espectro de materia de CAMB
            desplazadas con la aproximación de Zel'dovich.
- cmb.webp:  realización gaussiana del espectro angular C_l (Planck 2018).
Son realizaciones estadísticas, no mapas observados.
"""
import sys
from pathlib import Path
import numpy as np, camb, healpy as hp
from PIL import Image

DATA, TEX = Path(sys.argv[1]), Path(sys.argv[2])
rng = np.random.default_rng(1929)
pars = camb.set_params(H0=67.4, ombh2=.0224, omch2=.120, ns=.965, As=2.1e-9, tau=.054, lmax=1500)
pars.set_matter_power(redshifts=[0.0], kmax=10)
res = camb.get_results(pars)
kh, _, pk = res.get_matter_power_spectrum(minkh=1e-3, maxkh=8, npoints=300)

# --- red cósmica
L, N = 500.0, 144  # Mpc/h, rejilla
k1 = 2 * np.pi * np.fft.fftfreq(N, L / N)
kz = 2 * np.pi * np.fft.rfftfreq(N, L / N)
KX, KY, KZ = np.meshgrid(k1, k1, kz, indexing="ij")
k2 = KX**2 + KY**2 + KZ**2
k2[0, 0, 0] = 1
P = np.exp(np.interp(np.log(np.sqrt(k2)), np.log(kh), np.log(pk[0])))
P *= np.exp(-k2 * 1.6**2)  # suaviza escalas ya virializadas para conservar filamentos nítidos
white = np.fft.rfftn(rng.standard_normal((N, N, N)))
delta = white * np.sqrt(P * N**3 / L**3)
delta[0, 0, 0] = 0
g = (np.arange(N) + .5) * L / N
q = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1)
psi = np.stack([np.fft.irfftn(1j * K / k2 * delta, s=(N, N, N), axes=(0, 1, 2)) for K in (KX, KY, KZ)], -1)
x = ((q + 1.0 * psi).reshape(-1, 3)) % L
M = 160
idx = (x / L * M).astype(int) % M
rho = np.bincount(np.ravel_multi_index(idx.T, (M, M, M)), minlength=M**3).reshape(M, M, M).astype(float)
f = np.fft.rfftn(rho)
kk = np.fft.fftfreq(M)[:, None, None]**2 + np.fft.fftfreq(M)[None, :, None]**2 + np.fft.rfftfreq(M)[None, None, :]**2
rho = np.fft.irfftn(f * np.exp(-kk * 2 * np.pi**2 * .9**2), s=(M, M, M), axes=(0, 1, 2))
rho /= rho.mean()
r = rho[idx[:, 0], idx[:, 1], idx[:, 2]]
w = np.clip(r - .7, 0.015, None) ** .9  # sesgo: las galaxias trazan los picos de densidad
n = 260_000
sel = rng.choice(len(x), n, replace=False, p=w / w.sum())
p, d = x[sel], r[sel]
p = (p + rng.normal(0, .55, p.shape)) % L
(DATA / "web.bin").write_bytes((p / L * 65535).round().astype("<u2").tobytes() + (np.clip(np.log2(d + 1) / 5, 0, 1) * 255).astype("u1").tobytes())
print("red cósmica", n, "densidad p50/p99", np.percentile(d, [50, 99]))

# --- CMB
cl = res.get_cmb_power_spectra(pars, CMB_unit="muK", raw_cl=True)["total"][:, 0]
np.random.seed(1965)
m = hp.synfast(cl, 512, lmax=1200, fwhm=np.radians(.35))
H, W = 1024, 2048
th = (np.arange(H) + .5) / H * np.pi
ph = (np.arange(W) + .5) / W * 2 * np.pi
T, F = np.meshgrid(th, ph, indexing="ij")
v = np.clip(hp.get_interp_val(m, T, F) / 300, -1, 1) * .5 + .5
stops = np.array([[0, 6, 28, 110], [.25, 16, 96, 200], [.42, 120, 190, 225], [.5, 236, 226, 200], [.6, 250, 190, 90], [.78, 226, 90, 24], [1, 122, 12, 10]], float)
img = np.stack([np.interp(v, stops[:, 0], stops[:, c]) for c in (1, 2, 3)], -1).astype("u1")
Image.fromarray(img).save(TEX / "cmb.webp", quality=80, method=6)
