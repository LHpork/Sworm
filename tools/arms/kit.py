# A small modelling kit for Blender (bpy): build things out of side views, turned shapes and swept tubes.
# Everything is in centimetres. x is right, y is forward (where a gun points), z is up, and the palm of the hand is at 0, 0, 0.
import bpy, bmesh, math, os
from mathutils import Vector, Matrix, noise, geometry
from shapely.geometry import Polygon

parts = []                                   # what the weapon being built is made of so far
V = lambda *a: Vector(a)

def _obj(name, bm, mat, bevel=0, seg=1, sharp=50):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    if bevel: _apply(o, 'BEVEL', width=bevel, segments=seg, limit_method='ANGLE', angle_limit=math.radians(32), use_clamp_overlap=True)
    parts.append(o); return o

def _apply(o, kind, **k):
    m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): bpy.ops.object.modifier_apply(modifier=m.name)

def rounded(pts, n=3):
    """Corners given as (y, z, radius) are rounded off."""
    out = []; N = len(pts)
    for i, p in enumerate(pts):
        r = p[2] if len(p) > 2 else 0; c = Vector(p[:2])
        if not r: out.append(tuple(c)); continue
        a = Vector(pts[i - 1][:2]) - c; b = Vector(pts[(i + 1) % N][:2]) - c; k = min(r, a.length * .48, b.length * .48); a = c + a.normalized() * k; b = c + b.normalized() * k
        for j in range(n + 1): t = j / n; out.append(tuple(a * (1 - t) ** 2 + c * 2 * t * (1 - t) + b * t * t))
    return out

def prof(pts, w, mat, x=0, bevel=.12, seg=1, n=3, taper=None):
    """A side view (y, z), w wide. taper(y, z) can change how wide it is from place to place."""
    pts = rounded(pts, n)
    if bevel > .3: return soft(pts, w, mat, x, bevel, max(2, seg), taper)
    bm = bmesh.new(); sides = []
    for s in (-1, 1): sides.append([bm.verts.new((x + s * w / 2 * (taper(*p) if taper else 1), p[0], p[1])) for p in pts])
    bm.faces.new(sides[0]); bm.faces.new(sides[1][::-1])
    for i in range(len(pts)): j = (i + 1) % len(pts); bm.faces.new((sides[0][i], sides[0][j], sides[1][j], sides[1][i]))
    return _obj('prof', bm, mat, bevel, seg)

def soft(pts, w, mat, x, bevel, seg, taper):
    """The same with full, round edges, as on a wooden stock: the outline shrinks step by step as the side comes out."""
    whole = Polygon([p[:2] for p in pts]).buffer(0); P, E, H = [], [], []; rim = 0
    for i in range(seg + 1):
        q = i / seg * math.pi / 2; g = whole.buffer(-bevel * (1 - math.cos(q)), join_style='mitre', mitre_limit=3).simplify(.015) if i else whole
        for part in getattr(g, 'geoms', [g]):
            c = list(part.exterior.coords)[:-1] if not part.is_empty and part.area > .02 else []; a = len(P)
            for k, p in enumerate(c): P.append(Vector(p)); H.append(w / 2 - bevel + bevel * math.sin(q)); E.append((a + k, a + (k + 1) % len(c)))
        rim = rim or len(P)
    vo, _, fo, orig, _, _ = geometry.delaunay_2d_cdt(P, E, [], 1, 1e-4); bm = bmesh.new(); at = [max((H[j] for j in o), default=0) for o in orig]; out = {j: i for i, o in enumerate(orig) for j in o}; S = []
    for s in (-1, 1): S.append([bm.verts.new((x + s * h * (taper(*p) if taper else 1), p[0], p[1])) for p, h in zip(vo, at)]); [bm.faces.new([S[-1][i] for i in f]) for f in fo]
    for j in range(rim): a, b = out[j], out[(j + 1) % rim]; a != b and bm.faces.new((S[0][a], S[0][b], S[1][b], S[1][a]))
    return _obj('prof', bm, mat)

