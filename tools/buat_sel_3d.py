"""Membuat model satu sel prismatik. Jalankan: python tools/buat_sel_3d.py (butuh modul bpy)."""
import bpy, pathlib
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, color, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    return m

body = mat('body', (0.05, 0.5, 0.25), 0.25, 0.28)
cap = mat('cap', (0.03, 0.035, 0.045), 0.3, 0.5)
alu = mat('alu', (0.8, 0.82, 0.85), 1.0, 0.24)
red = mat('pos', (0.7, 0.03, 0.03), 0.2, 0.4)

def finish(o, name, m, bevel):
    o.name = name; o.data.materials.append(m)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mod = o.modifiers.new('b', 'BEVEL'); mod.width = bevel; mod.segments = 3
    return o

def box(name, size, loc, m, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.scale = size
    return finish(o, name, m, bevel)

def cyl(name, r, h, loc, m):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=32, location=loc)
    return finish(bpy.context.object, name, m, 0.015)

# Blender Z ke atas; glTF otomatis mengubahnya jadi Y ke atas
dark = mat('vent', (0.12, 0.13, 0.14), 0.9, 0.45)
box('can', (0.88, 0.53, 1.2), (0, 0, 0.6), alu, 0.09)                # kaleng aluminium
box('body', (0.9, 0.55, 1.06), (0, 0, 0.59), body, 0.095)           # sleeve berwarna
box('top', (0.84, 0.49, 0.05), (0, 0, 1.215), alu, 0.02)            # pelat tutup
box('vent_ring', (0.17, 0.11, 0.02), (0, 0.13, 1.245), dark, 0.008)
for x, ring, n in ((-0.27, cap, 'neg'), (0.27, red, 'pos')):
    cyl('ring_' + n, 0.125, 0.05, (x, 0.13, 1.26), ring)
    cyl('washer_' + n, 0.09, 0.035, (x, 0.13, 1.30), alu)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.055, depth=0.08, vertices=6, location=(x, 0.13, 1.35))
    finish(bpy.context.object, 'bolt_' + n, alu, 0.008)
out = pathlib.Path('public/models/sel.glb').resolve()
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_apply=True)
print(out.stat().st_size)
