# Squeezes what bake.py and icons.py painted:  python finish.py <bake folder> <icon folder> <assets folder>
import sys, os, shutil
import numpy as np
from PIL import Image
d, icons, out = sys.argv[1:4]
for name, file, q in (('colour', 'arms.webp', 86), ('pack', 'arms_n.webp', 88)):
    a = np.load(os.path.join(d, name + '.npy')); im = Image.fromarray(a, 'RGB'); im.save(os.path.join(d, name + '.png')); im.save(os.path.join(out, file), quality=q, method=6); print(file, os.path.getsize(os.path.join(out, file)))
shutil.copy(os.path.join(d, 'arms.bin'), os.path.join(out, 'arms.bin')); print('arms.bin', os.path.getsize(os.path.join(out, 'arms.bin')))
# Six across, in the order the shop lists them (arsenal.js).
LIST = 'pistol uzi shotgun smg flamer ak47 rpg machete crowbar bat katana axe hammer bombs mines frost bait hook coil banana turret dome'.split(); W, H = 320, 160; sheet = Image.new('RGBA', (W * 6, H * 4))
for i, n in enumerate(LIST): sheet.paste(Image.open(os.path.join(icons, n + '.png')).convert('RGBA').resize((W, H), Image.LANCZOS), (i % 6 * W, i // 6 * H))
sheet.save(os.path.join(out, 'icons.webp'), quality=88, method=6); print('icons.webp', os.path.getsize(os.path.join(out, 'icons.webp')))
