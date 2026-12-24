# The pictures of coins and hearts on the shop's PACKS page:  python pictures.py <boards.png> <out folder> [name ...]
# With QUICK=1 in front they come out small and grainy, to try things. Everything is modelled here; the coins really fall into their bag, bucket and chest. finish.py puts the pictures together.
import bpy, sys, os, math, random
from mathutils import Vector, Matrix, Euler, noise
boards, out = sys.argv[1:3]; QUICK = 'QUICK' in os.environ; os.makedirs(out, exist_ok=True); TAU = math.tau
def srgb(h, a=1): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (a,)
def mat(name, colour, rough=.5, metal=0, bump=0, scale=8, spots=None, sub=0, coat=0, picture=None, glass=0, wear=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; L = t.links.new; b.inputs['Base Color'].default_value = srgb(colour); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Transmission Weight'].default_value = glass
    if sub: b.inputs['Subsurface Weight'].default_value = sub; b.inputs['Subsurface Radius'].default_value = (.35, .06, .04); b.inputs['Subsurface Scale'].default_value = .5
    co = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8; L(co.outputs['Object'], n.inputs['Vector']); last = None
    if picture: p = N('ShaderNodeTexImage'); p.image = bpy.data.images.load(picture, check_existing=True); p.projection = 'BOX'; p.projection_blend = .2; s = N('ShaderNodeMapping'); s.inputs['Scale'].default_value = (.32, .32, .32); L(co.outputs['Object'], s.inputs['Vector']); L(s.outputs[0], p.inputs['Vector']); k = N('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; k.inputs[0].default_value = 1; L(p.outputs[0], k.inputs[6]); k.inputs[7].default_value = srgb(colour); L(k.outputs[2], b.inputs['Base Color']); last = p.outputs[0]
    if spots: r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .38; r.color_ramp.elements[1].position = .68; r.color_ramp.elements[0].color = srgb(colour); r.color_ramp.elements[1].color = srgb(spots); L(n.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color'])
    if wear: g = N('ShaderNodeNewGeometry'); r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .44; r.color_ramp.elements[1].position = .56; r.color_ramp.elements[0].color = srgb(wear); r.color_ramp.elements[1].color = srgb(colour); L(g.outputs['Pointiness'], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color'])
    if bump: u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = min(1, bump); u.inputs['Distance'].default_value = .03; L(last or n.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal'])
    return m
def mesh(name, V, F, m, smooth=True): me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.materials.append(m); [setattr(p, 'use_smooth', smooth) for p in me.polygons]; me.update(); return me
def put(me, at=(0, 0, 0), turn=(0, 0, 0), size=1): o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); o.location = at; o.rotation_euler = turn; o.scale = (size,) * 3 if isinstance(size, (int, float)) else size; return o
def lathe(name, P, m, n=48, wob=None):
    V = []; F = []; k = len(P)
    for i in range(n):
        a = i / n * TAU
        for j, (r, z) in enumerate(P): r2, z2 = wob(a, j, r, z) if wob else (r, z); V.append((math.cos(a) * r2, math.sin(a) * r2, z2))
    for i in range(n):
        for j in range(k - 1): a, b = i * k + j, (i + 1) % n * k + j; F.append((a, a + 1, b + 1, b))
    return mesh(name, V, F, m)
def tube(name, line, r, m, n=12, res=160):
    P = [Vector(p) for p in line]; at = lambda t: spline(P, t); V = []; F = []; side = None
    for i in range(res + 1):
        t = i / res; p, d = at(t), (at(min(1, t + .004)) - at(max(0, t - .004))).normalized(); side = side or d.orthogonal(); side = (side - d * side.dot(d)).normalized(); o = d.cross(side); R = r(t) if callable(r) else r; V += [p + side * math.cos(k / n * TAU) * R + o * math.sin(k / n * TAU) * R for k in range(n)]
    for i in range(res):
        for k in range(n): F.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    F += [tuple(reversed(range(n))), tuple(range(res * n, res * n + n))]; return mesh(name, V, F, m)
def spline(P, t): n = len(P) - 1; x = min(n - 1e-6, t * n); i = int(x); u = x - i; a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(n, i + 2)]; return .5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
def join(*meshes): obs = [put(m) for m in meshes]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); me = obs[0].data; bpy.data.objects.remove(obs[0]); return me

def coin():
    """The worm money of the game: gold, with a red worm on both sides."""
    gold = mat('gold', '#ffb52e', .24, 1, .12, 5, wear='#b06c10'); red = mat('enamel', '#8f1f18', .22, 0, 0, 4, spots='#b53a2c', coat=.8)
    P = [(0, .055), (.78, .055), (.82, .095), (.95, .095), (.985, .07), (1, .05), (1, -.05), (.985, -.07), (.95, -.095), (.82, -.095), (.78, -.055), (0, -.055)]
    c = lathe('coin', P, gold, 120, lambda a, j, r, z: (r * (.982 if 5 <= j <= 6 and round(a / TAU * 120) % 2 else 1), z)); S = [(-.44, -.36), (-.47, -.02), (-.34, .33), (-.08, .34), (.0, .0), (.10, -.34), (.34, -.33), (.45, .0), (.40, .36)]; ring = lambda t: (.115 + .03 * math.sin(min(1, t * 6) * 1.57) * math.sin(min(1, (1 - t) * 6) * 1.57)) * (1 + .055 * math.cos(t * TAU * 17)) * (1.16 if .3 < t < .42 else 1) * min(1, min(t, 1 - t) * 14 + .35) ** .5
    sides = [tube('worm', [(x, y * s, 0) for x, y in S], ring, red, 10, 200) for s in (1, -1)]; [sides[i].transform(Matrix.Translation((0, 0, s * .055)) @ Matrix.Diagonal((1, 1, .5, 1))) for i, s in enumerate((1, -1))]; return join(c, *sides)
def heart(m, vein, tubes):
    """A worm's heart, the way the game draws it."""
    V = []; F = []; A, B = 64, 40
    def at(u, v):
        a = u * TAU; e = (v - .5) * math.pi; x = 16 * math.sin(a) ** 3; y = 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a); k = math.cos(e) ** .75; p = Vector((x / 17 * k, math.sin(e) * .56 * (1 - .18 * abs(math.sin(a)) ** 3), (y / 17 + .12) * k - .12)); return p * (1 + .035 * noise.noise(p * 2.6) + .012 * noise.noise(p * 9))
    for j in range(B + 1): V += [at(i / A, .012 + .976 * j / B) for i in range(A)]
    for j in range(B):
        for i in range(A): F.append((j * A + i, j * A + (i + 1) % A, (j + 1) * A + (i + 1) % A, (j + 1) * A + i))
    F += [tuple(range(A)), tuple(reversed(range(B * A, B * A + A)))]; parts = [mesh('heart', V, F, m)]
    for s in (1, -1):
        for line in ([(.06, .43), (.22, .30), (.30, .05), (.18, -.25), (.10, -.55)], [(.30, .05), (.52, -.05), (.60, -.25)], [(.24, .28), (.50, .34), (.70, .22)], [(-.04, .40), (-.30, .28), (-.38, .02), (-.28, -.3)], [(-.38, .05), (-.62, .10), (-.74, .28)], [(-.31, -.2), (-.18, -.42), (-.05, -.62)]): pts = [V2 for V2 in (min((Vector(p) for p in V if p[1] * s > 0), key=lambda p: (p.x - x) ** 2 + (p.z - z) ** 2) for x, z in line)]; parts.append(tube('vein', pts, lambda t: .022 * (1 - t * .6), vein, 7, 40))
    for line, r in (([(-.05, .0, .42), (-.09, .02, .72), (-.24, .05, .92)], .13), ([(.12, -.02, .40), (.20, .0, .70), (.17, .06, .96)], .105)): parts.append(tube('pipe', line, lambda t, r=r: r * (1 + .10 * math.cos(t * TAU * 7) * .5) * (1.12 if t > .93 else 1), tubes, 14, 60))
    return join(*parts)

def fall(moving, still, frames=150, bounce=.15, rub=.6, shape='CYLINDER', near=99, top=99):
    """Lets things drop until they lie still."""
    sc = bpy.context.scene; bpy.ops.rigidbody.world_add(); w = sc.rigidbody_world; w.point_cache.frame_end = frames + 5; w.substeps_per_frame = 14; w.solver_iterations = 24; w.time_scale = 1.6; w.effector_weights.gravity = 3
    for o, kind, how in [(o, 'ACTIVE', shape) for o in moving] + [(o, 'PASSIVE', 'MESH') for o in still]:
        bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.rigidbody.object_add(type=kind); b = o.rigid_body; b.collision_shape = how; b.friction = rub; b.restitution = bounce; b.use_margin = True; b.collision_margin = .004; b.linear_damping = .2; b.angular_damping = .6; b.use_deactivation = kind == 'ACTIVE'
    for f in range(1, frames + 1): sc.frame_set(f)
    g = bpy.context.evaluated_depsgraph_get(); P = [(o, o.evaluated_get(g).matrix_world.copy()) for o in moving]; sc.frame_set(1); bpy.ops.rigidbody.world_remove()
    for o, m in P: o.matrix_world = m
    lost = [o for o, m in P if not -.5 < m.translation.z < top or m.translation.xy.length > near]; [bpy.data.objects.remove(o) for o in lost]
def floor(): F = put(mesh('floor', [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], mat('none', '#000000'))); F.hide_render = True; return F
def rain(me, n, r, z0, step, rng, mid=(0, 0)): return [put(me, (mid[0] + r * math.sqrt(rng.random()) * math.cos(a), mid[1] + r * math.sqrt(rng.random()) * math.sin(a), z0 + i * step), (rng.uniform(-.5, .5), rng.uniform(-.5, .5), rng.uniform(0, 6))) for i in range(n) for a in [rng.uniform(0, TAU)]]
def heap(r, h, m, power=1.6, n=40): return lathe('heap', [(r * i / 14, h * (1 - (i / 14) ** power)) for i in range(15)], m, n)

def coins_small(rng): c = coin(); floor_ = floor(); a = rain(c, 9, .75, .3, .3, rng); fall(a, [floor_], 110, near=3); return dict(look=(.28, -1, .80), fit=1.12)
def coins_medium(rng):
    c = coin(); f = floor(); hide = mat('hide', '#6b4426', .62, 0, .5, 7, spots='#8a5c36'); rope = mat('rope', '#b08d52', .85, 0, .6, 30)
    P = [(0, .05), (1.2, .02), (1.95, .25), (2.35, .9), (2.4, 1.6), (2.1, 2.4), (1.55, 3.0), (1.22, 3.28), (1.18, 3.42), (1.42, 3.72), (1.75, 4.05), (1.70, 4.07), (1.36, 3.72), (1.10, 3.42)]
    b = lathe('bag', P, hide, 120, lambda a, j, r, z: (r * (1 + (.012 + .09 * min(1, max(0, (j - 4) / 4))) * math.sin(a * 13 + .6 * math.sin(a * 3)) * (.55 + .45 * math.sin(a * 5 + 1)) + .04 * noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, z * .8)))), z + .10 * math.sin(a * 3 + 1) * (j > 8))); bag = put(b, (-.75, .9, 0)); ring = [(math.cos(i / 24 * TAU) * 1.33, math.sin(i / 24 * TAU) * 1.33, 3.35 + .03 * math.sin(i)) for i in range(25)]
    for dz in (0, .16): put(tube('rope', [(x, y, z + dz) for x, y, z in ring], lambda t: .085 * (1 + .10 * math.sin(t * TAU * 60)), rope, 8, 400), (-.75, .9, 0))
    put(tube('end', [(.6, -1.2, 3.42), (.75, -1.55, 3.1), (.72, -1.95, 2.4), (.95, -2.25, 1.75)], lambda t: .08 * (1 + .1 * math.sin(t * TAU * 22)) * (1.5 if t > .9 else 1), rope, 8, 160), (-.75, .9, 0))
    in_ = put(heap(1.1, .55, mat('dark', '#5a3a08', .5, 1)), (-.75, .9, 3.0)); top = [put(c, (-.75 + .55 * math.cos(a) * k, .9 + .55 * math.sin(a) * k, 3.75 + i * .14), (rng.uniform(-.5, .5), rng.uniform(-.5, .5), rng.uniform(0, 6)), .62) for i in range(13) for a, k in [(i * 2.4, (i % 4) / 3)]]
    small = lambda n, r, x, y: [put(c, (x + r * math.sqrt(rng.random()) * math.cos(a), y + r * math.sqrt(rng.random()) * math.sin(a), .4 + i * .16), (rng.uniform(-.6, .6), rng.uniform(-.6, .6), rng.uniform(0, 6)), .62) for i in range(n) for a in [rng.uniform(0, TAU)]]
    fall(top + small(16, .75, 1.75, -.6) + small(9, .5, -.9, -1.9), [f, bag, in_], 120, near=3.6); return dict(look=(.22, -1, .50), fit=1.05)
