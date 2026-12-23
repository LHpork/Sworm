# What things are made of. Every material gives four pictures: colour, how glossy, the small bumps, and whether it glows.
# metal and glow belong to a whole material; they are stored with the points of the mesh, not in a picture.
import bpy, os, math

STUFF = {}                                   # name -> { mat, color, rough, normal, metal, glow }
TEX = ''                                     # folder with the scanned wood, leather and paint

def lin(h):
    if not isinstance(h, str): return (*h, 1)
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return (*[x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c], 1)

class Graph:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new('ShaderNodeOutputMaterial'); s.at = None
    def node(s, kind, props=None, **inp):
        n = s.t.nodes.new('ShaderNode' + kind)
        for k, v in (props or {}).items(): setattr(n, k, v)
        for k, v in inp.items(): s.put(n.inputs[k.replace('_', ' ')] if not k.startswith('i') or not k[1:].isdigit() else n.inputs[int(k[1:])], v)
        return n
    def put(s, sock, v):
        if hasattr(v, 'is_output'): s.t.links.new(v, sock)
        else: sock.default_value = v
    def where(s, scale=(1, 1, 1), rot=(0, 0, 0)):
        s.at = s.at or s.node('TexCoord').outputs['Object']; return s.node('Mapping', None, Vector=s.at, Scale=scale, Rotation=rot).outputs[0]
    def noise(s, scale, detail=5, rough=.55, stretch=(1, 1, 1)): return s.node('TexNoise', None, Vector=s.where(stretch), Scale=scale, Detail=detail, Roughness=rough).outputs[0]
    def calc(s, op, a, b=0, c=0): return s.node('Math', {'operation': op}, i0=a, i1=b, i2=c).outputs[0]
    def mul(s, a, b): return s.calc('MULTIPLY', a, b)
    def add(s, a, b): return s.calc('ADD', a, b)
    def step(s, x, lo, hi, to0=0, to1=1): return s.node('MapRange', {'interpolation_type': 'SMOOTHSTEP'}, Value=x, From_Min=lo, From_Max=hi, To_Min=to0, To_Max=to1).outputs[0]
    def mix(s, k, a, b, how='MIX'):
        n = s.node('MixRGB', {'blend_type': how}); s.put(n.inputs[0], k); s.put(n.inputs[1], a); s.put(n.inputs[2], b); return n.outputs[0]
    def tint(s, col, k): return s.mix(1, col, s.node('CombineColor', None, i0=k, i1=k, i2=k).outputs[0], 'MULTIPLY')
    def corners(s, r=.2):               # 1 on worn edges
        g = s.node('NewGeometry').outputs['Normal']; b = s.node('Bevel', {'samples': 6}, Radius=r).outputs[0]; d = s.node('VectorMath', {'operation': 'DOT_PRODUCT'}, i0=g, i1=b).outputs['Value']; return s.step(d, .998, .955)
    def nooks(s, far=1.2): return s.step(s.node('AmbientOcclusion', {'samples': 6}, Distance=far).outputs['AO'], .75, .3)          # 1 where dirt collects
    def bump(s, height, k=.2, dist=.05, r=.09): return s.node('Bump', None, Strength=k, Distance=dist, Height=height, Normal=s.node('Bevel', {'samples': 6}, Radius=r).outputs[0]).outputs[0]
    def picture(s, file, vec, colour=True, box=False):
        im = bpy.data.images.load(os.path.join(TEX, file), check_existing=True); im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
        return s.node('TexImage', {'image': im, 'projection': 'BOX' if box else 'FLAT', 'projection_blend': .25 if box else 0}, Vector=vec).outputs[0]
    def grain(s, size, along='y'):       # wood grain runs along the piece, all the way round it
        s.at = s.at or s.node('TexCoord').outputs['Object']; x, y, z = s.node('SeparateXYZ', None, i0=s.at).outputs; k = 1 / size
        a, b = (y, s.add(z, s.mul(x, .8))) if along == 'y' else (z, s.add(x, s.mul(y, .8))); return s.node('CombineXYZ', None, i0=s.mul(a, k), i1=s.mul(b, k), i2=0.).outputs[0]
    def done(s, name, color, rough, normal, metal=0, glow=0, over=None): STUFF[name] = dict(mat=s.m, color=color, rough=rough, normal=normal, metal=metal, glow=glow, g=s, over=over); return s.m

