"""Packs the still pictures the gore uses. Data, not colour: the game's shaders do the colouring and lighting.

    python surfaces.py <folder of brushNNN.png> <blood_0.png> <gutsy.png> <output folder>

stains.png  4 x 4 blood stains, from scans of real ink splatters. Red: how thick. Green, blue: surface slope.
skin.png    Eight rings of earthworm skin, all the way round. Red, green: slope. Blue: shade.
flesh.png   Wet meat. Red, green: slope. Blue: shade.
"""
import sys, glob, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, zoom, map_coordinates
INK, SPRAY, GUTS, OUT = sys.argv[1:5]; rng = np.random.default_rng(4)
def save(name, a): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, name), optimize=True)
def slopes(h, k, wrap=False):
    if wrap: gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    else: gy, gx = np.gradient(h)
    n = np.stack([-gx * k, gy * k, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n[..., 0] * .5 + .5, n[..., 1] * .5 + .5

# ---- stains ----
C, S = 256, 4; sheet = np.dstack([np.zeros((C * S, C * S)), np.full((C * S, C * S), .5), np.full((C * S, C * S), .5)])
def fit(a, size=C * 4, margin=.05, square=True):
    ys, xs = np.where(a > .25); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; m = max(a.shape); b = np.zeros((m, m)); o = [(m - n) // 2 for n in a.shape]; b[o[0]:o[0] + a.shape[0], o[1]:o[1] + a.shape[1]] = a
    k = int(size * (1 - 2 * margin)); b = np.asarray(Image.fromarray((b * 255).astype(np.uint8)).resize((k, k), Image.BICUBIC)) / 255; p = (size - k) // 2; return np.pad(b, ((p, size - k - p),) * 2)
def ink(n): a = np.asarray(Image.open(os.path.join(INK, f'{n:03d}.png')).convert('RGBA')).astype(float)[..., 3] / 255; a = np.pad(a, 6); return gaussian_filter(np.clip(a * 1.4, 0, 1), .8)
spray = gaussian_filter(np.asarray(Image.open(SPRAY).convert('RGBA')).astype(float)[..., 3] / 255, .6)
def cut(cx, cy, r): y, x = np.mgrid[0:spray.shape[0], 0:spray.shape[1]]; d = np.hypot(x - cx, y - cy) / r; n = gaussian_filter(rng.normal(size=spray.shape), 26); n /= n.std(); a = spray * (d + n * .13 < 1); return a[max(0, int(cy - r * 1.4)):int(cy + r * 1.4), max(0, int(cx - r * 1.4)):int(cx + r * 1.4)]
def drip(seed):                                    # runs down a trunk: a smear at the top, then thin trails that end in a bead
    r = np.random.default_rng(seed); q = C * 4; y, x = np.mgrid[0:q, 0:q] / q; a = np.zeros((q, q)); n = gaussian_filter(r.normal(size=(q, q)), 22); n /= n.std()
    a = np.maximum(a, np.clip((.15 - np.hypot((x - .5) * .62, y - .17) + n * .02) * 60, 0, 1))
    for _ in range(9): cx, w, L = r.uniform(.3, .7), r.uniform(.007, .016), r.uniform(.3, .94); wob = cx + .008 * np.sin(y * r.uniform(9, 22) + r.uniform(0, 6)); W = w * (.75 + .3 * np.sin(y * 31 + cx * 40)) ; a = np.maximum(a, np.clip((W - abs(x - wob)) * 300, 0, 1) * (y > .12) * (y < L)); a = np.maximum(a, np.clip((w * 1.7 - np.hypot(x - wob, (y - L) * .7)) * 300, 0, 1))
    return a
def scorch():
    q = C * 4; y, x = np.mgrid[0:q, 0:q] / q * 2 - 1; r, t = np.hypot(x, y), np.arctan2(y, x); m = 96; ray = np.interp((t + np.pi) / (2 * np.pi) * m, np.arange(m + 1), np.append(v := rng.uniform(0, 1, m) ** 1.6, v[0])); n = gaussian_filter(rng.normal(size=(q, q)), 7); n /= n.std(); n2 = gaussian_filter(rng.normal(size=(q, q)), 30); n2 /= n2.std(); return np.clip(1.15 - r / (.42 + .4 * ray) + n * .1 + n2 * .16, 0, 1) * np.clip((1 - r) * 6, 0, 1)
cells = [ink(k) for k in (79, 98, 92, 81, 86, 100, 85, 91)] + [cut(700, 560, 150), cut(300, 660, 170), cut(1030, 260, 165), cut(1180, 700, 170)] + [ink(82), ink(93), drip(5), None]
for i, a in enumerate(cells):
    flat = a is None; a = scorch() if flat else (a if a.shape[0] == C * 4 else fit(a)); solid = a > .4; d = distance_transform_edt(solid) / (C * 4); body = np.sqrt(np.clip(d / .03, 0, 1)); n = gaussian_filter(rng.normal(size=a.shape), 40); n /= n.std(); h = gaussian_filter(np.where(solid, .35 + .65 * body * np.clip(.8 + n * .13, .3, 1), a * .35), 3)
    sx, sy = slopes(h, 34); red = a * .8 if flat else np.where(a > .08, np.clip(a, 0, 1) * (.34 + .66 * np.clip(h, 0, 1)), 0); t = np.stack([red, np.full_like(a, .5) if flat else sx, np.full_like(a, .5) if flat else sy], -1).reshape(C, 4, C, 4, 3).mean((1, 3)); t[:3] = t[-3:] = t[:, :3] = t[:, -3:] = (0, .5, .5); r, c = divmod(i, S); sheet[r * C:(r + 1) * C, c * C:(c + 1) * C] = t
save('stains.png', sheet)

# ---- skin: x runs along the worm, y runs round it. Both ends meet. ----
W, H, RINGS = 512, 512, 8
def nz(sx, sy, seed): r = np.random.default_rng(seed); a = gaussian_filter(r.normal(size=(H, W)), (sy, sx), mode='wrap'); return a / a.std()
y, x = np.mgrid[0:H, 0:W]; edges = np.arange(RINGS) + rng.uniform(-.09, .09, RINGS); u = (x / W * RINGS + nz(14, 34, 1) * .022 + nz(3, 9, 2) * .008) % RINGS; e = np.append(edges, edges[0] + RINGS); k = np.searchsorted(e, np.where(u < e[0], u + RINGS, u), side='right') - 1; k = np.clip(k, 0, RINGS - 1); uu = np.where(u < e[0], u + RINGS, u); f = (uu - e[k]) / (e[k + 1] - e[k])
ring = np.clip(1 - np.abs(f * 2 - 1) ** 3.2, 0, 1) ** .6; minor = np.exp(-((f - .34 - nz(8, 30, 3) * .02) / .035) ** 2) + np.exp(-((f - .69 - nz(8, 30, 4) * .02) / .035) ** 2)
fibre = nz(9, 1.1, 5) * .5 + nz(26, 2.2, 6) * .5; crease = np.clip(np.abs(nz(5, 7, 7)) * 2.2, 0, 1); fine = nz(1.3, 1.6, 8)
h = ring * 1. - minor * .14 * (.6 + .4 * nz(20, 24, 9).clip(-1, 1)) + fibre * .022 + (crease - 1) * .07 + fine * .014
for a in (.2, .29, .71, .8):                       # the tiny bristles it grips with, four pairs a ring, low on the sides
    for q in range(RINGS): cx, cy = (e[q] + .5 * (e[q + 1] - e[q])) / RINGS * W % W, (a + rng.normal(0, .002)) * H; dx = (x - cx + W / 2) % W - W / 2; b = np.exp(-(dx ** 2 + (y - cy) ** 2) / 7.); h += b * .32
sx, sy = slopes(h, 5.2, True); shade = np.clip(.28 + .62 * gaussian_filter(ring, 1, mode='wrap') - minor * .1 + nz(18, 22, 11) * .055 + nz(4, 5, 12) * .03 + fibre * .02, 0, 1); save('skin.png', np.stack([sx, sy, shade], -1))

# ---- flesh ----
g = np.asarray(Image.open(GUTS).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(float) / 255; g = g[300:812, 420:932]; l = g.mean(-1); low = gaussian_filter(l, 40, mode='reflect'); l = l - low * .75; l = (l - l.min()) / (l.max() - l.min()); q = 512; m = np.clip((np.minimum(np.minimum(*np.mgrid[0:q, 0:q]), q - 1 - np.maximum(*np.mgrid[0:q, 0:q])) / 90), 0, 1); m = m * m * (3 - 2 * m); l = l * m + np.roll(np.roll(l, q // 2, 0), q // 2, 1) * (1 - m)   # blended so it repeats
l = np.asarray(Image.fromarray((np.clip(l, 0, 1) * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS)) / 255; h = gaussian_filter(l, .8, mode='wrap'); sx, sy = slopes(h, 9, True); lo, hi = np.percentile(h, (2, 98)); save('flesh.png', np.stack([sx, sy, np.clip((h - lo) / (hi - lo), 0, 1)], -1))
