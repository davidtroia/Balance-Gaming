# Blender (Cycles) render of a card royal as a pressed New Orleans street tile:
# a glazed ceramic tile with the letter stamped into it and pooled with cobalt
# glaze, in a band of colored glaze tiles inside a raised gold rim like a
# doubloon's. Each tile wears differently: a chipped corner, a hairline crack,
# grime in the low side, rubbed gold on the rim.
# Needs Blender 4.2 (free). For SYM in Q, J, T:
#   blender -b -P royal_tile.py -- SYM /tmp/royals/raw-SYM.png 640 48
# then python3 compose.py /tmp/royals writes the game tiles.
import bpy, bmesh, sys, os, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SYM, OUT = argv[0], argv[1]
PX = int(argv[2]) if len(argv) > 2 else 768
SAMPLES = int(argv[3]) if len(argv) > 3 else 96
HERE = os.path.dirname(os.path.abspath(__file__))
SPEC = {
    'Q': dict(text='Q', band=(0.20, 0.03, 0.55), chip=(1, 1), grime=0.45, tilt=-0.07, seed=3),
    'J': dict(text='J', band=(0.02, 0.30, 0.08), chip=(1, -1), grime=0.7, tilt=0.07, seed=7),
    'T': dict(text='10', band=(0.75, 0.42, 0.04), chip=(-1, 1), grime=0.55, tilt=-0.05, seed=11),
}[SYM]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = PX
sc.render.film_transparent = True
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.05
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = OUT

def obj(name, me):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o

def rbox(name, hx, hy, z0, z1, r, seg=10):
    """Rounded-corner slab from z0 to z1."""
    bm = bmesh.new()
    pts = []
    for cx, cy, a0 in [(hx - r, hy - r, 0), (-hx + r, hy - r, 90), (-hx + r, -hy + r, 180), (hx - r, -hy + r, 270)]:
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    top = [bm.verts.new((x, y, z1)) for x, y in pts]
    bm.faces.new(top); bm.faces.new(list(reversed(bot)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return obj(name, me)

def boolean(target, cutter, op='DIFFERENCE'):
    m = target.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.object = cutter; m.solver = 'EXACT'; m.use_self = True
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cutter)

def bevel(o, w, seg=4, limit=True):
    m = o.modifiers.new('bv', 'BEVEL'); m.width = w; m.segments = seg
    m.limit_method = 'ANGLE' if limit else 'NONE'; m.angle_limit = math.radians(40)
    m.harden_normals = False
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)

def smooth(o):
    for p in o.data.polygons: p.use_smooth = True

# ---------------- materials ----------------
def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']

def noise(nt, scale, detail=6, rough=0.6, w=0.0):
    n = nt.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    n.inputs[1].default_value = w
    return n

def ramp(nt, stops):
    r = nt.new('ShaderNodeValToRGB'); el = r.color_ramp.elements
    el[0].position, el[0].color = stops[0]; el[1].position, el[1].color = stops[1]
    for p, c in stops[2:]:
        e = el.new(p); e.color = c
    return r

def bump(nt, lk, height_socket, strength, dist=0.02, normal=None):
    b = nt.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    lk.new(height_socket, b.inputs['Height'])
    if normal is not None: lk.new(normal, b.inputs['Normal'])
    return b

def edge_bevel(nt, radius):
    b = nt.new('ShaderNodeBevel'); b.inputs['Radius'].default_value = radius; b.samples = 8
    return b

W = SPEC['seed'] * 1.37