def hard(name, base, rough, wear=.6, bare='#8d8d90', dirt='#0d0b09', metal=1, cast=.12, spots=0, bare_rough=.3, scratch=.35, glow=0):
    """Metal, paint or plastic: a base colour, worn bright on its corners, dirty in its corners, finely scratched."""
    g = Graph(name); n1, n2 = g.noise(.35, 6, .6), g.noise(6, 4); lines = g.step(g.noise(1.4, 3, .5, (9, .28, 9)), .66, .74); lines2 = g.step(g.noise(1.1, 3, .5, (.4, 7, 5)), .69, .76); marks = g.mul(g.calc('MAXIMUM', lines, lines2), scratch)
    col = g.tint(lin(base), g.step(n1, .3, .7, .72, 1.25)); edge = g.mul(g.corners(), g.step(n1, .62 - .4 * wear, .7 - .2 * wear)); nook = g.nooks()
    k = g.calc('MINIMUM', g.add(g.mul(edge, min(1, wear * 1.4)), g.mul(marks, wear)), 1.); k = g.mul(k, g.calc('SUBTRACT', 1., nook))
    if spots: k = g.calc('MAXIMUM', k, g.mul(g.step(g.noise(1.3, 5, .65), .66, .7), spots))
    col = g.mix(k, col, g.tint(lin(bare), g.step(n2, .3, .7, .75, 1.15))); col = g.mix(g.mul(nook, .75), col, lin(dirt)); r = g.add(g.add(rough, g.step(n1, .25, .75, -.1, .12)), g.step(n2, .3, .7, -.05, .05)); r = g.mix(k, g.node('CombineColor', None, i0=r, i1=r, i2=r).outputs[0], (bare_rough,) * 3 + (1,)); r = g.mix(g.mul(nook, .7), r, (.85, .85, .85, 1))
    return g.done(name, col, r, g.bump(g.add(n2, g.mul(marks, -1.5)), cast), metal, glow)

def wood(name, file, size, tint, along='y', rough=.42, level=1., varnish=.5):
    g = Graph(name); v = g.grain(size, along); p = g.picture(file, v); n1 = g.noise(.22, 5); col = g.tint(g.mix(1, p, lin(tint), 'MULTIPLY'), g.step(n1, .3, .72, .78 * level, 1.2 * level)); nook = g.nooks(1.6); edge = g.mul(g.corners(.16), g.step(n1, .4, .6)); dents = g.step(g.noise(.9, 4, .6, (1, .6, 1)), .7, .76)
    lum = g.node('RGBToBW', None, i0=p).outputs[0]; col = g.mix(g.mul(edge, .55), col, g.tint(g.mix(1, p, lin('#e8c9a0'), 'MULTIPLY'), 1.7 * level)); col = g.mix(g.mul(nook, .8), col, lin('#0c0705')); col = g.mix(g.mul(dents, .5), col, lin('#1a0d06')); r = g.add(g.step(n1, .3, .7, rough - .1, rough + .14), g.mul(dents, .2)); return g.done(name, col, r, g.bump(g.add(g.mul(lum, 1.2 - varnish), g.mul(dents, -.8)), .3, r=.16))

def skin(name, file, size, tint, rough=.55, level=1., bumps=.5, metal=0):
    """Any scanned surface, laid on from all sides: leather, rust, painted steel."""
    g = Graph(name); p = g.picture(file, g.where((1 / size,) * 3), box=True); n1 = g.noise(.3, 5); nook = g.nooks(); edge = g.mul(g.corners(), g.step(n1, .42, .56)); col = g.tint(g.mix(1, p, lin(tint), 'MULTIPLY'), g.step(n1, .3, .7, .7 * level, 1.25 * level)); lum = g.node('RGBToBW', None, i0=p).outputs[0]
    col = g.mix(g.mul(edge, .4), col, g.tint(g.mix(1, p, lin('#ffffff')), 1.8 * level)); col = g.mix(g.mul(nook, .75), col, lin('#0a0705')); return g.done(name, col, g.step(n1, .25, .75, rough - .1, rough + .12), g.bump(lum, bumps), metal)

