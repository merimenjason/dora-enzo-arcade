# blender -b -P wrap.py -- <name> [size]   four coloured sides -> one texture on the fitted figure -> rig/<name>-c.glb
import bpy,sys,os,math,numpy as np,mathutils
from mathutils.bvhtree import BVHTree
a=sys.argv[sys.argv.index('--')+1:]; n=a[0]; R=int(a[1]) if len(a)>1 else 1024; TH=float(a[2]) if len(a)>2 else .03; D=os.path.dirname(os.path.abspath(__file__))+'/'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=D+f'rig/{n}.glb')
o=[o for o in bpy.data.objects if o.type=='MESH' and o.vertex_groups][0]; me=o.data
bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
me.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
MW=np.array(o.matrix_world); P=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3)@MW[:3,:3].T+MW[:3,3]
N=np.empty(len(me.vertices)*3); me.vertices.foreach_get('normal',N); N=N.reshape(-1,3)@MW[:3,:3].T; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
me.calc_loop_triangles(); L=len(me.loop_triangles); tv=np.empty(L*3,int); me.loop_triangles.foreach_get('vertices',tv); tv=tv.reshape(-1,3); tl=np.empty(L*3,int); me.loop_triangles.foreach_get('loops',tl); tl=tl.reshape(-1,3)
uv=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)*R
bvh=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(int(i) for i in t) for t in tv])
pos=np.zeros((R,R,3)); nor=np.zeros((R,R,3)); hit=np.zeros((R,R),bool)
for t in range(L):
  q=uv[tl[t]]; x0,y0=np.floor(q.min(0)-1).astype(int); x1,y1=np.ceil(q.max(0)+1).astype(int); x0=max(x0,0);y0=max(y0,0);x1=min(x1,R-1);y1=min(y1,R-1)
  X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
  if abs(d)<1e-9: continue
  u=((q[1,1]-q[2,1])*(X-q[2,0])+(q[2,0]-q[1,0])*(Y-q[2,1]))/d; v=((q[2,1]-q[0,1])*(X-q[2,0])+(q[0,0]-q[2,0])*(Y-q[2,1]))/d; w=1-u-v
  k=(u>-.02)&(v>-.02)&(w>-.02); yy,xx=Y[k].astype(int),X[k].astype(int); b=np.stack([u[k],v[k],w[k]],1)
  pos[yy,xx]=b@P[tv[t]]; nor[yy,xx]=b@N[tv[t]]; hit[yy,xx]=True
yy,xx=np.nonzero(hit); p=pos[yy,xx]; m=nor[yy,xx]; m/=np.linalg.norm(m,axis=1,keepdims=True)+1e-9
def img(f):
  i=bpy.data.images.load(f); i.colorspace_settings.name='Non-Color'; w,h=i.size; q=np.empty(w*h*4,np.float32); i.pixels.foreach_get(q); return q.reshape(h,w,4)[...,:3]
acc=np.zeros((len(p),3)); wt=np.zeros(len(p)); ref=None; back=np.zeros((len(p),3)); bw=np.full(len(p),-9.)
for k,an,g in (('front',0,1.6),('back',180,1.4),('left',90,1),('right',-90,1)):
  r=math.radians(an); d=np.array([math.sin(r),-math.cos(r),0]); rt=np.array([math.cos(r),math.sin(r),0]); I=img(D+f'colour/{n}-{k}.png'); H,W=I.shape[:2]
  sx=((p@rt)/2+.5)*W; sy=(p[:,2]/2+.5)*H; ix=np.clip(sx.astype(int),0,W-1); iy=np.clip(sy.astype(int),0,H-1); C=I[iy,ix]
  paper=I.min(-1)>.955; out=np.zeros((H,W),bool); out[0]=out[-1]=True; out[:,0]=out[:,-1]=True; out&=paper
  while True:   # the paper, from the edges inwards
    q=out.copy(); q[1:]|=out[:-1]; q[:-1]|=out[1:]; q[:,1:]|=q[:,:-1]; q[:,:-1]|=q[:,1:]; q&=paper
    if q.sum()==out.sum(): break
    out=q
  for _ in range(3): q=out.copy(); q[1:]|=out[:-1]; q[:-1]|=out[1:]; q[:,1:]|=out[:,:-1]; q[:,:-1]|=out[:,1:]; out=q
  good=~out[iy,ix]
  fig=I.min(-1)<.965; med=np.median(I[fig&(I[...,0]-I[...,1]<.2)],0)   # the plain fur of this side, brought to the front's
  if ref is None: ref=med
  gain=ref/med; gain=gain if abs(gain-1).max()<.12 else np.ones(3); C=np.clip(C*gain,0,1); f=m@d; ok=C.min(-1)<.985
  s=f>.05; ids=np.nonzero(s)[0]; vis=np.zeros(len(p),bool); dv=mathutils.Vector(d)
  for i in ids:
    h=bvh.ray_cast(mathutils.Vector(p[i]+m[i]*.008+d*TH),dv,9); vis[i]=h[0] is None
  w=np.where(vis&good,np.clip(f,0,1)**4*g,0); acc+=C*w[:,None]; wt+=w
  bt=(f>bw)&good; back[bt]=C[bt]; bw[bt]=f[bt]
  print(k,'seen',round(vis.mean(),3),'fur',np.round(med,3))
c=np.where((wt>.002)[:,None],acc/np.maximum(wt,1e-6)[:,None],back)
none=wt<=.002; print('unseen texels',round(none.mean(),4))
if none.any():   # hidden places take the colour of the nearest seen skin
  from mathutils.kdtree import KDTree
  sd=np.nonzero(~none)[0][::5]; kd=KDTree(len(sd))
  for j,i in enumerate(sd): kd.insert(p[i],j)
  kd.balance()
  for i in np.nonzero(none)[0]:
    g=kd.find_n(p[i],24); q=min(g,key=lambda h:h[2]+.12*(1-float(m[sd[h[1]]]@m[i]))); c[i]=c[sd[q[1]]]
T=np.zeros((R,R,3),np.float32); T[yy,xx]=c; F=hit.copy()
for _ in range(6):   # bleed past the seams
  for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
    q=np.roll(F,(dy,dx),(0,1))&~F; T[q]=np.roll(T,(dy,dx),(0,1))[q]; F|=q
im=bpy.data.images.new(n+'-skin',R,R); A=np.ones((R,R,4),np.float32); A[...,:3]=np.clip(T,0,1); im.pixels.foreach_set(A.ravel()); im.filepath_raw=D+f'colour/{n}-skin.png'; im.file_format='PNG'; im.save(); im=bpy.data.images.load(D+f'colour/{n}-skin.png')
mt=bpy.data.materials.new('painted'); mt.use_nodes=True; nt=mt.node_tree; tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=im; bs=nt.nodes['Principled BSDF']; nt.links.new(tx.outputs[0],bs.inputs['Base Color']); bs.inputs['Roughness'].default_value=.6; me.materials.clear(); me.materials.append(mt)
bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in bpy.data.objects if q==o or q.type=='ARMATURE']
bpy.ops.export_scene.gltf(filepath=D+f'rig/{n}-c.glb',export_format='GLB',use_selection=True,export_animations=False,export_image_format='WEBP',export_image_quality=85); print('SIZE',os.path.getsize(D+f'rig/{n}-c.glb'))