# Cream ceramic glaze: mottled, pitted, grime in the low side and in the stamp
m_cream, nt, lk, bs = mat('cream')
n1 = noise(nt, 3.0, 8, 0.65, W)
r1 = ramp(nt, [(0.32, (0.66, 0.53, 0.31, 1)), (0.62, (0.95, 0.86, 0.64, 1))])
lk.new(n1.outputs['Fac'], r1.inputs['Fac'])
tc = nt.new('ShaderNodeTexCoord')
sep = nt.new('ShaderNodeSeparateXYZ'); lk.new(tc.outputs['Object'], sep.inputs['Vector'])
gr = nt.new('ShaderNodeMapRange'); gr.inputs['From Min'].default_value = 0.1; gr.inputs['From Max'].default_value = -1.6
lk.new(sep.outputs['Y'], gr.inputs['Value'])
n2 = noise(nt, 6.0, 6, 0.7, W + 3)
gm = nt.new('ShaderNodeMath'); gm.operation = 'MULTIPLY'; lk.new(gr.outputs['Result'], gm.inputs[0]); lk.new(n2.outputs['Fac'], gm.inputs[1])
gm2 = nt.new('ShaderNodeMath'); gm2.operation = 'MULTIPLY'; gm2.inputs[1].default_value = SPEC['grime'] * 2.4; lk.new(gm.outputs[0], gm2.inputs[0])
ao = nt.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.12; ao.samples = 8
aoinv = nt.new('ShaderNodeMath'); aoinv.operation = 'SUBTRACT'; aoinv.inputs[0].default_value = 1.0; lk.new(ao.outputs['AO'], aoinv.inputs[1])
gsum = nt.new('ShaderNodeMath'); gsum.operation = 'ADD'; gsum.use_clamp = True; lk.new(gm2.outputs[0], gsum.inputs[0]); lk.new(aoinv.outputs[0], gsum.inputs[1])
mix = nt.new('ShaderNodeMix'); mix.data_type = 'RGBA'
lk.new(gsum.outputs[0], mix.inputs['Factor']); lk.new(r1.outputs['Color'], mix.inputs[6]); mix.inputs[7].default_value = (0.32, 0.25, 0.14, 1)
# hairline crack from a drawn map, mapped over the tile face
img = nt.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(os.path.join(HERE, f'crack-{SYM}.png')); img.image.colorspace_settings.name = 'Non-Color'
mp = nt.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (0.5, 0.5, 0); mp.inputs['Scale'].default_value = (1 / 3.2, 1 / 3.2, 1)
lk.new(tc.outputs['Object'], mp.inputs['Vector']); lk.new(mp.outputs['Vector'], img.inputs['Vector'])
mix2 = nt.new('ShaderNodeMix'); mix2.data_type = 'RGBA'
inv = nt.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; lk.new(img.outputs['Color'], inv.inputs[1])
lk.new(inv.outputs[0], mix2.inputs['Factor']); lk.new(mix.outputs[2], mix2.inputs[6]); mix2.inputs[7].default_value = (0.12, 0.09, 0.05, 1)
lk.new(mix2.outputs[2], bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = 0.38
bs.inputs['Coat Weight'].default_value = 0.6; bs.inputs['Coat Roughness'].default_value = 0.18
n3 = noise(nt, 40.0, 4, 0.6, W + 7)
bv = edge_bevel(nt, 0.03)
b1 = bump(nt, lk, n3.outputs['Fac'], 0.12, 0.01, bv.outputs['Normal'])
cb = bump(nt, lk, img.outputs['Color'], 0.6, 0.01, b1.outputs['Normal'])
lk.new(cb.outputs['Normal'], bs.inputs['Normal'])

# Cobalt glaze pooled in the stamped letter
m_cob, nt, lk, bs = mat('cobalt')
n1 = noise(nt, 5.0, 6, 0.6, W + 1)
r1 = ramp(nt, [(0.3, (0.012, 0.035, 0.24, 1)), (0.7, (0.03, 0.085, 0.42, 1))])
lk.new(n1.outputs['Fac'], r1.inputs['Fac']); lk.new(r1.outputs['Color'], bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = 0.4; bs.inputs['Coat Weight'].default_value = 0.35; bs.inputs['Coat Roughness'].default_value = 0.3
n4 = noise(nt, 18.0, 3, 0.5, W + 9)
lk.new(bump(nt, lk, n4.outputs['Fac'], 0.2, 0.01).outputs['Normal'], bs.inputs['Normal'])

# Colored band tiles with grout lines
m_band, nt, lk, bs = mat('band')
br = nt.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 0.62; br.inputs['Mortar Size'].default_value = 0.018
br.offset = 0.0; br.inputs['Brick Width'].default_value = 0.5; br.inputs['Row Height'].default_value = 0.5
tc = nt.new('ShaderNodeTexCoord'); lk.new(tc.outputs['Object'], br.inputs['Vector'])
n1 = noise(nt, 4.0, 6, 0.6, W + 2)
c = SPEC['band']
r1 = ramp(nt, [(0.3, (c[0] * 0.55, c[1] * 0.55, c[2] * 0.55, 1)), (0.75, (min(1, c[0] * 1.3), min(1, c[1] * 1.3), min(1, c[2] * 1.3), 1))])
lk.new(n1.outputs['Fac'], r1.inputs['Fac'])
mix = nt.new('ShaderNodeMix'); mix.data_type = 'RGBA'
lk.new(br.outputs['Fac'], mix.inputs['Factor']); lk.new(r1.outputs['Color'], mix.inputs[6]); mix.inputs[7].default_value = (0.08, 0.06, 0.07, 1)
# Brick: Fac is 1 on mortar
lk.new(mix.outputs[2], bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = 0.3; bs.inputs['Coat Weight'].default_value = 0.35; bs.inputs['Coat Roughness'].default_value = 0.35
bmp = bump(nt, lk, br.outputs['Fac'], 0.5, 0.02, edge_bevel(nt, 0.02).outputs['Normal'])
lk.new(bmp.outputs['Normal'], bs.inputs['Normal'])

# Gold rim: satin, rubbed brighter on the high edges, darker in the low spots
m_gold, nt, lk, bs = mat('gold')
bs.inputs['Metallic'].default_value = 1.0
n1 = noise(nt, 7.0, 8, 0.6, W + 4)
r1 = ramp(nt, [(0.3, (0.80, 0.46, 0.08, 1)), (0.7, (1.0, 0.72, 0.25, 1))])
lk.new(n1.outputs['Fac'], r1.inputs['Fac'])
ao = nt.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.05
mix = nt.new('ShaderNodeMix'); mix.data_type = 'RGBA'
lk.new(ao.outputs['AO'], mix.inputs['Factor']); mix.inputs[6].default_value = (0.25, 0.13, 0.03, 1); lk.new(r1.outputs['Color'], mix.inputs[7])
lk.new(mix.outputs[2], bs.inputs['Base Color'])
rr = nt.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = 0.22; rr.inputs['To Max'].default_value = 0.42
lk.new(n1.outputs['Fac'], rr.inputs['Value']); lk.new(rr.outputs['Result'], bs.inputs['Roughness'])
n5 = noise(nt, 30.0, 6, 0.65, W + 5)
lk.new(bump(nt, lk, n5.outputs['Fac'], 0.15, 0.01, edge_bevel(nt, 0.04).outputs['Normal']).outputs['Normal'], bs.inputs['Normal'])

m_mortar, nt, lk, bs = mat('mortar')
n1 = noise(nt, 25.0, 8, 0.7, W + 6)
r1 = ramp(nt, [(0.3, (0.32, 0.30, 0.27, 1)), (0.7, (0.55, 0.52, 0.47, 1))])
lk.new(n1.outputs['Fac'], r1.inputs['Fac']); lk.new(r1.outputs['Color'], bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = 0.95
lk.new(bump(nt, lk, n1.outputs['Fac'], 0.6, 0.03).outputs['Normal'], bs.inputs['Normal'])

# ---------------- geometry ----------------
# gold rim (raised ring) on a gold back plate
rim = rbox('rim', 2.34, 2.34, 0, 0.46, 0.6, 12)
boolean(rim, rbox('cut', 1.98, 1.98, 0.12, 1, 0.34, 12))
bevel(rim, 0.13, 8); smooth(rim); rim.data.materials.append(m_gold)
# colored band
band = rbox('band', 2.0, 2.0, 0.12, 0.3, 0.34, 12)
boolean(band, rbox('cut', 1.66, 1.66, 0.2, 1, 0.12, 8))
bevel(band, 0.02, 3); band.data.materials.append(m_band)
# mortar bed under the street tile
bed = rbox('bed', 1.66, 1.66, 0.12, 0.26, 0.12, 8); bed.data.materials.append(m_mortar)

# the street tile, with a corner knocked off
TS = 1.6
tile = rbox('tile', TS, TS, 0.26, 0.48, 0.1, 8)
cx, cy = SPEC['chip']
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.34)
for v in bm.verts:
    v.co.x *= 1.25; v.co.z *= 0.9
    v.co *= 1 + 0.12 * math.sin(17 * v.co.x + 29 * v.co.y + 41 * v.co.z + SPEC['seed'])
me = bpy.data.meshes.new('chip'); bm.to_mesh(me); bm.free()
chip = obj('chip', me); chip.location = (cx * (TS - 0.02), cy * (TS - 0.02), 0.5); chip.rotation_euler = (0.3, 0.2, 0.7 * cx * cy)
boolean(tile, chip)
bevel(tile, 0.025, 3)

# the stamp: letter cut into the tile, then cobalt glaze pooled in the bottom
bpy.ops.object.text_add()
txt = bpy.context.object
txt.data.body = SPEC['text']
txt.data.font = bpy.data.fonts.load(os.path.join(HERE, 'MayhemStreet.ttf'))
txt.data.size = 2.9 if len(SPEC['text']) == 1 else 2.6
txt.data.align_x = 'CENTER'; txt.data.align_y = 'CENTER'
txt.data.offset = 0.045; txt.data.extrude = 0.5; txt.data.resolution_u = 24
if len(SPEC['text']) == 2: txt.data.space_character = 0.95
bpy.ops.object.convert(target='MESH')
let = bpy.context.object
# weld the caps to the sides and face normals outward, or the cut fails
bm = bmesh.new(); bm.from_mesh(let.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
print('OPEN EDGES', sum(1 for e in bm.edges if not e.is_manifold))
bm.to_mesh(let.data); bm.free()
# centre the glyph on the tile by its real bounds
bb = [let.matrix_world @ Vector(v) for v in let.bound_box]
mx = (min(v.x for v in bb) + max(v.x for v in bb)) / 2; my = (min(v.y for v in bb) + max(v.y for v in bb)) / 2
let.location.x -= mx; let.location.y -= my
let.location.z = 0.48 - 0.15 + 0.5  # extrude is symmetric (+-0.5): bottom at 0.33
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
glaze = let.copy(); glaze.data = let.data.copy(); sc.collection.objects.link(glaze)
boolean(tile, let)
bevel(tile, 0.018, 3)
tile.data.materials.append(m_cream)
# cobalt: the same glyph, slightly shrunk into the recess, top just under the floor+0.05
for v in glaze.data.vertices:
    v.co.z = 0.33 + (0.03 if v.co.z > 0.8 else -0.02)
glaze.data.materials.append(m_cob)

root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
for o in (rim, band, bed, tile, glaze): o.parent = root
root.rotation_euler = (math.radians(-6), SPEC['tilt'] * 1.6, SPEC['tilt'] * 0.4)

# ---------------- light + camera ----------------
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.06, 0.03, 0.09, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
def area(name, loc, size, energy, color, rot_to=(0, 0, 0)):
    l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = energy; l.color = color
    o = obj(name, l); o.location = loc
    d = Vector(rot_to) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o
area('key', (-5, 6, 8), 3, 1000, (1.0, 0.93, 0.82))
area('fill', (6, -2, 7), 6, 220, (0.9, 0.9, 1.0))
area('rimP', (4, 5, -1), 3, 300, (0.75, 0.55, 1.0))
cam = bpy.data.cameras.new('cam'); cam.lens = 85
co = obj('cam', cam); co.location = (0, -1.0, 14.2)
co.rotation_euler = (Vector((0, 0, 0.2)) - co.location).to_track_quat('-Z', 'Y').to_euler()
sc.camera = co
bpy.ops.render.render(write_still=True)