def lamp(name, colour, core, glow, pattern=0):
    """Something that shines, brightest in the middle or along cracks."""
    g = Graph(name); c = g.step(g.node('TexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=g.where(), Scale=pattern).outputs[0], .22, .0) if pattern else g.step(g.noise(.5, 3), .3, .7); col = g.mix(c, lin(colour), lin(core)); return g.done(name, col, .2, g.bump(c, .1 if pattern else 0), 0, glow)

def meat(name):
    g = Graph(name); n1, n2, n3 = g.noise(.35, 6, .6), g.noise(1.1, 6, .65, (1, 1, .45)), g.noise(3, 4); fat = g.step(g.noise(.5, 7, .72, (1, 1, .55)), .54, .6); col = g.mix(g.step(n1, .3, .7), lin('#5a0a0c'), lin('#9c1f1c')); col = g.mix(g.mul(g.step(n2, .55, .65), .7), col, lin('#350305')); col = g.mix(g.mul(fat, .85), col, lin('#d9b9a0')); col = g.mix(g.mul(g.nooks(2), .8), col, lin('#1c0203')); return g.done(name, col, g.step(n3, .3, .7, .16, .34), g.bump(g.add(n2, fat), .55, .12, .3))

def rope(name, tint='#a98c5f'):
    g = Graph(name); w = g.node('TexWave', {'bands_direction': 'DIAGONAL', 'wave_type': 'BANDS'}, Vector=g.where(), Scale=1.7, Distortion=.6, Detail=2.).outputs[1]; n1 = g.noise(4, 4); col = g.tint(lin(tint), g.add(g.mul(w, .75), g.step(n1, .3, .7, .15, .45))); col = g.mix(g.mul(g.nooks(.8), .7), col, lin('#120c06')); return g.done(name, col, .85, g.bump(w, .7, .12, .05))

def coil_wire(name, tint, pitch):
    g = Graph(name); w = g.node('TexWave', {'bands_direction': 'Z', 'wave_type': 'BANDS', 'wave_profile': 'SIN'}, Vector=g.where(), Scale=pitch, Distortion=.05).outputs[1]; col = g.tint(lin(tint), g.add(.25, g.mul(w, .95))); return g.done(name, col, .3, g.bump(w, .9, .08, .05), 1)

def make():
    STUFF.clear(); hard('blued', '#24272d', .36, .75, '#a2a2a6'); hard('grey', '#34363a', .5, .7, '#9a9a9e'); hard('dark', '#101113', .5, .25); hard('steel', '#8f9094', .3, .3, '#c9cacd', dirt='#1b1511'); hard('bright', '#c4c6ca', .16, .2, '#eeeff1', dirt='#2b2420', cast=.03, scratch=.6, bare_rough=.12); hard('iron', '#34322f', .58, .75, '#8a8580', cast=.55, dirt='#120a06')
    hard('brass', '#a5792c', .3, .5, '#e2bd72', dirt='#241604'); hard('bronze', '#7a5226', .4, .6, '#c99a58', dirt='#140c04', cast=.25); hard('copper', '#a9572e', .28, .4, '#eaa27a', dirt='#1c2a22'); hard('poly', '#121213', .58, .35, '#3b3b3d', metal=0, cast=.35, bare_rough=.45); hard('rubber', '#0b0b0b', .82, .3, '#262626', metal=0, cast=.5, bare_rough=.7); hard('white', '#cfc9b8', .5, .3, '#8a8271', metal=0)
    hard('green', '#3b4425', .55, .65, '#7f7f80', metal=0, spots=.6, bare_rough=.4); hard('red', '#7c140d', .45, .55, '#8a8a8a', metal=0, spots=.35, bare_rough=.4); hard('shell', '#8f1410', .36, .3, '#c96a5a', metal=0, bare_rough=.4); hard('sand', '#a08a5c', .6, .6, '#6f6f70', metal=0, spots=.4); hard('bone', '#cdb98f', .5, .4, '#efe3c4', metal=0, cast=.3, dirt='#3a1c10', bare_rough=.4); hard('chrome', '#aeb2b8', .12, .15, '#e8eaee', cast=.02, scratch=.3)
    wood('redwood', 'lacquered_cherry_wood_Diffuse.jpg', 24, '#ffa070', rough=.34, level=2.3, varnish=.8); wood('walnut', 'lacquered_cherry_wood_Diffuse.jpg', 30, '#ffc79a', rough=.4, level=1.9, varnish=.6); wood('haft', 'lacquered_cherry_wood_Diffuse.jpg', 34, '#ffd0a4', 'z', rough=.5, level=2.1, varnish=.2)
    skin('leather', 'brown_leather_Diffuse.jpg', 14, '#d8b093', .58, 1., .7); skin('rust', 'rust_coarse_01_Diffuse.jpg', 30, '#c8a898', .72, .8, .4, metal=.4); skin('tin', 'green_metal_rust_Diffuse.jpg', 45, '#c9c29a', .5, 1.1, .25)
    meat('meat'); rope('rope'); coil_wire('winding', '#b35a2c', 2.4); lamp('ice', '#0b4a78', '#b8f4ff', 1.6, .55); lamp('blue', '#2a8cff', '#c8ecff', 2.4); lamp('redlamp', '#ff2412', '#ffb09a', 2.2); lamp('green_lamp', '#28d85a', '#d6ffe0', 1.8); lamp('dial', '#d9cfa8', '#fff6d8', .25); lamp('ember', '#ff5a10', '#ffd08a', 2.); return STUFF