def coins_large(rng):
    c = coin(); f = floor(); wood = mat('wood', '#b98a5a', .75, 0, .5, 6, picture=boards); iron = mat('iron', '#3a3633', .5, 1, .5, 9, spots='#6a4a35'); R = lambda z: 2.05 + .16 * z; n = 15; rng2 = random.Random(3); staves = []
    for i in range(n):      # every stave is a board of its own
        a0, a1 = (i + .02) / n * TAU, (i + .98) / n * TAU; top = 3.3 + rng2.uniform(-.05, .05); V = []; S = 5
        for z in (0, .1, 1.1, 2.2, top - .05, top):
            for k in range(S + 1): a = a0 + (a1 - a0) * k / S; e = .02 if z in (0, top) else 0; r = R(z) + .012 * math.sin(k / S * math.pi) - e; V += [(math.cos(a) * r, math.sin(a) * r, z), (math.cos(a) * (R(z) - .2 + e), math.sin(a) * (R(z) - .2 + e), z)]
        w = (S + 1) * 2; F = []
        for j in range(5):
            for k in range(S): a = j * w + k * 2; F += [(a, a + 2, a + 2 + w, a + w), (a + 3, a + 1, a + 1 + w, a + 3 + w)]
            a = j * w; F += [(a + 1, a, a + w, a + w + 1), (a + 2 * S, a + 2 * S + 1, a + 2 * S + 1 + w, a + 2 * S + w)]
        for k in range(S): a = 5 * w + k * 2; F += [(a, a + 2, a + 3, a + 1), (k * 2 + 2, k * 2, k * 2 + 1, k * 2 + 3)]
        me = mesh('stave', V, F, wood, False); o = put(me); o.data.transform(Matrix.Rotation(0, 4, 'Z')); staves.append(o)
    for z, h in ((.55, .34), (2.45, .34)): put(lathe('hoop', [(R(z) + .005, z), (R(z) + .065, z), (R(z + h) + .065, z + h), (R(z + h) + .005, z + h), (R(z) + .005, z)], iron, 96))
    for s in (1, -1): put(lathe('ear', [(0, .02), (.24, .02), (.28, -.04), (.28, -.12), (0, -.12)], iron, 24), (s * (R(2.95) + .12), 0, 2.95), (0, s * math.pi / 2, 0))
    turn = Matrix.Rotation(math.radians(-38), 4, 'X'); put(tube('handle', [turn @ Vector((math.cos(a) * (R(3) + .22), 0, math.sin(a) * 2.35)) + Vector((0, 0, 2.95)) for a in [i / 16 * math.pi for i in range(17)]], .07, iron, 10, 90))
    inner = put(heap(2.32, .5, mat('dark', '#5a3a08', .5, 1), 1.7), (0, 0, 2.6)); wall = put(lathe('wall', [(2.42, 2.3), (2.44, 3.34)], iron, 48)); wall.hide_render = True
    top = rain(c, 84, 1.2, 4.3, .13, rng); side = rain(c, 7, .8, .5, .3, rng, (2.6, -2.5)) + rain(c, 5, .5, .5, .3, rng, (-2.7, -2.0)); [setattr(o, 'scale', (.72,) * 3) for o in top + side]; bpy.context.view_layer.update(); fall(top + side, [f, inner, wall] + staves, 140, .05, .8, near=4.4); return dict(look=(.20, -1, .55), fit=1.03)
