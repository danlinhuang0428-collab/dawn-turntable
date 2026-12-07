# 珍珠白光泽渲染，用来检查曲面高光是否连续
# 用法：Blender -b -P bl_render.py -- /abs/in.stl /abs/out_prefix
import bpy, sys, math, mathutils, os
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
CAMD = float(os.environ.get('CAMD', '330'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.stl_import(filepath=src)
ob = bpy.context.selected_objects[0]
bpy.context.view_layer.objects.active = ob
bpy.ops.object.shade_smooth()


def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b is None:
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        o = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None) or nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(b.outputs[0], o.inputs[0])
    return m, b


m, b = mat('pearl')
b.inputs['Base Color'].default_value = (0.93, 0.92, 0.89, 1)
b.inputs['Roughness'].default_value = 0.18
b.inputs['Coat Weight'].default_value = 0.6
b.inputs['Coat Roughness'].default_value = 0.08
ob.data.materials.append(m)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1100, 800
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None)
if bg is None:
    bg = w.node_tree.nodes.new('ShaderNodeBackground'); o = w.node_tree.nodes.new('ShaderNodeOutputWorld')
    w.node_tree.links.new(bg.outputs[0], o.inputs[0])
bg.inputs[1].default_value = 0.35


def area(loc, size, power, rot):
    bpy.ops.object.light_add(type='AREA', location=loc); L = bpy.context.object
    L.data.shape = 'RECTANGLE'; L.data.size = size[0]; L.data.size_y = size[1]; L.data.energy = power
    L.rotation_euler = rot


area((0, -120, 90), (200, 20), 25000, (math.radians(55), 0, 0))
area((150, 40, 40), (20, 200), 15000, (0, math.radians(70), math.radians(10)))
area((-150, 60, 60), (20, 200), 9000, (0, math.radians(-60), 0))
bpy.ops.mesh.primitive_plane_add(size=1000, location=(0, 0, -0.01))
pl = bpy.context.object; pm, pb = mat('floor')
pb.inputs['Base Color'].default_value = (0.55, 0.57, 0.62, 1); pb.inputs['Roughness'].default_value = 0.6
pl.data.materials.append(pm)
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam; cam.data.lens = 85
views = {'front': (0, -1, 3.2), 'side': (1.0, -1.15, 0.45), 'side2': (-1.2, -0.6, 0.5), 'low': (0.3, -1.3, 0.12)}
for name, d in views.items():
    v = mathutils.Vector(d).normalized() * CAMD
    cam.location = v + mathutils.Vector((0, 0, 10))
    cam.rotation_euler = (mathutils.Vector((0, 0, 8)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}_{name}.png'
    bpy.ops.render.render(write_still=True)
