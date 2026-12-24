# Puts the pictures of the packs together:  python finish.py <pictures of coins and hearts> <pictures of outfits> <packs.webp>
# Three beside each other, in the order of src/packs.js.
import sys, os; import numpy as np; from PIL import Image
coins, outfits, to = sys.argv[1:4]; W, H = 448, 336; names = 'coins_small coins_medium coins_large coins_huge hearts_small hearts_large outfit_wormking outfit_nighthunter outfit_gravemonkey'.split(); sheet = Image.new('RGBA', (W * 3, H * 3))
def clear(name):      # what looks the same on black and on white is solid; the rest lets the background through
    b, w = [np.asarray(Image.open(os.path.join(outfits, f'{name}.{k}.png')).convert('RGB'), float) for k in ('black', 'white')]; a = np.clip(1 - (w - b).mean(2) / 255, 0, 1); c = np.where(a[..., None] > .004, b / np.maximum(a, .004)[..., None], 0); return Image.fromarray(np.dstack([np.clip(c, 0, 255), a * 255]).round().astype('uint8'), 'RGBA')
def small(p):      # made smaller with the colours weighed by how solid they are, or the edges go dark. Shadows fade away before the border
    a = np.asarray(p.convert('RGBA'), float) / 255; h, w = a.shape[:2]; y, x = np.mgrid[:h, :w]; edge = np.minimum(np.minimum(x, w - 1 - x) / w, np.minimum(y, h - 1 - y) / h); a[..., 3] *= np.where(a[..., 3] > .97, 1, np.clip(edge * 11, 0, 1)); a[..., :3] *= a[..., 3:]; k = [np.asarray(Image.fromarray(a[..., i].astype('float32')).resize((W, H), Image.LANCZOS)) for i in range(4)]; al = np.clip(k[3], 0, 1); return Image.fromarray((np.dstack([np.clip(np.where(al > .002, c / np.maximum(al, .002), 0), 0, 1) for c in k[:3]] + [al]) * 255).round().astype('uint8'), 'RGBA')
for i, n in enumerate(names): sheet.paste(small(clear(n) if n.startswith('outfit') else Image.open(os.path.join(coins, n + '.png'))), (i % 3 * W, i // 3 * H))
sheet.save(to, quality=86, alpha_quality=90, method=6); print(to, sheet.size, os.path.getsize(to) // 1024, 'KB')