def plan(pts, h, mat, z=0, bevel=.12, n=3):
    """Seen from above (x, y), h high."""
    o = prof(pts, h, mat, 0, bevel, 1, n); o.data.transform(Matrix(((0, 1, 0, 0), (0, 0, 1, 0), (1, 0, 0, z), (0, 0, 0, 1)))); return o

def box(c, size, mat, bevel=.1, rot=None, seg=1):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, verts=bm.verts, vec=size); o = _obj('box', bm, mat, bevel, seg); m = Matrix.Translation(c)
    if rot: m = m @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
    o.data.transform(m); return o

def frame(d):
    d = Vector(d).normalized(); up = V(0, 0, 1) if abs(d.z) < .95 else V(0, 1, 0); r = d.cross(up).normalized(); return r, r.cross(d).normalized(), d

def loft(rings, mat, cap=True, closed=False, bevel=0, sharp=50):
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(R[0])
    for i in range(len(R) - (0 if closed else 1)):
        A, B = R[i], R[(i + 1) % len(R)]
        for j in range(n):
            q = [A[j], A[(j + 1) % n], B[(j + 1) % n], B[j]]; q = [v for k, v in enumerate(q) if (v.co - q[k - 1].co).length > 1e-5]
            if len(q) > 2: bm.faces.new(q)
    if cap and not closed: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    return _obj('loft', bm, mat, bevel)

def lathe(a, b, prof_, mat, n=14, flat=1, turn=0, bevel=0):
    """Turned on a lathe along the line from a towards b: [(how far along, radius)]. flat squashes it sideways."""
    a = Vector(a); r, u, d = frame(Vector(b) - a); rings = []
    for t, k in prof_: rings.append([a + d * t + (r * (math.cos(q) * flat) + u * math.sin(q)) * max(k, 1e-4) for q in (turn + j * math.tau / n for j in range(n))])
    return loft(rings, mat, cap=True, bevel=bevel)

def tube(a, b, r, mat, r2=None, n=12, hollow=0, deep=2, edge=.08):
    """A rod or a pipe with its edges broken. hollow: radius of the hole you see at the far end."""
    L = (Vector(b) - Vector(a)).length; r2 = r if r2 is None else r2; e = min(edge, r * .4, r2 * .4); p = [(0, 0), (0, r - e), (e, r), (L - e, r2), (L, r2 - e)]
    p += [(L, hollow), (L - deep, hollow), (L - deep, 0)] if hollow else [(L, 0)]; return lathe(a, b, p, mat, n)

def sweep(path, r, mat, n=8, flat=None, smooth_=0, closed=False, up=None):
    """A tube along a path, or a strip if flat = (width across, thickness)."""
    P = [Vector(p) for p in path]
    for _ in range(smooth_):
        Q = [P[0]]
        for i in range(len(P) - 1): Q += [P[i].lerp(P[i + 1], .25), P[i].lerp(P[i + 1], .75)]
        P = Q + [P[-1]]
    N = len(P); rings = []; side = None
    for i, p in enumerate(P):
        d = ((P[(i + 1) % N] - P[i - 1]) if closed else P[min(N - 1, i + 1)] - P[max(0, i - 1)]).normalized()
        if side is None: side = Vector(up).cross(d).normalized() if up else frame(d)[0]
        side = (side - d * side.dot(d)).normalized(); o = d.cross(side); k = r(i / (N - 1)) if callable(r) else r
        rings.append([p + side * a + o * b for a, b in [(-flat[0] / 2, -flat[1] / 2), (flat[0] / 2, -flat[1] / 2), (flat[0] / 2, flat[1] / 2), (-flat[0] / 2, flat[1] / 2)]] if flat else [p + (side * math.cos(q) + o * math.sin(q)) * k for q in (j * math.tau / n for j in range(n))])
    return loft(rings, mat, closed=closed)

