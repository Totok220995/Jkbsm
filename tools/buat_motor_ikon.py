"""Model motor listrik generik (ilustrasi) serta render ikon dan splash. Butuh modul bpy."""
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

# ---------- motor (sumbu X = depan) ----------
reset()
body = mat('cat', (0.012, 0.16, 0.33), 0.65, 0.18)
black = mat('hitam', (0.012, 0.012, 0.015), 0.1, 0.55)
gloss = mat('hitam_kilap', (0.01, 0.012, 0.016), 0.3, 0.15)
rubber = mat('ban', (0.006, 0.006, 0.007), 0.0, 0.8)
seat = mat('jok', (0.02, 0.018, 0.017), 0.0, 0.62)
chrome = mat('krom', (0.72, 0.74, 0.77), 1.0, 0.16)
lamp = mat('lampu', (0.8, 0.95, 1.0), 0.0, 0.1, 3.0)
amber = mat('sein', (1.0, 0.3, 0.0), 0.0, 0.2, 1.0)
tail = mat('rem', (0.8, 0.01, 0.01), 0.0, 0.15, 1.5)
batt = mat('baterai', (0.02, 0.8, 0.45), 0.2, 0.3, 0.6)

def mesh(name, verts, faces, m, sub=2):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    if sub:
        mod = o.modifiers.new('s', 'SUBSURF'); mod.levels = mod.render_levels = sub
    return o

def loft(name, sections, m, axis='x', n=16, power=0.7):
    """sections: (posisi, pusat, setengah_tinggi_atau_tebal, setengah_lebar)."""
    def ring(pos, c, h, w):
        out = []
        for i in range(n):
            t = i * math.tau / n; ct, st = math.cos(t), math.sin(t)
            u = math.copysign(abs(ct) ** power, ct) * w; v = math.copysign(abs(st) ** power, st) * h
            out.append((pos, u, c + v) if axis == 'x' else (c + v, u, pos))
        return out
    # ulangi ujung agar tepinya tetap tegas setelah dihaluskan
    def shrink(sec, d, k): return (sec[0] + d, sec[1], sec[2] * k, sec[3] * k)
    d = 0.012 if sections[-1][0] > sections[0][0] else -0.012
    full = [shrink(sections[0], -d, 0.6), sections[0], shrink(sections[0], d, 1)] + sections[1:-1] + \
           [shrink(sections[-1], -d, 1), sections[-1], shrink(sections[-1], d, 0.6)]
    verts = [p for sec in full for p in ring(*sec)]
    faces = [(r*n+i, r*n+(i+1) % n, (r+1)*n+(i+1) % n, (r+1)*n+i) for r in range(len(full)-1) for i in range(n)]
    faces += [tuple(range(n-1, -1, -1)), tuple(range((len(full)-1)*n, len(full)*n))]
    return mesh(name, verts, faces, m)

def fender(name, x, a0, a1, r, width, m, z=0.6):
    steps, verts, faces = 14, [], []
    prof = [(-width, -0.07), (-width*0.7, 0.0), (0, 0.025), (width*0.7, 0.0), (width, -0.07)]
    for i in range(steps + 1):
        a = math.radians(a0 + (a1 - a0) * i / steps)
        for y, dr in prof:
            verts.append((x + (r + dr) * math.cos(a), y, z + (r + dr) * math.sin(a)))
    k = len(prof)
    faces = [(i*k+j, i*k+j+1, (i+1)*k+j+1, (i+1)*k+j) for i in range(steps) for j in range(k-1)]
    o = mesh(name, verts, faces, m, 0)
    o.modifiers.new('t', 'SOLIDIFY').thickness = 0.025
    sub = o.modifiers.new('s', 'SUBSURF'); sub.levels = sub.render_levels = 1
    return o

for x, n in ((-1.22, 'belakang'), (1.3, 'depan')):
    torus('ban_' + n, 0.46, 0.135, (x, 0, 0.6), rubber)
    torus('velg_luar_' + n, 0.335, 0.035, (x, 0, 0.6), gloss)
    torus('lis_' + n, 0.355, 0.009, (x, 0, 0.6), chrome)
    cyl('hub_' + n, 0.11, 0.2, (x, 0, 0.6), gloss, bevel=0.03)
    cyl('as_' + n, 0.04, 0.34, (x, 0, 0.6), chrome)
    for i in range(6):
        for off in (-0.13, 0.13):
            a = i * math.tau / 6
            rod(f'jari_{n}{i}{off}', (x + 0.09*math.cos(a), 0, 0.6 + 0.09*math.sin(a)),
                (x + 0.325*math.cos(a+off), 0, 0.6 + 0.325*math.sin(a+off)), 0.018, gloss)
    cyl('cakram_' + n, 0.21, 0.015, (x, 0.12, 0.6), chrome, bevel=0.003)
    box('kaliper_' + n, (0.1, 0.07, 0.17), (x - 0.19, 0.13, 0.6), tail, 0.025)

