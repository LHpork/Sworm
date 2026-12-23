"""Fetches the free (CC0) scans and plants the forest is made from off Poly Haven.

    python get.py <folder>        about 200 MB: <folder>/tex for surfaces.py, <folder>/models for cells.mjs and leaves.py
"""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
OUT = sys.argv[1]
SCANS = 'bark_brown_02 pine_bark japanese_sycamore forest_leaves_02 forest_leaves_04 mud_forest rock_boulder_dry aerial_rocks_02 wooden_rough_planks'.split()
PLANTS = 'tree_small_02 island_tree_02 fir_sapling_medium grass_medium_01 grass_medium_02 nettle_plant shrub_sorrel_01 fern_02'.split()
def read(url): return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=170).read()
def save(path, url):
    if not os.path.exists(path): os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(read(url))
def scan(i):
    f = json.loads(read('https://api.polyhaven.com/files/' + i))
    for m in ('Diffuse', 'nor_gl', 'arm', 'Displacement'): q = f[m]['1k']; save(os.path.join(OUT, 'tex', f'{i}_{m}.jpg'), (q.get('jpg') or q['png'])['url'])
def plant(i, res='2k'):
    f = json.loads(read('https://api.polyhaven.com/files/' + i)); g = f['gltf'][res]['gltf']; here = os.path.join(OUT, 'models', i); save(os.path.join(here, i + '.gltf'), g['url'])
    for k, q in g['include'].items(): assert '..' not in k; save(os.path.join(here, k), q['url'])
    for m in f:                                    # the cut-out shapes of the leaves come separately
        if 'alpha' in m.lower() and f[m].get(res): q = f[m][res]; url = (q.get('png') or q['jpg'])['url']; save(os.path.join(here, m + '.' + url.split('.')[-1]), url)
with ThreadPoolExecutor(5) as ex: list(ex.map(scan, SCANS)); list(ex.map(plant, PLANTS))
