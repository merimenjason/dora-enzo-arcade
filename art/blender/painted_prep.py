# prep.py view.png out.png -> prints bbox (x0 y0 x1 y1 in 0..1); background bled with nearest character colour
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage
im=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
h,w,_=im.shape
corners=np.concatenate([im[:20,:20].reshape(-1,3),im[:20,-20:].reshape(-1,3),im[-20:,:20].reshape(-1,3),im[-20:,-20:].reshape(-1,3)])
bg=np.median(corners,0)
d=np.abs(im-bg).max(2)
m=d>10
m=ndimage.binary_opening(m,iterations=2)
lab,n=ndimage.label(m); sizes=ndimage.sum(m,lab,range(1,n+1)); m=lab==(1+int(np.argmax(sizes)))
m=ndimage.binary_fill_holes(m)
ys,xs=np.where(m)
# shrink mask a little so the anti-aliased grey edge is not used, then bleed inward colours out
core=ndimage.binary_erosion(m,iterations=3)
idx=ndimage.distance_transform_edt(~core,return_distances=False,return_indices=True)
out=im[idx[0],idx[1]]
Image.fromarray(out.astype(np.uint8)).save(sys.argv[2])
y0,y1=ys.min(),ys.max()+1
r0=int(y1-(y1-y0)*0.68); r1=int(y1-(y1-y0)*0.60)
L=[];R=[]
for r in range(r0,r1):
  c=np.where(m[r])[0]
  if len(c): L.append(c.min()); R.append(c.max()+1)
print(json.dumps([xs.min()/w,y0/h,(xs.max()+1)/w,y1/h,float(np.median(L))/w,float(np.median(R))/w]))
