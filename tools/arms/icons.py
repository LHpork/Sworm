# The little pictures on the shop's buttons:  python icons.py <scans> <textures> <out folder> [name ...]
# One see-through PNG for each thing you can buy; finish.py puts them together.
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, stuff, shapes
from mathutils import Vector, Matrix
src, stuff.TEX, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
GUNS, MELEES, GADGETS = 'pistol uzi shotgun smg flamer ak47 rpg'.split(), 'machete crowbar bat katana axe hammer'.split(), 'bombs mines frost bait hook coil banana turret dome'.split()
WITH = dict(shotgun=[('shotgun_pump', 0)], rpg=[('rocket', 0)], hook=[('hook_head', 0)], turret=[('turret_head', 34)])          # what belongs on top of it, and how many centimetres higher
VIEW = dict(mines=(1, .5, .95), dome=(1, .4, .8), bait=(1, .3, .25), turret=(1, .62, .3), coil=(1, .3, .25), banana=(.25, 1, .15), frost=(1, .3, .2), bombs=(1, .3, .2))
for name in sys.argv[4:] or GUNS + MELEES + GADGETS:
    bpy.ops.wm.read_factory_settings(use_empty=True); M = {k: v['mat'] for k, v in stuff.make().items()}
    for s in stuff.STUFF.values():
        g = s['g']; b = g.node('BsdfPrincipled', None, Base_Color=s['color'], Metallic=float(s['metal']), Normal=s['normal']); g.put(b.inputs['Roughness'], s['rough'])
        if s['glow']: g.put(b.inputs['Emission Color'], s['color']); b.inputs['Emission Strength'].default_value = s['glow'] * 1.4
        g.put(g.out.inputs[0], b.outputs[0])
    sc = bpy.context.scene; objs = []; lie = Matrix.Rotation(math.radians(-50), 4, 'X') if name in MELEES else Matrix.Identity(4)
    for n, up in [(name, 0)] + WITH.get(name, []):
        kit.parts.clear(); shapes.ALL[n](M, src); o = kit.finish(n); o.data.transform(Matrix.Translation((0, 0, up))); o.data.transform(lie); objs.append(o)
    pts = [v.co.copy() for o in objs for v in o.data.vertices]; d = Vector(VIEW.get(name, (1, .22, .16))).normalized(); q = d.to_track_quat('Z', 'Y'); R = q.to_matrix(); right, up = R.col[0], R.col[1]
    xs, ys = [p.dot(right) for p in pts], [p.dot(up) for p in pts]; w, h = max(xs) - min(xs), max(ys) - min(ys); mid = right * (max(xs) + min(xs)) / 2 + up * (max(ys) + min(ys)) / 2; size = max(w, h * 2)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = 512, 256; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = dict(dome=-1.15, banana=-.6, mines=-.4, bombs=-.1, frost=-.45).get(name, -.2)
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.42, .45, .52, 1)
    for loc, e in ((d * .8 + up * 1.1 + right * .5, 13), (d * .4 - right * 1.2 + up * .2, 6), (-d * .7 + up * .9, 9)):
        L = bpy.data.lights.new('l', 'AREA'); L.energy = e * 16 * size * size; L.size = size * .8; a = bpy.data.objects.new('l', L); sc.collection.objects.link(a); a.location = mid + loc * size; a.rotation_euler = (mid - a.location).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = size * 1.07; cam.clip_end = 5000; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = q.to_euler(); co.location = mid + d * 600
    sc.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True); print('ICON', name, flush=True)
