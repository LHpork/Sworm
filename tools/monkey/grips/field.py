# How far any point is from a weapon, minus inside it: a little box of numbers round the place where the hand goes.
import sys, numpy as np
import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; from here import *; import arsenal
from scipy import ndimage as nd
STEP=.0012
def merge(ids,src=None):
    src=src or arsenal.load(); P=[];T=[];n=0
    for i in ids: p,t=src[i]; P.append(p); T.append(t+n); n+=len(p)
    return np.concatenate(P),np.concatenate(T)
def sample(p,t,step):
    """points all over the triangles, no further than step apart"""
    a,b,c=p[t[:,0]],p[t[:,1]],p[t[:,2]]; L=np.max([np.linalg.norm(a-b,axis=1),np.linalg.norm(b-c,axis=1),np.linalg.norm(c-a,axis=1)],0); n=np.maximum(1,np.ceil(L/step).astype(int)); out=[p]
    for k in np.unique(n):
        m=n==k; i,j=np.meshgrid(np.arange(k+1),np.arange(k+1),indexing='ij'); ok=i+j<=k; u=(i[ok]/k)[None,:,None]; v=(j[ok]/k)[None,:,None]; q=a[m][:,None]*(1-u-v)+b[m][:,None]*u+c[m][:,None]*v; out.append(q.reshape(-1,3))
    return np.concatenate(out)
class Field:
    def __init__(s,p,t,lo,hi,step=STEP,close=0):
        s.lo=np.array(lo,float); s.step=step; s.n=np.ceil((np.array(hi)-s.lo)/step).astype(int)+1; q=sample(p,t,step*.7); g=np.round((q-s.lo)/step).astype(int); ok=((g>=0)&(g<s.n)).all(1); g=g[ok]; wall=np.zeros(s.n,bool); wall[tuple(g.T)]=True
        # hollow things count as solid: a place is inside if there is wall on both sides of it and in at least three of the other four directions
        def seen(ax,back): w=np.flip(wall,ax) if back else wall; r=np.maximum.accumulate(w,axis=ax); return np.flip(r,ax) if back else r
        x=seen(0,0)&seen(0,1); four=seen(1,0).astype(np.int8)+seen(1,1)+seen(2,0)+seen(2,1); s.solid=wall|(x&(four>=3)); s.solid=nd.binary_closing(np.pad(s.solid,3),iterations=2)[3:-3,3:-3,3:-3]|wall; out=~s.solid
        s.d=(nd.distance_transform_edt(out)-nd.distance_transform_edt(~out)).astype(np.float32)*step-step*.0; s.d=np.where(out,s.d-step*.5,s.d+step*.5)
    def __call__(s,q):
        g=(q-s.lo)/s.step; far=np.maximum(0,np.maximum(-g,g-(s.n-1))); return nd.map_coordinates(s.d,np.clip(g,0,s.n-1.001).T,order=1,mode='nearest')+np.linalg.norm(far,axis=-1)*s.step
