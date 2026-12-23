"""Simulates a fireball (hot gas, fuel, soot) on a 3D grid and writes a flipbook the game can light and colour.

    pip install numpy scipy numba pillow
    python fireball.py <grid> <pixels per frame> <seed> <output.png>

Red: glow of the fire. Green: light on the smoke. Blue: how solid the smoke is. 8 x 8 frames.
"""
import sys, time
import numpy as np, numba as nb
from scipy.fft import dctn, idctn
from scipy.ndimage import gaussian_filter, zoom
from PIL import Image

N, PX, SEED, OUT = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
FRAMES, SUB, DT = 64, 2, 1 / 60
X, Y, Z = N, int(N * 1.1), N                      # y is up; one unit is the width of the box
H = 1 / N; rng = np.random.default_rng(SEED); F = np.float32
nb.set_num_threads(4)

@nb.njit(parallel=True, fastmath=True)
def sample(f, px, py, pz, lo, hi):
    X, Y, Z = f.shape; out = np.empty_like(f)
    for i in nb.prange(X):
        for j in range(Y):
            for k in range(Z):
                x = min(max(px[i, j, k], 0.), X - 1.001); y = min(max(py[i, j, k], 0.), Y - 1.001); z = min(max(pz[i, j, k], 0.), Z - 1.001)
                a, b, c = int(x), int(y), int(z); u, v, w = x - a, y - b, z - c
                q = (f[a, b, c], f[a, b, c+1], f[a, b+1, c], f[a, b+1, c+1], f[a+1, b, c], f[a+1, b, c+1], f[a+1, b+1, c], f[a+1, b+1, c+1])
                out[i, j, k] = ((q[0]*(1-w)+q[1]*w)*(1-v)+(q[2]*(1-w)+q[3]*w)*v)*(1-u)+((q[4]*(1-w)+q[5]*w)*(1-v)+(q[6]*(1-w)+q[7]*w)*v)*u
                lo[i, j, k] = min(q); hi[i, j, k] = max(q)
    return out

GX, GY, GZ = np.meshgrid(np.arange(X, dtype=F), np.arange(Y, dtype=F), np.arange(Z, dtype=F), indexing='ij')
lo, hi, _a, _b = (np.zeros((X, Y, Z), F) for _ in range(4))
def advect(fields, u, v, w, dt):
    """MacCormack: carries each field along with the gas while keeping its fine detail."""
    s = F(dt / H); bx, by, bz = GX - u * s, GY - v * s, GZ - w * s; fx, fy, fz = GX + u * s, GY + v * s, GZ + w * s; out = []
    for f in fields:
        p = sample(f, bx, by, bz, lo, hi); back = sample(p, fx, fy, fz, _a, _b); out.append(np.clip(p + F(0.5) * (f - back), lo, hi))
    return out

kx, ky, kz = (np.pi * np.arange(n) / n for n in (X, Y, Z))
K = ((2 - 2 * np.cos(kx))[:, None, None] + (2 - 2 * np.cos(ky))[None, :, None] + (2 - 2 * np.cos(kz))[None, None, :]).astype(F); K[0, 0, 0] = 1
def d(f, ax): return np.gradient(f, axis=ax).astype(F)
def project(u, v, w, src):
    """Makes the gas incompressible, except where burning fuel makes it swell (src)."""
    v[:, 0] = 0; D = np.zeros_like(u); D[1:-1] += (u[2:] - u[:-2]) / 2; D[:, 1:-1] += (v[:, 2:] - v[:, :-2]) / 2; D[:, :, 1:-1] += (w[:, :, 2:] - w[:, :, :-2]) / 2
    D = D - src * F(H); D -= D.mean(); P = idctn(-dctn(D, type=2, workers=4) / K, type=2, workers=4).astype(F)
    u -= d(P, 0); v -= d(P, 1); w -= d(P, 2); return u, v, w
def noise(scale, amp):
    n = max(3, int(N / scale)); a = rng.normal(size=(n, int(n * 1.1) + 1, n)).astype(F); return zoom(a, (X / a.shape[0], Y / a.shape[1], Z / a.shape[2]), order=1)[:X, :Y, :Z] * F(amp)

u, v, w, T, fuel, soot = (np.zeros((X, Y, Z), F) for _ in range(6)); frames = []; t0 = time.time()
P = lambda x, y, z: np.sqrt((GX * H - x) ** 2 + (GY * H - y) ** 2 + (GZ * H - z) ** 2)
for i in range(13):                                # a ragged cluster of burning lumps, each thrown its own way
    a, r = rng.uniform(0, 6.28), rng.uniform(0.02, 0.066) * (i > 0); c = (0.5 + np.cos(a) * r, 0.17 + rng.uniform(-0.05, 0.08), 0.5 + np.sin(a) * r); R = rng.uniform(0.026, 0.053); m = np.clip((R - P(*c)) / (R * 0.35), 0, 1)
    fuel = np.maximum(fuel, m * F(rng.uniform(0.7, 1.15))); T = np.maximum(T, m); s = rng.uniform(0.3, 2.3); u += m * F(np.cos(a) * s); w += m * F(np.sin(a) * s); v += m * F(rng.uniform(0.1, 2.0))
