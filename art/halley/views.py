# blender -b -P views.py -- <name>   the fitted figure in grey from four sides, 1024 px, 2.0 units across, for painting over and projecting back
import bpy,sys,math,mathutils,os
n=sys.argv[-1]; D=os.path.dirname(os.path.abspath(__file__))+'/'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=D+f'rig/{n}.glb'); S=bpy.context.scene
for o in bpy.data.objects:
  if o.type=='MESH' and o.name.startswith('Icosphere'): o.hide_render=True
S.render.engine=[e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items if 'EEVEE' in e.identifier][0]
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); W.node_tree.nodes['Background'].inputs[1].default_value=.55; S.view_settings.view_transform='Standard'
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=2.0
l=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); l.data.energy=1.6; l.parent=cam; l.rotation_euler=(-.7,.5,0); S.collection.objects.link(l)
S.render.resolution_x=S.render.resolution_y=1024; S.render.film_transparent=False
for k,a in (('front',0),('back',180),('left',90),('right',-90)):
  r=math.radians(a); cam.location=(math.sin(r)*8,-math.cos(r)*8,0); cam.rotation_euler=(math.pi/2,0,r); S.render.filepath=D+f'colour/{n}-{k}-grey.png'; bpy.ops.render.render(write_still=True)
