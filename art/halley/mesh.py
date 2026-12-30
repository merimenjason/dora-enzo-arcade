# mesh.py <name> [space] [endpoint]   painting -> mesh with a public picture-to-3D Space
import sys,shutil,os,time,traceback
from gradio_client import Client,handle_file
n=sys.argv[1]; sp=sys.argv[2] if len(sys.argv)>2 else 'tencent/Hunyuan3D-2.1'; ep=sys.argv[3] if len(sys.argv)>3 else '/generation_all'
D=os.path.dirname(os.path.abspath(__file__))+'/'; os.makedirs(D+'mesh',exist_ok=True); t=time.time()
try:
  c=Client(sp,verbose=False)
  r=c.predict(image=handle_file(D+f'paint/{n}.jpg'),steps=30,guidance_scale=5.0,seed=1234,octree_resolution=256,check_box_rembg=True,num_chunks=8000,randomize_seed=False,api_name=ep)
  tag='21' if '2.1' in sp else '20'
  for i,x in enumerate(r):
    f=x.get('value') if isinstance(x,dict) else x
    if isinstance(f,str) and os.path.exists(f) and f.split('.')[-1] in('glb','obj'):
      o=D+f'mesh/{n}-{tag}-{ep.strip("/")[:5]}-{i}.{f.split(".")[-1]}'; shutil.copy(f,o); print('saved',o,os.path.getsize(o))
  print('stats',[x for x in r if isinstance(x,dict) and 'number_of_faces' in str(x)][:1])
except Exception as e: print('FAILED',n,sp,str(e)[:400])
print(n,round(time.time()-t),'s')
