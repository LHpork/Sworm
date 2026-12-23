"""Models blood bursting from a wound and writes a flipbook. It leaves as a torn film and threads; the threads
stretch, thin out, neck into beads and snap, which is what real blood does in the air.

    python blood.py <seed> <pixels per frame> <output.png>

8 x 8 frames: the first 32 burst every way, the last 32 are a spray thrown upwards.
Red, green: which way the surface faces. Blue: how thick the blood is (0 is empty).
"""
import sys
import numpy as np, numba as nb
from PIL import Image
SEED, PX, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; F, Q = 32, PX * 4; rng = np.random.default_rng(SEED)

@nb.njit(fastmath=True)
def balls(x, y, z, r, top, thick, Q):
    for i in range(len(x)):
        R = r[i]
        if R < .3: continue
        for a in range(max(0, int(y[i] - R)), min(Q, int(y[i] + R) + 2)):
            for b in range(max(0, int(x[i] - R)), min(Q, int(x[i] + R) + 2)):
                d = R * R - (a - y[i]) ** 2 - (b - x[i]) ** 2
                if d > 0:
                    h = np.sqrt(d); thick[a, b] = max(thick[a, b], h); top[a, b] = max(top[a, b], z[i] * .25 + h)

def smooth(n, m, k): a = rng.normal(size=(n, m + 2 * k)); w = np.hanning(k); return np.stack([np.convolve(r, w / np.sqrt((w ** 2).sum()), 'same')[k:-k] for r in a])
def movie(spray):
    N, M = (150, 220) if spray else (230, 170); s = np.linspace(0, 1, M)[None]
    if spray: a, w = rng.uniform(0, 6.28, N), np.abs(rng.normal(0, .36, N)); d = np.stack([np.cos(a) * np.sin(w), np.cos(w), np.sin(a) * np.sin(w)], 1); fast = rng.gamma(3, .42, N) * np.exp(-w * .9) * 1.3 + .5
    else: d = rng.normal(size=(N, 3)) + [0, .25, 0]; d /= np.linalg.norm(d, axis=1, keepdims=True); fast = rng.gamma(2.2, .42, N) + .35
    side = rng.normal(size=(N, 3)); side -= (side * d).sum(1, keepdims=True) * d; bend = smooth(N, M, 81)[..., None] * .07 + smooth(N, M, 25)[..., None] * .02; slow = np.clip(rng.uniform(.05, .6, N), 0, 1)
    v = d[:, None] * (fast[:, None] * (slow[:, None] + (1 - slow[:, None]) * s))[..., None] + side[:, None] * bend * fast[:, None, None]; fat = np.minimum(rng.gamma(1.7, .0042, N), .019)[:, None] * (.42 + .75 * s ** 2.5); neck = smooth(N, M, 15); neck2 = smooth(N, M, 7); out = []
    mist = rng.normal(size=(900, 3)) * [1, 1, 1] if not spray else np.stack([rng.normal(0, .42, 900), np.abs(rng.normal(.9, .5, 900)), rng.normal(0, .42, 900)], 1); mist *= rng.gamma(2, .34, 900)[:, None]; mr = rng.gamma(1.6, .0021, 900)
    for f in range(F):
        t = (f + .6) / 30; k = .62; reach = (1 - np.exp(-t / k)) * k; p = v * reach; p[..., 1] -= .5 * 1.1 * t * t; p = p + d[:, None] * .018
        long = np.linalg.norm(np.diff(p, axis=1), axis=2).sum(1)[:, None]; snap = np.clip(t * 3.4, 0, 1); r = fat * np.clip(.16 / (long + .11), .2, 1.5) ** .45; r = r * np.clip(1 + snap * (neck * .8 + neck2 * .35) - snap * .5, 0, 2.2) * np.clip(1.25 - t * .52, .3, 1); r[r < .0012] = 0
        if f < 15: film = np.clip(1 - f / 15, 0, 1); n = int(5200 * film) + 1; i, j, m, q = rng.integers(0, N, n), rng.integers(0, N, n), rng.integers(0, int(M * .55), n), rng.random((n, 1)); near = (d[i] * d[j]).sum(1) > .75; w = p[i, m] * q + p[j, m] * (1 - q); fp, fr = w[near], np.full(near.sum(), .0075 * film ** .6)
        else: fp, fr = np.zeros((0, 3)), np.zeros(0)
        mp = mist * (1 - np.exp(-t / .3)) * .55; mp[:, 1] -= .5 * t * t; P = np.concatenate([p.reshape(-1, 3), fp, mp]); R = np.concatenate([r.ravel(), fr, mr * np.clip(1.3 - t * 1.05, 0, 1)])
        z = Q / 1.7; x, y = P[:, 0] * z + Q / 2, (Q * .5 if not spray else Q * .93) - P[:, 1] * z; top, thick = np.full((Q, Q), -1e9), np.zeros((Q, Q)); balls(x, y, P[:, 2] * z, R * z, top, thick, Q)
        from scipy.ndimage import gaussian_filter; hit = thick > 0; m = gaussian_filter(hit.astype(float), 1.3); h = gaussian_filter(np.where(hit, thick, 0), 1.6); gy, gx = np.gradient(h); n = np.stack([-gx, gy, np.full_like(gx, .55)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); a = m[..., None]
        box = lambda q: q.reshape(PX, 4, PX, 4, -1).mean((1, 3)); A = box(a); nn = box(n[..., :2] * a) / np.maximum(A, 1e-3); T = box((np.clip(thick / z / .03, 0, 1) * .8 + .2)[..., None] * a); e = np.ones((PX, PX, 1)); e[:2] = e[-2:] = e[:, :2] = e[:, -2:] = 0; out.append(np.concatenate([nn * .5 + .5, T * e], -1))
    return out
sheet = np.dstack([np.full((8 * PX, 8 * PX, 2), .5), np.zeros((8 * PX, 8 * PX))])
for i, f in enumerate(movie(False) + movie(True)): r, c = divmod(i, 8); sheet[r * PX:(r + 1) * PX, c * PX:(c + 1) * PX] = f
Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT, optimize=True)