def coins_huge(rng):
    c = coin(); f = floor(); wood = mat('wood', '#a06a42', .7, 0, .6, 6, picture=boards); iron = mat('iron', '#4a4038', .42, 1, .5, 9, spots='#7a4f30'); gold = mat('fitting', '#d9992e', .3, 1, .3, 9, wear='#7a4a10'); X, Y, Z = 3.2, 1.95, 2.3
    def box(x0, x1, y0, y1, z0, z1, m, b=.045): V = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; o = put(mesh('box', V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, False)); k = o.modifiers.new('b', 'BEVEL'); k.width = b; k.segments = 2; return o
    walls = []; k = 3
    for i in range(k): z0, z1 = Z * i / k + .015, Z * (i + 1) / k - .015; walls += [box(-X, X, -Y, -Y + .2, z0, z1, wood), box(-X, X, Y - .2, Y, z0, z1, wood), box(-X, -X + .2, -Y + .2, Y - .2, z0, z1, wood), box(X - .2, X, -Y + .2, Y - .2, z0, z1, wood)]
    for s in (-1, 1): box(s * X - .32 * (s > 0) - .06, s * X + .32 * (s < 0) + .06, -Y - .07, Y + .07, -.02, .3, iron); box(s * X - .32 * (s > 0) - .06, s * X + .32 * (s < 0) + .06, -Y - .07, -Y + .02, .3, Z, iron); box(s * 1.25 - .17, s * 1.25 + .17, -Y - .06, -Y + .02, 0, Z, iron)
    lid = []; L = 9; hinge = Matrix.Translation((0, Y - .02, Z)) @ Matrix.Rotation(math.radians(-112), 4, 'X') @ Matrix.Translation((0, -Y, 0)); H = lambda i: Vector((0, -math.cos(i / L * math.pi) * Y, math.sin(i / L * math.pi) * 1.35)); before = set(bpy.data.objects)
    for i in range(L):      # the lid: boards in an arch
        a, b = H(i), H(i + 1); n = Vector((0, -(b - a).z, (b - a).y)).normalized() * -.17; g = (b - a) * .02; a, b = a + g, b - g; V = [(x, *(p + q).yz) for x in (-X, X) for p, q in ((a, Vector()), (b, Vector()), (b, n), (a, n))]; o = put(mesh('plank', V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], wood, False)); m = o.modifiers.new('b', 'BEVEL'); m.width = .035; m.segments = 2
        for x in (-X + .1, X - .1, -1.25, 1.25): out_ = -n * .4; V = [(x + e, *(p + q).yz) for e in (-.19, .19) for p, q in ((a - g, out_), (b + g, out_), (b + g, n * 1.15), (a - g, n * 1.15))]; put(mesh('strap', V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], iron, False))
    for s in (-1, 1): V = [(s * (X - .1), 0, 0)] + [(s * (X - .1), *(H(i / 2) * .97).yz) for i in range(L * 2 + 1)]; put(mesh('end', V, [(0, i, i + 1) if s > 0 else (0, i + 1, i) for i in range(1, L * 2 + 1)], wood, False))
    put(tube('hasp', [H(0) + Vector((-.32, -.12, .1)), H(0) + Vector((-.3, -.2, -.45)), H(0) + Vector((0, -.22, -.7)), H(0) + Vector((.3, -.2, -.45)), H(0) + Vector((.32, -.12, .1))], .075, gold, 10, 60))
    for o in set(bpy.data.objects) - before: o.matrix_world = hinge @ o.matrix_world
    box(-.42, .42, -Y - .12, -Y + .02, Z - .95, Z - .12, gold); put(lathe('hole', [(0, 0), (.12, 0), (.12, .06), (.17, .06), (.17, -.05)], iron, 20), (0, -Y - .12, Z - .5), (math.pi / 2, 0, 0))
    for s in (-1, 1): put(tube('grip', [(s * (X + .05), -.6, 1.55), (s * (X + .32), -.55, 1.2), (s * (X + .36), 0, 1.02), (s * (X + .32), .55, 1.2), (s * (X + .05), .6, 1.55)], .085, iron, 10, 60))
    dark = mat('dark', '#5a3a08', .5, 1); n = 26; V = [((i / n - .5) * (X * 2 - .36), (j / n - .5) * (Y * 2 - .36), 1.55 + 1.15 * max(0, 1 - abs(i / n * 2 - 1) ** 2.2) * max(0, 1 - abs(j / n * 2 - 1) ** 2.4)) for j in range(n + 1) for i in range(n + 1)]; inner = put(mesh('heap', V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], dark))
    hid = [box(-X + .1, X - .1, -Y - .02, -Y + .16, Z, Z + .25, dark), box(-X, -X + .16, -Y, Y, Z, Z + .25, dark), box(X - .16, X, -Y, Y, Z, Z + .25, dark), box(-X, X, Y + .05, Y + .15, Z, Z + 5, dark)]; [setattr(o, 'hide_render', True) for o in hid]
    top = [put(c, (rng.uniform(-2.3, 2.3), rng.uniform(-1.1, .95), 3.5 + i * .075), (rng.uniform(-.5, .5), rng.uniform(-.5, .5), rng.uniform(0, 6)), .62) for i in range(130)]; side = [put(c, (x + rng.uniform(-r, r), y + rng.uniform(-.5, .5), .4 + i * .2), (rng.uniform(-.6, .6), rng.uniform(-.6, .6), rng.uniform(0, 6)), .62) for x, y, r, k in ((2.4, -3.2, .9, 12), (-2.5, -3.1, .8, 9), (.1, -3.4, .6, 4)) for i in range(k)]
    bpy.context.view_layer.update(); fall(top + side, [f, inner] + walls + hid, 140, .03, .8, near=5.6); return dict(look=(.30, -1, .52), fit=1.02)