def ring(c, axis, R, r, mat, n=18, m=6, arc=math.tau):
    a, b, d = frame(axis); c = Vector(c); k = n if arc >= math.tau else n + 1; pts = [c + (a * math.cos(q) + b * math.sin(q)) * R for q in (i * arc / n for i in range(k))]; return sweep(pts, r, mat, m, closed=arc >= math.tau)

def ball(c, r, mat, n=14, m=9, scale=(1, 1, 1), rough=None):
    c = Vector(c); rings = []
    for i in range(m + 1):
        q = math.pi * i / m; rings.append([V(math.sin(q) * math.cos(j * math.tau / n), math.sin(q) * math.sin(j * math.tau / n), math.cos(q)) for j in range(n)])
    if rough: rings = [[p * rough(p) for p in r_] for r_ in rings]
    return loft([[c + V(p.x * scale[0], p.y * scale[1], p.z * scale[2]) * r for p in q] for q in rings], mat, cap=False)

def both(f, *a, x, **k):
    """The same part on the left and on the right."""
    for s in (-1, 1): f(*a, x=s * x, **k)

def screw(x, y, z, mat, r=.35, h=.12):
    s = 1 if x > 0 else -1; tube((x, y, z), (x + s * h, y, z), r, mat, n=8, edge=.05)

def turn(objs, m):
    for o in objs: o.data.transform(m)

def cut(o, tool):
    """Takes the shape of tool away from o."""
    parts.remove(tool); m = o.modifiers.new('c', 'BOOLEAN'); m.object = tool; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(tool); return o

def hollow(o):
    """Throws away the faces nobody can ever see, buried inside other parts."""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new(); bm.from_mesh(o.data); tree = BVHTree.FromBMesh(bm); G = math.pi * (3 - math.sqrt(5)); D = [V(math.sqrt(1 - z * z) * math.cos(i * G), math.sqrt(1 - z * z) * math.sin(i * G), z) for i in range(64) for z in [(i + .5) / 64 * 2 - 1]]; gone = []
    for f in bm.faces:
        n = f.normal; c = f.calc_center_median(); seen = f.calc_area() < 1e-9
        for p in [c] + [c.lerp(v.co, .86) for v in f.verts]:
            if seen: break
            p = p + n * .012
            for d in D:
                if d.dot(n) > .05 and tree.ray_cast(p, d, 300)[0] is None: seen = True; break
        if not seen: gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(o.data); bm.free(); return len(gone)

def finish(name, sharp=50):
    """Joins the parts into one mesh whose flat faces stay flat and whose edges catch the light."""
    objs = list(parts); parts.clear(); bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; hollow(o); o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(sharp)); _apply(o, 'WEIGHTED_NORMAL', keep_sharp=True, weight=60); _apply(o, 'TRIANGULATE', keep_custom_normals=True); return o

def scan(src, name, only=None, tris=None, keep=None):
    """A scanned model from Poly Haven, in centimetres. only: names of the pieces wanted. keep(v): which points to keep."""
    d = os.path.join(src, name); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(d, [f for f in os.listdir(d) if f.endswith('.gltf')][0])); new = [o for o in bpy.data.objects if o not in before]; got = []
    for o in new:
        if o.type != 'MESH' or only and not any(o.name == name + '_' + k or o.name == k for k in only): bpy.data.objects.remove(o); continue
        o.data.transform(Matrix.Scale(100, 4) @ o.matrix_world); o.matrix_world = Matrix(); o.parent = None
        for u in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(u)
        o.data.uv_layers[0].name = 'scan'; o.data.materials[0]['scan'] = 1
        if keep:
            bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context='VERTS'); bm.to_mesh(o.data); bm.free()
        got.append(o); parts.append(o)
    if tris:
        for o in got: o.data.calc_loop_triangles()
        have = sum(len(o.data.loop_triangles) for o in got)
        for o in got:
            if have > tris:
                bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004); bm.to_mesh(o.data); bm.free(); _apply(o, 'DECIMATE', ratio=tris / have, use_collapse_triangulate=True)
    return got
