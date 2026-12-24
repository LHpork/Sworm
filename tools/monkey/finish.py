# From painted dots to pictures: colour, normals (with roughness in blue's place left alone), roughness. finish.py [paint0|paint1]
import sys, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; from PIL import Image
from scipy.ndimage import distance_transform_edt
o=OUT; w=sys.argv[1] if len(sys.argv)>1 else 'paint0'; q=np.load(o+w+'.npz'); r=np.load(o+'raster2048.npz'); m=r['tri']>=0; S=m.shape[0]
def grid(v,fill=0): g=np.full((S,S,*v.shape[1:]),fill,np.float32); g[m]=v; return g
idx=distance_transform_edt(~m,return_distances=False,return_indices=True); full=lambda g: g[idx[0],idx[1]]
col=full(grid(q['col'])); H=full(grid(q['hgt'])); D=full(grid(q['dens'],1)); R=full(grid(q['rough']))
gx=np.zeros_like(H); gy=np.zeros_like(H); gx[:,1:-1]=(H[:,2:]-H[:,:-2])/2; gy[1:-1]=(H[2:]-H[:-2])/2; far=~m; edge=np.zeros_like(m)
isl=r['tri']
nx=-gx*D; ny=gy*D; k=1/np.sqrt(1+nx*nx+ny*ny); n=np.stack([nx*k,ny*k,k],2)
Image.fromarray((np.clip(col,0,1)*255+.5).astype(np.uint8)).save(o+'t_col.png'); Image.fromarray((np.clip(n*.5+.5,0,1)*255+.5).astype(np.uint8)).save(o+'t_nrm.png'); Image.fromarray((np.clip(R,0,1)*255+.5).astype(np.uint8)).save(o+'t_rgh.png'); print('slopes',np.percentile(np.hypot(nx,ny)[m],[50,90,99]))