def flesh(): return heart(mat('flesh', '#8e0a16', .22, 0, .25, 5, spots='#c4202c', sub=.35, coat=.5), mat('vein', '#4a0512', .3, 0, 0, 5, coat=.4), mat('pipe', '#c9604f', .32, 0, .2, 9, spots='#e39a80', sub=.3, coat=.4))
def hearts_small(rng):
    h = flesh(); [put(h, at, turn, size) for at, turn, size in (((-1.45, .25, .62), (-.62, .25, .34), 1), ((.02, -.35, .60), (-.70, -.05, .02), 1.04), ((1.48, .20, .62), (-.60, -.28, -.36), .98), ((-.74, .85, 1.72), (-.45, -.16, .20), .96), ((.80, .80, 1.74), (-.42, .20, -.24), 1))]; return dict(look=(.06, -1, .30), fit=1.08)
def hearts_large(rng):
    h = flesh(); f = floor(); glass = mat('glass', '#ffffff', .03, 0, 0, 5, glass=1); tin = mat('tin', '#8d8f8c', .36, 1, .35, 8, spots='#6d4a34'); P = [(0, .12), (1.7, .12), (1.86, .22), (1.92, .5), (1.92, 3.6), (1.8, 4.0), (1.55, 4.25), (1.5, 4.65)]; back = [(r + (.09 if j > 1 else .0), z - (.12 if j < 3 else 0)) for j, (r, z) in enumerate(P)]
    jar = put(lathe('jar', P + back[::-1], glass, 96)); jar.visible_shadow = False; wall = put(lathe('wall', [(0, .14)] + P[1:4] + [(1.92, 9)], glass, 48)); wall.hide_render = True
    a = [put(h, (.95 * math.cos(i * 2.4) * (i % 4 > 0), .95 * math.sin(i * 2.4) * (i % 4 > 0), 1 + i * .95), (rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-3, 3)), .93) for i in range(20)]; fall(a, [f, wall], 160, 0, .25, 'CONVEX_HULL', near=1.75, top=3.9)
    put(lathe('lid', [(0, .12), (1.5, .12), (1.62, .08), (1.70, -.02), (1.70, -.42), (1.74, -.46), (1.70, -.5), (1.60, -.5)], tin, 160, lambda a, j, r, z: (r * (1 + (.008 * math.sin(a * 60) if 3 <= j <= 4 else 0)), z)), (0, 0, 4.72)); put(lathe('label', [(1.945, 1.25), (1.945, 2.75)], mat('paper', '#d8c79c', .9, 0, .3, 6, spots='#b99b62'), 64)); L = bpy.data.objects['label']; me = L.data
    keep = [p for p in me.polygons if sum(me.vertices[v].co.y for v in p.vertices) / 4 < -1.45]; F = [tuple(p.vertices) for p in keep]; L.data = mesh('label2', [v.co.copy() for v in me.vertices], F, me.materials[0]); s = put(h, (0, -2.02, 2.0), (0, 0, 0), (.42, .06, .42)); return dict(look=(.13, -1, .20), fit=1.06)

