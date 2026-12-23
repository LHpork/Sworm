"""Packs scans of bark, forest floor, rock and boards from Poly Haven (CC0) for the forest. Each becomes two pictures in assets/:

    <name>.webp    its colour, with the gloom in the cracks painted in
    <name>_n.webp  red and green: which way the surface leans. Blue: how high it stands, for blending and for wet shine

    python surfaces.py <folder with <id>_Diffuse.jpg, _nor_gl, _arm, _Displacement> <output folder>
"""
import sys, os
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
SRC, OUT = sys.argv[1:3]
#        name      scan                   size  tone  saturation  mean brightness to aim for
LIST = [('oak',    'bark_brown_02',       1024, .80, .150), ('pine', 'pine_bark', 1024, .70, .110), ('pale', 'japanese_sycamore', 1024, .75, .270), ('moss', 'forest_leaves_02', 1024, .82, .150), ('litter', 'forest_leaves_04', 1024, .62, .120),
        ('mud',    'mud_forest',          1024, .85, .060), ('rock', 'rock_boulder_dry', 1024, .55, .150), ('cliff', 'aerial_rocks_02', 1024, .60, .105), ('boards', 'wooden_rough_planks', 512, .55, .130)]
def pic(i, m, s): return np.asarray(Image.open(os.path.join(SRC, f'{i}_{m}.jpg')).convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32) / 255
def pack(job):
    name, i, s, sat, mean = job; c = pic(i, 'Diffuse', s) ** 2.2; ao = pic(i, 'arm', s)[..., :1]; l = c.mean(-1, keepdims=True); c = (l + (c - l) * sat) * (.35 + .65 * ao); c = np.clip(c * mean / c.mean(), 0, 1) ** (1 / 2.2)
    n = pic(i, 'nor_gl', s); h = pic(i, 'Displacement', s)[..., 0]; lo, hi = np.percentile(h, (1, 99)); n[..., 2] = np.clip((h - lo) / (hi - lo), 0, 1); out = []
    for suffix, a, q in (('', c, 78), ('_n', n, 84)): p = os.path.join(OUT, name + suffix + '.webp'); Image.fromarray((a * 255 + .5).astype(np.uint8)).save(p, quality=q, method=6); out.append(os.path.getsize(p) // 1024)
    return name, out
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex: done = list(ex.map(pack, LIST)); print(done, sum(sum(o) for _, o in done), 'KB')