fuel *= np.clip(0.75 + noise(5, 0.45), 0.1, 1.6)
for fr in range(FRAMES):
    for _ in range(SUB):
        burn = np.minimum(fuel, F(DT * 3.1) * (0.25 + T)) * (T > 0.12); fuel -= burn; T += burn * F(2.6); soot += burn * F(1.25)
        src = burn / F(DT) * F(5.0)                # swelling
        T *= np.exp(-F(DT) * (F(0.45) + F(0.95) * np.clip(T, 0, 1.6) ** 2)); late = max(0, fr / FRAMES - 0.4); soot = np.clip(soot * F(np.exp(-DT * (0.12 + 1.6 * late))) - F(DT * 0.35 * late), 0, None)
        v += F(DT) * (T * F(1.5) - soot * F(0.12)); hot = np.clip(T + soot * F(0.5), 0, 1)
        ox, oy, oz = d(w, 1) - d(v, 2), d(u, 2) - d(w, 0), d(v, 0) - d(u, 1); mag = np.sqrt(ox * ox + oy * oy + oz * oz); gx, gy, gz = d(mag, 0), d(mag, 1), d(mag, 2); l = np.sqrt(gx * gx + gy * gy + gz * gz) + F(1e-6); gx /= l; gy /= l; gz /= l; e = F(0.36 * DT / H * 0.55) * hot
        u += e * (gy * oz - gz * oy); v += e * (gz * ox - gx * oz); w += e * (gx * oy - gy * ox)
        if fr < 26: q = hot * F(DT * 34 * (1 - fr / 26)); u += noise(9, 0.3) * q; v += noise(9, 0.3) * q; w += noise(9, 0.3) * q
        u, v, w = project(u, v, w, src); u, v, w, T, fuel, soot = advect((u, v, w, T, fuel, soot), u, v, w, DT); drag = F(np.exp(-DT * 1.1)); u *= drag; v *= drag; w *= drag
    # Picture: straight-on, front to back, with the smoke shaded from the upper left and lit from inside by the fire.
    sig = np.clip(soot - 0.015, 0, None) * F(46 / N * 3.2); fire = np.clip(T - 0.24, 0, None) ** F(2.1) * F(1.5); shade = np.ones_like(sig); sh = np.ones((X, Z), F)
    for j in range(Y - 1, -1, -1): sh = np.roll(np.roll(sh, 1, 0), 1, 1) * F(0.45) + sh * F(0.55); sh = sh * np.exp(-sig[:, j] * F(0.55)); shade[:, j] = sh
    inner = gaussian_filter(fire, N / 22, mode='constant') * F(0.8); tr = np.exp(-np.concatenate([np.zeros((X, Y, 1), F), np.cumsum(sig, 2)[:, :, :-1]], 2)); a = 1 - np.exp(-sig)
    glow = (tr * (fire * F(9.0 / N * 2.6) + a * inner * F(1.6))).sum(2); lit = (tr * a * (0.12 + 0.88 * shade)).sum(2); alpha = 1 - np.exp(-sig.sum(2))
    img = np.stack([np.sqrt(np.clip(glow / 8, 0, 1)), np.clip(lit, 0, 1), alpha], -1)[:, ::-1].transpose(1, 0, 2)   # rows from the top
    top = max(0, img.shape[0] - N); frames.append(img[top:top + N])
    if fr % 8 == 0: print(fr, f'{time.time() - t0:.0f}s glow {glow.max():.2f} alpha {alpha.max():.2f} T {T.max():.2f} speed {np.abs(v).max():.1f}', flush=True)
sheet = np.zeros((8 * PX, 8 * PX, 3))
for i, f in enumerate(frames):
    g = np.stack([np.asarray(Image.fromarray(f[:, :, c].astype(np.float32)).resize((PX, PX), Image.LANCZOS)) for c in range(3)], -1); y, x = np.mgrid[0:PX, 0:PX] / (PX - 1) * 2 - 1; edge = np.clip((1 - np.maximum(abs(x), abs(y))) * 9, 0, 1)[..., None]
    r, c = divmod(i, 8); sheet[r * PX:(r + 1) * PX, c * PX:(c + 1) * PX] = np.clip(g, 0, 1) * edge
Image.fromarray((sheet * 255 + 0.5).astype(np.uint8)).save(OUT); print('done', time.time() - t0)