def shoot(name, look, fit):
    sc = bpy.context.scene; objs = [o for o in sc.objects if o.type == 'MESH' and not o.hide_render]; bpy.context.view_layer.update(); g = bpy.context.evaluated_depsgraph_get(); pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]; d = Vector(look).normalized(); q = d.to_track_quat('Z', 'Y'); R = q.to_matrix(); right, up = R.col[0], R.col[1]; W, H = (320, 240) if QUICK else (640, 480)
    xs, ys = [p.dot(right) for p in pts], [p.dot(up) for p in pts]; mid = right * (max(xs) + min(xs)) / 2 + up * (max(ys) + min(ys)) / 2; size = max(max(xs) - min(xs), (max(ys) - min(ys)) * W / H); shade = put(mesh('ground', [(-90, -90, -.001), (90, -90, -.001), (90, 90, -.001), (-90, 90, -.001)], [(0, 1, 2, 3)], mat('ground', '#777777'))); shade.is_shadow_catcher = True
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24 if QUICK else 110; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 10; sc.cycles.caustics_refractive = False; sc.render.film_transparent = True; sc.cycles.film_transparent_glass = True; sc.cycles.film_transparent_roughness = .1; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - High Contrast'; sc.view_settings.exposure = 0
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; t = wd.node_tree; bg = t.nodes['Background']; co = t.nodes.new('ShaderNodeTexCoord'); r = t.nodes.new('ShaderNodeValToRGB'); s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(co.outputs['Generated'], s.inputs[0]); t.links.new(s.outputs[2], r.inputs[0]); r.color_ramp.elements[0].color = (.10, .06, .04, 1); r.color_ramp.elements[1].color = (.55, .62, .78, 1); r.color_ramp.elements[0].position = .42; r.color_ramp.elements[1].position = .85; t.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .5
    for loc, e, c in ((d * .7 + up * 1.2 + right * .6, 15, (1, .86, .66)), (d * .4 - right * 1.3 + up * .2, 6, (.62, .74, 1)), (-d * .9 + up * 1.0 - right * .3, 16, (.75, .85, 1))): l = bpy.data.lights.new('l', 'AREA'); l.energy = e * 3.4 * size * size; l.size = size * .6; l.color = c; a = bpy.data.objects.new('l', l); sc.collection.objects.link(a); a.location = mid + loc * size; a.rotation_euler = (mid - a.location).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); cam.lens = 85; far = size * fit * 85 / 36; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = q.to_euler(); depth = max(p.dot(d) for p in pts); co.location = mid + d * (far + depth * .55); cam.clip_end = 900
    from bpy_extras.object_utils import world_to_camera_view as see
    for _ in range(5):      # near things look bigger: move and step back until everything just fits
        bpy.context.view_layer.update(); S = [see(sc, co, p) for p in pts[::7]]; x0, x1, y0, y1 = min(p.x for p in S), max(p.x for p in S), min(p.y for p in S), max(p.y for p in S); k = max(x1 - x0, y1 - y0) * fit; z = (co.location - mid).dot(d); co.location += (right * ((x0 + x1) / 2 - .5) + up * ((y0 + y1) / 2 - .5) * H / W) * z * 36 / 85 + d * z * (k - 1)
    sc.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True); print('PICTURE', name, flush=True)
ALL = dict(coins_small=coins_small, coins_medium=coins_medium, coins_large=coins_large, coins_huge=coins_huge, hearts_small=hearts_small, hearts_large=hearts_large)
if __name__ == '__main__':
    for name in sys.argv[3:] or ALL: bpy.ops.wm.read_factory_settings(use_empty=True); shoot(name, **ALL[name](random.Random(name)))
