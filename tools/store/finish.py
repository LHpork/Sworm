"""Gets the pictures for the store ready: no see-through layer except in the logo, and the icon in the sizes the website and the app need.
python finish.py <folder with the pictures> [assets folder of the game]"""
import os, sys
from PIL import Image

folder, assets = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None
for name in sorted(os.listdir(folder)):
    if not name.endswith('.png'):
        continue
    path = os.path.join(folder, name); picture = Image.open(path)
    if name == 'logo.png':
        picture = picture.convert('RGBA'); picture = picture.crop(picture.getbbox())
    else:
        picture = picture.convert('RGB')
    picture.save(path, optimize=True); print(name, picture.size, os.path.getsize(path) // 1024, 'KB')
icon = Image.open(os.path.join(folder, 'icon.png')).convert('RGB'); icon.resize((512, 512), Image.LANCZOS).save(os.path.join(folder, 'icon-512.png'), optimize=True)      # the size the store asks for
if assets:
    for size in (512, 192):
        icon.resize((size, size), Image.LANCZOS).quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(assets, f'icon-{size}.png'), optimize=True)
    Image.open(os.path.join(folder, 'icon-maskable.png')).convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(assets, 'icon-maskable.png'), optimize=True)
