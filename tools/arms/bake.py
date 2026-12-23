# Turns the models into what the game loads:  python bake.py <scans> <textures> <out folder> [picture size]
# Writes colour.png, pack.png (bumps in red and green, gloss in blue) and arms.bin; finish.py squeezes the pictures.
import bpy, sys, os, math, json, struct, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, stuff, shapes
from mathutils import Vector
src, stuff.TEX, out = sys.argv[1:4]; SIZE = int(sys.argv[4]) if len(sys.argv) > 4 else 2048; os.makedirs(out, exist_ok=True); T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:6.1f}s', *a, flush=True)
# How much room each gets in the picture for its size: what you hold close to your eyes gets more.
SHARP = dict(pistol=1.45, uzi=1.1, machete=1.35, crowbar=1.15, bat=1.05, katana=1.15, rpg=.72, rocket=.7, shotgun=.92, shotgun_pump=1, smg=1.05, ak47=.95, flamer=.85, axe=.95, hammer=.85, bombs=1.25, mines=.8, frost=1.2, bait=1.1, hook=.95, hook_head=.7, coil=.85, banana=1.15, turret=.55, turret_head=.75, dome=.85, casing=1.2, hull=1)
LITE = .3                                    # a rough copy of each for other players' hands and for holsters far away
bpy.ops.wm.read_factory_settings(use_empty=True); M = {k: v['mat'] for k, v in stuff.make().items()}; objs = {}
for name, f in shapes.ALL.items():
    kit.parts.clear(); f(M, src); objs[name] = kit.finish(name)
say('built', len(objs), 'triangles', sum(len(o.data.polygons) for o in objs.values()))

# ---- one picture for all of them -------------------------------------------------------------
def only(sel):
    bpy.ops.object.select_all(action='DESELECT')
    for o in sel: o.select_set(True)
    bpy.context.view_layer.objects.active = sel[0]
for name, o in objs.items():
    me = o.data; new = me.uv_layers.new(name='atlas'); new.active = True
    if 'scan' in me.uv_layers: me.uv_layers['scan'].active_render = True
    only([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(float(os.environ.get('ANGLE', 75))), island_margin=0, area_weight=.3, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    # Every piece in proportion to its real size.
    uv = np.zeros(len(me.loops) * 2); me.uv_layers['atlas'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); me.calc_loop_triangles(); li = np.array([t.loops for t in me.loop_triangles]); vi = np.array([t.vertices for t in me.loop_triangles]); co = np.array([v.co for v in me.vertices]); A3 = np.linalg.norm(np.cross(co[vi[:, 1]] - co[vi[:, 0]], co[vi[:, 2]] - co[vi[:, 0]]), axis=1).sum() / 2; a, b = uv[li[:, 1]] - uv[li[:, 0]], uv[li[:, 2]] - uv[li[:, 0]]; A2 = abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2; k = math.sqrt(A3 / A2) * SHARP.get(name, 1) * .005; me.uv_layers['atlas'].data.foreach_set('uv', (uv * k).ravel()); o['k'] = k; o['a3'] = A3
only(list(objs.values())); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=float(os.environ.get('MARGIN', 1.6)) / SIZE, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); say('packed')

def mesh_arrays(o):
    me = o.data; me.calc_loop_triangles(); li = np.array([t.loops for t in me.loop_triangles]); vi = np.array([t.vertices for t in me.loop_triangles]); mi = np.array([t.material_index for t in me.loop_triangles]); uv = np.zeros(len(me.loops) * 2); me.uv_layers['atlas'].data.foreach_get('uv', uv); co = np.array([v.co for v in me.vertices]); no = np.array([c.vector for c in me.corner_normals]); return co, no, uv.reshape(-1, 2), li, vi, mi
used = 0
for name, o in objs.items():
    co, no, uv, li, vi, mi = mesh_arrays(o); a, b = uv[li[:, 1]] - uv[li[:, 0]], uv[li[:, 2]] - uv[li[:, 0]]; A = abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2; used += A; o['px'] = math.sqrt(A * SIZE * SIZE / o['a3'])
say(f'{used * 100:.0f}% of the picture used; dots per centimetre:', ' '.join(f"{n} {o['px']:.1f}" for n, o in objs.items()))
if os.environ.get('JUST_PACK'): sys.exit()

# ---- painting it -----------------------------------------------------------------------------
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 5
for i, o in enumerate(objs.values()): o.location = (i * 400, 0, 0)            # far apart, so that none throws shade on another
mats = {m for o in objs.values() for m in o.data.materials}; target = {}
def sockets(m):
    """What a material is made of: ours are listed in stuff.STUFF, a scan's are read off its shader."""
    for s in stuff.STUFF.values():
        if s['mat'] == m: return dict(color=s['color'], rough=s['rough'], metal=float(s['metal']), normal=s['normal'], glow=float(s['glow']))
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); pick = lambda n: b.inputs[n].links[0].from_socket if b.inputs[n].links else (tuple(b.inputs[n].default_value) if n == 'Base Color' else b.inputs[n].default_value); return dict(color=pick('Base Color'), rough=pick('Roughness'), metal=pick('Metallic'), normal=b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].links else None, glow=0.)
for m in mats:
    t = m.node_tree; s = sockets(m); im = t.nodes.new('ShaderNodeTexImage'); t.nodes.active = im; o_ = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); target[m] = dict(s=s, img=im, out=o_, em=t.nodes.new('ShaderNodeEmission'), bs=t.nodes.new('ShaderNodeBsdfDiffuse'), rgb=t.nodes.new('ShaderNodeCombineColor'))
    if s['normal']: t.links.new(s['normal'], target[m]['bs'].inputs['Normal'])
