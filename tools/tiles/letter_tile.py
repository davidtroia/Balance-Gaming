# Blender (Cycles) render of the sidewalk street-name letters: glazed porcelain
# tiles with the letter pressed in and pooled with cobalt, a gold line inlaid
# round it, and a lamp-lit street window reflected in the glaze. Two versions of
# each letter (a, b) wear differently, so a word never repeats a tile.
# Needs Blender 4.2 (free):
#   blender -b -P letter_tile.py -- "MARDIGS" /tmp/tiles 400 64
# then python3 finish.py /tmp/tiles writes the game's webps.
import bpy, bmesh, sys, os, math, random
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
CHARS, OUT = argv[0], argv[1]
PX = int(argv[2]) if len(argv) > 2 else 400
SAMPLES = int(argv[3]) if len(argv) > 3 else 64
VARIANTS = argv[4] if len(argv) > 4 else 'ab'
HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, 'MayhemStreetTile.ttf')   # our font with the joints redrawn, see redraw.py
HX, HY, TOP = 1.0, 1.5, 0.40


def build(ch, var):
    seed = ord(ch) * 7 + (3 if var == 'b' else 0)
    rnd = random.Random(seed)
    W = rnd.random() * 50
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.render.resolution_x = PX; sc.render.resolution_y = int(PX * 1.5)
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = 0.55
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = os.path.join(OUT, f'{"amp" if ch == "&" else ch}-{var}.png')

    def link(name, data):
        o = bpy.data.objects.new(name, data); sc.collection.objects.link(o); return o

    def rbox(name, hx, hy, z0, z1, r, seg=10):
        bm = bmesh.new(); pts = []
        for cx, cy, a0 in [(hx - r, hy - r, 0), (-hx + r, hy - r, 90), (-hx + r, -hy + r, 180), (hx - r, -hy + r, 270)]:
            for i in range(seg + 1):
                a = math.radians(a0 + 90 * i / seg)
                pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        bot = [bm.verts.new((x, y, z0)) for x, y in pts]; top = [bm.verts.new((x, y, z1)) for x, y in pts]
        bm.faces.new(top); bm.faces.new(list(reversed(bot)))
        for i in range(len(pts)):
            j = (i + 1) % len(pts); bm.faces.new((bot[i], bot[j], top[j], top[i]))
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        return link(name, me)

    def apply(o, m):
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)

    def cut(target, cutter):
        m = target.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = cutter; m.solver = 'EXACT'; m.use_self = True
        apply(target, m); bpy.data.objects.remove(cutter)

    def bevel(o, w, seg):
        m = o.modifiers.new('bv', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(40)
        apply(o, m)

    # ---- materials ----
    def mat(name):
        m = bpy.data.materials.new(name); m.use_nodes = True
        return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']

    def noise(nt, scale, detail, w):
        n = nt.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail; n.inputs[1].default_value = w; return n

    def ramp(nt, *stops):
        r = nt.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        e[0].position, e[0].color = stops[0]; e[1].position, e[1].color = stops[1]; return r

    def bump(nt, lk, h, s, d, normal=None):
        b = nt.new('ShaderNodeBump'); b.inputs['Strength'].default_value = s; b.inputs['Distance'].default_value = d
        lk.new(h, b.inputs['Height'])
        if normal: lk.new(normal, b.inputs['Normal'])
        return b.outputs['Normal']

    def math_(nt, lk, op, a, b, clamp=False):
        m = nt.new('ShaderNodeMath'); m.operation = op; m.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): m.inputs[i].default_value = v
            else: lk.new(v, m.inputs[i])
        return m.outputs[0]

    def mixc(nt, lk, f, a, b):
        m = nt.new('ShaderNodeMix'); m.data_type = 'RGBA'; lk.new(f, m.inputs['Factor'])
        lk.new(a, m.inputs[6]); m.inputs[7].default_value = b; return m.outputs[2]

    porc, nt, lk, bs = mat('porcelain')
    tc = nt.new('ShaderNodeTexCoord')
    base = ramp(nt, (0.3, (0.66, 0.56, 0.38, 1)), (0.65, (0.88, 0.81, 0.64, 1)))
    lk.new(noise(nt, 1.3, 5, W).outputs['Fac'], base.inputs['Fac'])
    # crazing: the fine net of lines old glaze gets, stained where it has aged
    warp = nt.new('ShaderNodeVectorMath'); warp.operation = 'ADD'
    wn = noise(nt, 2.2, 4, W + 2); sc_ = nt.new('ShaderNodeVectorMath'); sc_.operation = 'SCALE'; sc_.inputs['Scale'].default_value = 0.5
    lk.new(wn.outputs['Color'], sc_.inputs[0]); lk.new(tc.outputs['Object'], warp.inputs[0]); lk.new(sc_.outputs[0], warp.inputs[1])
    def cracks(scale, width):
        v = nt.new('ShaderNodeTexVoronoi'); v.voronoi_dimensions = '4D'; v.feature = 'DISTANCE_TO_EDGE'
        v.inputs['Scale'].default_value = scale; v.inputs['W'].default_value = W
        lk.new(warp.outputs[0], v.inputs['Vector'])
        r = nt.new('ShaderNodeMapRange'); r.inputs['From Max'].default_value = width; r.inputs['To Min'].default_value = 1; r.inputs['To Max'].default_value = 0
        lk.new(v.outputs['Distance'], r.inputs['Value']); return r.outputs['Result']
    patch = ramp(nt, (0.48, (0, 0, 0, 1)), (0.62, (1, 1, 1, 1))); lk.new(noise(nt, 1.1, 3, W + 5).outputs['Fac'], patch.inputs['Fac'])
    fine = math_(nt, lk, 'MULTIPLY', cracks(3.4, 0.014), patch.outputs['Color'])
    # one long hairline on some tiles, never a web of them: a crack net seen only through a slanted band
    band = nt.new('ShaderNodeVectorRotate'); band.rotation_type = 'Z_AXIS'; band.inputs['Angle'].default_value = rnd.uniform(0.5, 2.6)
    lk.new(tc.outputs['Object'], band.inputs['Vector']); bx = nt.new('ShaderNodeSeparateXYZ'); lk.new(band.outputs[0], bx.inputs[0])
    near = math_(nt, lk, 'LESS_THAN', math_(nt, lk, 'ABSOLUTE', math_(nt, lk, 'SUBTRACT', bx.outputs['X'], rnd.uniform(-0.7, 0.7)), 0), 0.3)
    big = math_(nt, lk, 'MULTIPLY', math_(nt, lk, 'MULTIPLY', cracks(0.8, 0.0055), near), 0.9 if rnd.random() < 0.5 else 0.0)
    ao = nt.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.1
    dirt = math_(nt, lk, 'MULTIPLY', math_(nt, lk, 'SUBTRACT', 1.0, ao.outputs['AO']), 0.7, True)
    c = mixc(nt, lk, dirt, base.outputs['Color'], (0.24, 0.18, 0.11, 1))
    c = mixc(nt, lk, math_(nt, lk, 'MULTIPLY', fine, 0.45), c, (0.35, 0.27, 0.17, 1))
    c = mixc(nt, lk, big, c, (0.07, 0.05, 0.035, 1))
    lk.new(c, bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.35
    bs.inputs['Coat Weight'].default_value = 1.0; bs.inputs['Coat Roughness'].default_value = 0.045; bs.inputs['Coat IOR'].default_value = 1.6
    # hand-dipped glaze is never flat: slow ripples bend the reflection
    nrm = bump(nt, lk, noise(nt, 1.5, 2, W + 7).outputs['Fac'], 0.22, 0.12)
    lk.new(nrm, bs.inputs['Coat Normal'])
    lk.new(bump(nt, lk, big, 0.7, -0.02, nrm), bs.inputs['Normal'])

    cob, nt, lk, bs = mat('cobalt')
    r = ramp(nt, (0.3, (0.004, 0.014, 0.17, 1)), (0.72, (0.010, 0.050, 0.40, 1)))
    lk.new(noise(nt, 3.0, 6, W + 1).outputs['Fac'], r.inputs['Fac'])
    # a century of shoes: flecks where the blue has rubbed through to the clay
    rub = ramp(nt, (0.655, (0, 0, 0, 1)), (0.675, (1, 1, 1, 1))); lk.new(noise(nt, 4.5, 9, W + 12).outputs['Fac'], rub.inputs['Fac'])
    lk.new(mixc(nt, lk, rub.outputs['Color'], r.outputs['Color'], (0.62, 0.56, 0.42, 1)), bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.3; bs.inputs['Coat Weight'].default_value = 1.0; bs.inputs['Coat Roughness'].default_value = 0.08
    lk.new(bump(nt, lk, noise(nt, 1.6, 2, W + 9).outputs['Fac'], 0.3, 0.12), bs.inputs['Coat Normal'])

    gold, nt, lk, bs = mat('gold')
    bs.inputs['Metallic'].default_value = 1.0; bs.inputs['Base Color'].default_value = (1.0, 0.62, 0.16, 1); bs.inputs['Roughness'].default_value = 0.28
    lk.new(bump(nt, lk, noise(nt, 14.0, 5, W + 4).outputs['Fac'], 0.25, 0.03), bs.inputs['Normal'])

    # ---- geometry ----
    tile = rbox('tile', HX, HY, 0, TOP, 0.09)
    if rnd.random() < 0.38:   # a knocked corner
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.24)
        for v in bm.verts: v.co *= 1 + 0.10 * math.sin(17 * v.co.x + 29 * v.co.y + 41 * v.co.z + seed)
        me = bpy.data.meshes.new('chip'); bm.to_mesh(me); bm.free()
        chip = link('chip', me); chip.scale = (1.3, 0.9, 0.8)
        chip.location = (rnd.choice((-1, 1)) * HX, rnd.choice((-1, 1)) * HY, TOP + 0.04); chip.rotation_euler = (0, 0, rnd.random() * 3)
        cut(tile, chip)
    bevel(tile, 0.07, 6)
    gx, gy, gw = HX - 0.15, HY - 0.15, 0.045
    ring = rbox('ring', gx, gy, TOP - 0.06, TOP + 0.2, 0.07); cut(ring, rbox('in', gx - gw, gy - gw, TOP - 0.2, TOP + 0.4, 0.045))
    inlay = ring.copy(); inlay.data = ring.data.copy(); sc.collection.objects.link(inlay)
    for v in inlay.data.vertices: v.co.z = TOP + 0.012 if v.co.z > TOP else TOP - 0.08
    cut(tile, ring); bevel(inlay, 0.012, 3)

    bpy.ops.object.text_add(); t = bpy.context.object
    t.data.body = ch; t.data.font = bpy.data.fonts.load(FONT); t.data.size = 2.35
    t.data.offset = 0.03; t.data.extrude = 0.5; t.data.resolution_u = 24
    bpy.ops.object.convert(target='MESH'); let = bpy.context.object
    bm = bmesh.new(); bm.from_mesh(let.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(let.data); bm.free()
    xs = [v.co.x for v in let.data.vertices]; ys = [v.co.y for v in let.data.vertices]
    k = min(1.75 / (max(ys) - min(ys)), 1.36 / (max(xs) - min(xs))); ky = 1.75 / (max(ys) - min(ys))
    for v in let.data.vertices:
        v.co.x = (v.co.x - (max(xs) + min(xs)) / 2) * k; v.co.y = (v.co.y - (max(ys) + min(ys)) / 2) * ky
        v.co.z = TOP + 0.4 if v.co.z > 0 else TOP - 0.13
    glaze = let.copy(); glaze.data = let.data.copy(); sc.collection.objects.link(glaze)
    for v in glaze.data.vertices: v.co.z = TOP - 0.085 if v.co.z > TOP else TOP - 0.16
    # Triangles first: a face with the ring's hole in it can tear when the letter is cut.
    bm = bmesh.new(); bm.from_mesh(tile.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(tile.data); bm.free()
    cut(tile, let); bevel(tile, 0.016, 3)
    tile.data.materials.append(porc); inlay.data.materials.append(gold); glaze.data.materials.append(cob)
    root = link('root', None)
    for o in (tile, inlay, glaze): o.parent = root
    root.rotation_euler = (math.radians(rnd.uniform(-1.6, 1.6)), math.radians(rnd.uniform(-1.8, 1.8)), 0)

    # ---- light: a warm street lamp, violet night sky, and a paned window in the glaze ----
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.22, 0.17, 0.30, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.55
    def area(loc, size, energy, color):
        l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = energy; l.color = color
        o = link('l', l); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    area((-5, 5.5, 4.0), 1.4, 680, (1.0, 0.90, 0.74))
    area((6, -3, 6), 5, 150, (0.72, 0.66, 1.0))
    glow = bpy.data.materials.new('glow'); glow.use_nodes = True; g = glow.node_tree
    g.nodes.clear(); em = g.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (1.0, 0.95, 0.88, 1); em.inputs['Strength'].default_value = 4.4
    g.links.new(em.outputs[0], g.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    for i in range(2):
        for j in range(3):
            p = rbox('pane', 0.42, 0.46, 0, 0.01, 0.02, 2); p.data.materials.append(glow); p.visible_camera = False
            x, y = -1.25 + i * 0.95, 1.9 + j * 1.05; a = 0.32
            p.location = (x * math.cos(a) - (y - 3) * math.sin(a) - 0.1, x * math.sin(a) + (y - 3) * math.cos(a) + 3, 12); p.rotation_euler = (0, 0, a)
    cam = bpy.data.cameras.new('cam'); co = link('cam', cam); co.location = (0, -1.1, 14)
    co.rotation_euler = (Vector((0, 0, 0.2)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    cam.type = 'PERSP'; cam.sensor_fit = 'VERTICAL'; cam.angle = 2 * math.atan(1.56 / 13.8); sc.camera = co
    bpy.ops.render.render(write_still=True)
    print('TILE', ch, var, flush=True)


os.makedirs(OUT, exist_ok=True)
for ch in CHARS:
    for var in VARIANTS: build(ch, var)
