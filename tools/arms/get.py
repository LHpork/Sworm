"""Fetches the free (CC0) scans the weapons are made from off Poly Haven.

    python get.py <folder>        about 60 MB: <folder>/models and <folder>/textures, for look.py, bake.py and icons.py

To rebuild everything the game loads, with Python 3.11 and bpy 4.5, shapely, numpy and Pillow:

    python get.py scans; python bake.py scans/models scans/textures out/bake; python icons.py scans/models scans/textures out/icons; python finish.py out/bake out/icons ../../assets
"""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
OUT = sys.argv[1]
MODELS = 'service_pistol propane_torch_02 machete crowbar_01 baseball_bat antique_katana_01 bananas'.split()
STUFFS = 'lacquered_cherry_wood brown_leather rust_coarse_01 green_metal_rust'.split()
def read(url): return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=170).read()
def save(path, url):
    if not os.path.exists(path): os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(read(url))
def stuff(i): q = json.loads(read('https://api.polyhaven.com/files/' + i))['Diffuse']['1k']; save(os.path.join(OUT, 'textures', i + '_Diffuse.jpg'), (q.get('jpg') or q['png'])['url'])
def model(i, res='1k'):
    g = json.loads(read('https://api.polyhaven.com/files/' + i))['gltf'][res]['gltf']; here = os.path.join(OUT, 'models', i); save(os.path.join(here, i + '.gltf'), g['url'])
    for k, q in g['include'].items(): assert '..' not in k; save(os.path.join(here, k), q['url'])
with ThreadPoolExecutor(5) as ex: list(ex.map(stuff, STUFFS)); list(ex.map(model, MODELS))
