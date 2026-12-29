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

body = mat('body', (0.05, 0.5, 0.25), 0.2, 0.4)
cap = mat('cap', (0.03, 0.035, 0.045), 0.3, 0.5)
alu = mat('alu', (0.75, 0.77, 0.8), 0.8, 0.3)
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
box('body', (0.9, 0.55, 1.2), (0, 0, 0.6), body, 0.08)
box('cap', (0.86, 0.51, 0.08), (0, 0, 1.23), cap, 0.02)
for x, ring, n in ((-0.27, cap, 'neg'), (0.27, red, 'pos')):
    cyl('ring_' + n, 0.12, 0.05, (x, 0.14, 1.29), ring)
    cyl('term_' + n, 0.08, 0.09, (x, 0.14, 1.33), alu)
out = pathlib.Path('public/models/sel.glb').resolve()
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_apply=True)
print(out.stat().st_size)