for y in (-0.19, 0.19):
    rod('garpu_bawah', (1.3, y, 0.6), (1.16, y*0.95, 1.08), 0.062, gloss)
    rod('garpu_atas', (1.16, y*0.95, 1.08), (0.98, y*0.8, 1.7), 0.042, chrome)
    rod('lengan', (-1.22, y, 0.6), (-0.35, y*0.9, 0.58), 0.065, gloss)
    rod('shock', (-1.25, y*1.15, 0.66), (-1.08, y*1.15, 1.02), 0.032, chrome)
    for i in range(6):
        k = 0.15 + i*0.13
        torus_o = torus('per', 0.055, 0.015, (-1.25 + 0.17*k, y*1.15, 0.66 + 0.36*k), tail)
        torus_o.rotation_euler = (0, math.radians(25), 0)

fender('spakbor_depan', 1.3, 25, 150, 0.66, 0.17, body)
fender('spakbor_belakang', -1.22, 40, 165, 0.66, 0.2, gloss)

# bodi belakang: kulit melengkung meruncing ke ekor
loft('bodi', [(-0.16, 0.88, 0.25, 0.22), (-0.38, 0.98, 0.34, 0.31), (-0.8, 1.11, 0.27, 0.33),
              (-1.22, 1.24, 0.17, 0.27), (-1.58, 1.33, 0.11, 0.17), (-1.8, 1.39, 0.045, 0.08)], body)
# jok dengan lekukan pengendara
loft('jok', [(-0.12, 1.31, 0.05, 0.14), (-0.34, 1.35, 0.085, 0.22), (-0.7, 1.39, 0.085, 0.24),
             (-1.02, 1.48, 0.1, 0.22), (-1.4, 1.51, 0.075, 0.16), (-1.6, 1.51, 0.035, 0.09)], seat, power=0.8)
# dek pijakan dan perut bawah
loft('dek', [(-0.3, 0.6, 0.09, 0.27), (0.1, 0.53, 0.075, 0.29), (0.58, 0.53, 0.075, 0.29),
             (0.86, 0.66, 0.1, 0.24)], body, power=0.55)
loft('karpet', [(-0.12, 0.655, 0.014, 0.2), (0.6, 0.605, 0.014, 0.23)], black, power=0.4)
# tameng depan: disusun dari bawah ke atas (pusat = posisi X)
loft('tameng', [(0.6, 0.86, 0.07, 0.2), (0.85, 0.95, 0.085, 0.31), (1.18, 0.99, 0.11, 0.35),
                (1.45, 0.96, 0.13, 0.28), (1.65, 0.91, 0.1, 0.17)], body, axis='z')
loft('panel_dalam', [(0.66, 0.79, 0.05, 0.17), (1.1, 0.86, 0.07, 0.26), (1.55, 0.84, 0.08, 0.2)], gloss, axis='z')
loft('lis_depan', [(0.82, 1.045, 0.02, 0.05), (1.15, 1.105, 0.02, 0.085), (1.42, 1.09, 0.02, 0.05)], gloss, axis='z')
# kepala setang dengan lampu
loft('kepala', [(0.74, 1.77, 0.07, 0.15), (0.9, 1.79, 0.15, 0.24), (1.05, 1.77, 0.135, 0.2),
                (1.16, 1.74, 0.08, 0.11)], body)
loft('lampu_depan', [(1.11, 1.755, 0.07, 0.13), (1.19, 1.745, 0.05, 0.095)], lamp)
loft('layar', [(0.73, 1.93, 0.012, 0.09), (0.9, 1.95, 0.012, 0.12)], gloss)
loft('lampu_belakang', [(-1.77, 1.385, 0.04, 0.085), (-1.85, 1.4, 0.022, 0.05)], tail)
# kotak baterai menyatu di sisi bodi
for y in (-1, 1):
    o = loft('baterai', [(-0.95, 1.035, 0.035, 0.012), (-0.78, 1.02, 0.085, 0.022), (-0.42, 0.94, 0.095, 0.022),
                         (-0.3, 0.93, 0.04, 0.012)], batt, power=0.5)
    o.location.y = y * 0.325
    rod('standar', (-0.2, y*0.2, 0.5), (-0.34, y*0.34, 0.06), 0.028, gloss)
    rod('stang', (0.9, y*0.18, 1.86), (0.86, y*0.52, 1.93), 0.03, chrome)
    rod('grip', (0.862, y*0.45, 1.92), (0.855, y*0.66, 1.945), 0.048, rubber)
    rod('tuas', (0.95, y*0.43, 1.92), (0.94, y*0.63, 1.935), 0.012, chrome)
    rod('spion_tiang', (0.89, y*0.36, 1.92), (0.82, y*0.52, 2.17), 0.013, gloss)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0.82, y*0.56, 2.2))
    e = bpy.context.object; e.scale = (0.035, 0.11, 0.065); finish(e, 'spion', gloss)
    for x, z in ((1.07, 1.5), (-1.62, 1.29)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(x, y*(0.27 if x > 0 else 0.17), z))
        e = bpy.context.object; e.scale = (0.09, 0.035, 0.035); finish(e, 'sein', amber)
rod('leher', (0.99, 0, 1.55), (0.93, 0, 1.75), 0.08, gloss)
bpy.ops.export_scene.gltf(filepath=str(root / 'models/motor.glb'), export_format='GLB', export_apply=True)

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
