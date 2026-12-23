# A quick look at the models:  python look.py <scans> <textures> <out folder> [name ...]
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, stuff, shapes
from mathutils import Vector
src, stuff.TEX, out = sys.argv[1:4]; names = sys.argv[4:] or list(shapes.ALL); os.makedirs(out, exist_ok=True)

def setup(world=(.28, .32, .4)):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 28; sc.cycles.use_denoising = True; sc.render.resolution_x = 520; sc.render.resolution_y = 300; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*world, 1); return sc
def show(s):                                 # joins a material's pictures into something that can be rendered
    if s.get('shown'): return
    s['shown'] = 1; g = s['g']; b = g.node('BsdfPrincipled', None, Base_Color=s['color'], Metallic=float(s['metal']), Normal=s['normal']); g.put(b.inputs['Roughness'], s['rough'])
    if s['glow']: g.put(b.inputs['Emission Color'], s['color']); b.inputs['Emission Strength'].default_value = s['glow']
    g.put(g.out.inputs[0], b.outputs[0])

for name in names:
    bpy.ops.wm.read_factory_settings(use_empty=True); M = {k: v['mat'] for k, v in stuff.make().items()}
    for s in stuff.STUFF.values(): show(s)
    kit.parts.clear(); shapes.ALL[name](M, src); o = kit.finish(name); o.data.calc_loop_triangles(); pts = [Vector(c) for c in o.bound_box]; lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)]); print('MODEL', name, 'tris', len(o.data.loop_triangles), 'points', len(o.data.vertices), 'lo', [round(x, 1) for x in lo], 'hi', [round(x, 1) for x in hi], flush=True)
    sc = setup(); c = (lo + hi) / 2; size = (hi - lo).length; tall = (hi - lo).z > (hi - lo).y * 1.2
    for loc, e, k in (((1.3, .7, 1.2), 9, .7), ((-1.4, .3, .9), 5, .7), ((.2, -1, .4), 2.5, 1)):
        L = bpy.data.lights.new('l', 'AREA'); L.energy = e * 16 * size * size; L.size = size * k; lo_ = bpy.data.objects.new('l', L); sc.collection.objects.link(lo_); lo_.location = c + Vector(loc) * size; lo_.rotation_euler = (c - lo_.location).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 85; cam.clip_end = 5000
    for k, dv in enumerate([Vector((1, 0, .05)), Vector((1, .75, .45)), Vector((-1, -.6, .4))]):
        far = size * (2.55 if not tall else 4.2) * (1 if k else 1); co.location = c + dv.normalized() * far; co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = os.path.join(out, f'{name}_{k}.png'); bpy.ops.render.render(write_still=True)