def paint(name, kind, samples, value=None, srgb=False):
    img = bpy.data.images.new(name, SIZE, SIZE, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; img.generated_color = (0, 0, 0, 0); sc.cycles.samples = samples
    for m, q in target.items():
        t = m.node_tree; q['img'].image = img; v = q['s'].get(value) if value else None
        if kind == 'EMIT':
            if hasattr(v, 'is_output'): t.links.new(v, q['em'].inputs[0])
            else:
                for l in list(q['em'].inputs[0].links): t.links.remove(l)
                q['em'].inputs[0].default_value = tuple(v)[:3] + (1,) if hasattr(v, '__len__') else (v, v, v, 1)
            t.links.new(q['em'].outputs[0], q['out'].inputs[0])
        else: t.links.new(q['bs'].outputs[0], q['out'].inputs[0])
    only(list(objs.values())); k = dict(type=kind, margin=0, use_clear=True)
    if kind == 'NORMAL': k['normal_space'] = 'TANGENT'
    bpy.ops.object.bake(**k); p = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(p); say('painted', name); return p.reshape(SIZE, SIZE, 4)
color, rough, metal, normal, ao = paint('color', 'EMIT', 24, 'color'), paint('rough', 'EMIT', 24, 'rough'), paint('metal', 'EMIT', 1, 'metal'), paint('normal', 'NORMAL', 24), paint('ao', 'AO', 96)
cover = ao[..., 3] > .5; say(f'covered {cover.mean() * 100:.0f}%')
def spread(a, n=7):                          # carries the colours a little way past their edges, so none of the empty picture shows
    a = a.copy(); have = cover.copy()
    for _ in range(n):
        s = np.zeros_like(a); c = np.zeros(have.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)): h = np.roll(have, (dy, dx), (0, 1)); s += np.roll(a, (dy, dx), (0, 1)) * h[..., None]; c += h
        new = ~have & (c > 0); a[new] = s[new] / c[new][:, None]; have |= new
    a[~have] = a[cover].mean(0); return a
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 1e-9, None) ** (1 / 2.4) - .055)
shade = np.clip(ao[..., :1], 0, 1); C = srgb(np.clip(spread(color[..., :3] * (1 - .8 * (1 - shade))), 0, 1)); N = spread(normal[..., :3]); G = spread(1 - np.clip(rough[..., :1], 0, 1)); P = np.concatenate([N[..., :2], G], -1)
for name, a in (('colour', C), ('pack', P)): np.save(os.path.join(out, name + '.npy'), (np.clip(a[::-1], 0, 1) * 255 + .5).astype(np.uint8))

# ---- the shapes ------------------------------------------------------------------------------
def pack(o):
    """Points shared by neighbouring triangles are stored once: place, direction, spot in the picture, metal and glow."""
    co, no, uv, li, vi, mi = mesh_arrays(o); mid = uv[li].mean(1, keepdims=True); at = uv[li] * .7 + mid * .3; px = np.clip((at * SIZE).astype(int), 0, SIZE - 1); met = np.empty(li.shape); glow = np.empty(li.shape)
    for i, m in enumerate(o.data.materials): s = target[m]['s']; k = mi == i; met[k] = metal[px[k][..., 1], px[k][..., 0], 0] if m.get('scan') else s['metal']; glow[k] = s['glow']
    p = co[vi].reshape(-1, 3) * .01; n = no[li].reshape(-1, 3); t = uv[li].reshape(-1, 2); p, n = p[:, [0, 2, 1]] * (1, 1, -1), n[:, [0, 2, 1]] * (1, 1, -1); big = float(abs(p).max())        # Blender's up is z, the game's is y
    rows = np.concatenate([np.round(p / big * 32767), np.round(np.clip(n, -1, 1) * 127), np.round(np.clip(t, 0, 1) * 65535), np.round(met.reshape(-1, 1) * 255), np.round(np.clip(glow.reshape(-1, 1) / 3, 0, 1) * 255)], 1).astype(np.int64); u, inv = np.unique(rows, axis=0, return_inverse=True); inv = inv.ravel()
    order = np.full(len(u), -1); idx = np.empty(len(inv), np.int64); nxt = 0       # in the order they are used, which the graphics chip likes
    for i, q in enumerate(inv):
        if order[q] < 0: order[q] = nxt; nxt += 1
        idx[i] = order[q]
    r = np.empty_like(u); r[order] = u; return big, r, idx
blob = bytearray(); index = {}
def put(name, o):
    big, r, idx = pack(o); assert len(r) < 65536; at = len(blob); n = len(r); blob.extend(r[:, :3].astype('<i2').tobytes()); blob.extend(r[:, 6:8].astype('<u2').tobytes()) ; blob.extend(np.concatenate([r[:, 3:6].astype(np.int8).view(np.uint8), r[:, 8:9].astype(np.uint8)], 1).tobytes()); blob.extend(r[:, 9:10].astype(np.uint8).tobytes())
    while len(blob) % 2: blob.append(0)
    ia = len(blob); blob.extend(idx.astype('<u2').tobytes()); index[name] = dict(at=at, points=n, index=ia, count=len(idx), size=round(big, 6)); return n, len(idx) // 3
for name, o in objs.items():
    a = put(name, o)
    if name not in ('casing', 'hull', 'hook_head', 'turret', 'turret_head'):
        q = o.copy(); q.data = o.data.copy(); sc.collection.objects.link(q); kit._apply(q, 'DECIMATE', ratio=LITE, use_collapse_triangulate=True); b = put(name + '_far', q)
    else: b = ''
    say(name, 'points and triangles', a, b)
head = json.dumps(index, separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 4) % 4); open(os.path.join(out, 'arms.bin'), 'wb').write(struct.pack('<I', len(head)) + head + blob); say('arms.bin', len(head) + 4 + len(blob), 'bytes')
