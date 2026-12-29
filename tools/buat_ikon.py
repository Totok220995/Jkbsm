"""Render ikon dan splash. Butuh modul bpy."""
import bpy, math, pathlib
from mathutils import Vector
root = pathlib.Path('public').resolve()

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, color, metal=0.2, rough=0.35, glow=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if glow:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = glow
    return m

def finish(o, name, m, bevel=0.0):
    o.name = name; o.data.materials.append(m)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel:
        mod = o.modifiers.new('b', 'BEVEL'); mod.width = bevel; mod.segments = 4
    for p in o.data.polygons: p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(40))
    return o

def box(name, size, loc, m, bevel=0.08, tilt=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(0, tilt, 0))
    o = bpy.context.object; o.scale = size
    return finish(o, name, m, bevel)

def cyl(name, r, h, loc, m, rot=(math.pi/2, 0, 0), bevel=0.02):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=40, location=loc, rotation=rot)
    return finish(bpy.context.object, name, m, bevel)

def torus(name, R, r, loc, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=48, minor_segments=14,
                                     location=loc, rotation=(math.pi/2, 0, 0))
    return finish(bpy.context.object, name, m)

def rod(name, a, b, r, m):
    a, b = Vector(a), Vector(b); d = b - a
    return cyl(name, r, d.length, (a + b) / 2, m, d.to_track_quat('Z', 'Y').to_euler(), 0.01)

# ---------- ikon dan splash ----------
def light(loc, energy, size, color=(1, 1, 1)):
    d = bpy.data.lights.new('l', 'AREA'); d.energy, d.size, d.color = energy, size, color
    o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def render(path, px, scale):
    reset(); s = bpy.context.scene
    green = mat('g', (0.01, 0.45, 0.24), 0.45, 0.2); alu = mat('a', (0.75, 0.77, 0.8), 1.0, 0.22)
    gold = mat('y', (1.0, 0.55, 0.02), 0.6, 0.25, 0.5)
    box('can', (1.3, 0.8, 1.9), (0, 0, 0), green, 0.16)
    box('tutup', (1.22, 0.74, 0.12), (0, 0, 0.98), alu, 0.04)
    for x in (-0.35, 0.35): cyl('t', 0.14, 0.22, (x, 0, 1.13), alu, (0, 0, 0))
    pts = [(0.14, 0.68), (-0.4, -0.1), (-0.04, -0.1), (-0.16, -0.7), (0.4, 0.14), (0.04, 0.14)]
    n = len(pts)
    verts = [(x, y, z) for y in (-0.5, -0.4) for x, z in pts]
    faces = [list(range(n)), list(range(2*n-1, n-1, -1))] + [[i, i+n, (i+1) % n + n, (i+1) % n] for i in range(n)]
    me = bpy.data.meshes.new('petir'); me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new('petir', me); s.collection.objects.link(o); me.materials.append(gold)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = scale
    c = bpy.data.objects.new('c', cam); s.collection.objects.link(c); s.camera = c
    c.location = (2.2, -6, 1.9); c.rotation_euler = (Vector((0, 0, 0.1)) - c.location).to_track_quat('-Z', 'Y').to_euler()
    light((-3, -4, 4), 320, 3); light((4, -2, 1), 160, 2, (0.3, 0.7, 1)); light((0, 2, 4), 200, 3)
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.0022, 0.0027, 0.0044, 1)
    s.view_settings.view_transform = 'Standard'
    s.render.engine = 'CYCLES'; s.cycles.samples = 64; s.cycles.use_denoising = False
    s.render.resolution_x = s.render.resolution_y = px
    s.render.filepath = str(path); bpy.ops.render.render(write_still=True)

render(root / 'pwa-512x512.png', 512, 3.2)
render(root / 'pwa-192x192.png', 192, 3.2)
render(root / 'apple-touch-icon.png', 180, 3.2)
render(root / 'pwa-maskable-512x512.png', 512, 4.3)
render(root / 'splash.png', 1024, 7.5)
