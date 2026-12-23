"""Packs the leaves, boughs, ferns and grass the forest is grown from into one sheet, assets/leaves.webp (2048 x 4096).

    python leaves.py <folder of cell pictures> <fern_02 colour.jpg> <fern_02 Alpha.png> <output.webp>

The cells are pictures of 3D plants from Poly Haven (CC0), each taken three times by cells.mjs: colour, normal and depth.
The light that falls on leaves from above and the gloom between them are painted in here, so that the headset does not have to work them out.
"""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, label
CELLS, FERN, FERN_A, OUT = sys.argv[1:5]; W, H = 2048, 4096; sheet = np.zeros((H, W, 4), np.float32)
def pic(name): return np.asarray(Image.open(os.path.join(CELLS, name + '.png')).convert('RGBA')).astype(np.float32) / 255
def small(rgb, a, w, h):                           # shrinks colour and cover together, so that edges do not turn dark
    k = (rgb.shape[0] // h, rgb.shape[1] // w); m = lambda x: x[:h * k[0], :w * k[1]].reshape(h, k[0], w, k[1], -1).mean((1, 3)); A = m(a[..., None]); return m(rgb * a[..., None]) / np.maximum(A, 1e-4), A[..., 0]
def put(x, y, rgb, a, tone=.12, sat=1.0):             # tone: how bright the plant is on average
    h, w = a.shape; lin = rgb ** 2.2; rgb = np.clip(lin * tone / lin[a > .5].mean(), 0, 1) ** (1 / 2.2); a = a.copy(); g = 6; a[:g] = a[-g:] = 0; a[:, :g] = a[:, -g:] = 0; d, i = distance_transform_edt(a < .35, return_indices=True); rgb = rgb[i[0], i[1]]; l = rgb.mean(-1, keepdims=True); rgb = l + (rgb - l) * sat; sheet[y:y + h, x:x + w] = np.dstack([rgb, a])
def cell(name, x, y, w, h, light=(.2, .8, .55), deep=.55, foot=False, **kw):
    c, n, z = pic(name + '_albedo'), pic(name + '_normal'), pic(name + '_depth'); a = c[..., 3]; lin = c[..., :3] ** 2.2; n = n[..., :3] * 2 - 1; L = np.array(light) / np.linalg.norm(light); lit = np.clip((n * L).sum(-1), 0, 1)
    d = z[..., 0]; near = -gaussian_filter(np.where(a > .5, 1 - d, 0), 22) / np.maximum(gaussian_filter((a > .5).astype(np.float32), 22), .02) + 1; span = np.percentile(d[a > .5], 95) - np.percentile(d[a > .5], 5) + 1e-4; ao = np.clip(1 - deep * np.clip((d - near) / span * 1.6 + .15, 0, 1), .25, 1)
    lin = lin * ((.5 + .72 * lit) * ao)[..., None]; rgb, A = small(lin, a, w, h)
    if foot: rgb = rgb * np.clip(.45 + 1.1 * (1 - np.arange(h) / h), 0, 1)[:, None, None]
    put(x, y, np.clip(rgb, 0, 1) ** (1 / 2.2), A, **kw)
for i, (n, kw) in enumerate([('crownA', dict(sat=.55, tone=.13)), ('crownB', dict(sat=.55, tone=.13)), ('oakA', dict(sat=.62, tone=.12)), ('oakB', dict(sat=.62, tone=.12))]): cell(n, i % 2 * 1024, i // 2 * 1024, 1024, 1024, **kw)
for i in range(4): cell(f'bough{i + 1}', i * 512, 2048, 512, 1024, light=(.1, .2, 1), deep=.65, sat=.7, tone=.1)
for i, n in enumerate(['firA', 'firB', 'firC', 'tree']): cell(n, i * 256, 3072, 256, 512, sat=.6, tone=.08)
cell('grass1', 0, 3584, 512, 512, light=(.1, 1, .5), foot=True, sat=.7, tone=.16); cell('grass2', 512, 3584, 512, 512, light=(.1, 1, .5), foot=True, sat=.5, tone=.14)
cell('nettle', 1792, 3072, 256, 512, light=(.1, 1, .5), sat=.6); cell('sorrel', 1792, 3584, 256, 256, light=(.1, 1, .5), tone=.16); cell('grass3', 1792, 3840, 256, 256, light=(.1, 1, .5))
c = np.asarray(Image.open(FERN).convert('RGB')).astype(np.float32) / 255; fa = np.asarray(Image.open(FERN_A).convert('L')).astype(np.float32) / 255; k = 2048 / 326
for i, (x0, y0, x1, y1) in enumerate([(24, 32, 82, 314), (98, 4, 152, 254), (228, 32, 276, 292)]):
    s = np.s_[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)]; a = fa[s]; l, _ = label(a > .4); big = l == np.argmax(np.bincount(l.ravel())[1:]) + 1; a = a * distance_transform_edt(~big).__lt__(2.5); ys, xs = np.where(a > .4); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; q = c[s][ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    m = Image.fromarray((np.dstack([np.where((a > .4)[..., None], q, q[a > .4].mean(0)), a]) * 255).astype(np.uint8)); m = np.asarray(m.resize((244, 1008), Image.LANCZOS)).astype(np.float32) / 255; b = np.zeros((1024, 256, 4), np.float32); b[8:1016, 6:250] = m; put(1024 + i * 256, 3072, b[..., :3], b[..., 3], sat=.55, tone=.125)
Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT, quality=82, method=6, exact=True, alpha_quality=90); print(os.path.getsize(OUT) // 1024, 'KB')
