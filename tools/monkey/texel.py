# What lies under every dot of the picture: place on the body, normal, and anything known at the points.
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *
import numpy as np
def load(o=OUT):
    d=np.load(o+'shape.npz',allow_pickle=True); u=np.load(o+'uv.npz'); n=len(d['P']); P=np.r_[d['P'],d['AP']]; FL=np.r_[d['FL'],d['AFL']]; FI=np.r_[d['FI'],d['AFI']+n]; st=np.r_[0,np.cumsum(FL)]; T=[];C=[];fi=[]
    for k in range(len(FL)):
        a=st[k]
        if FL[k]==4:                      # the shorter way across
            q=P[FI[a:a+4]]; s=((0,1,2),(0,2,3)) if np.linalg.norm(q[0]-q[2])<=np.linalg.norm(q[1]-q[3]) else ((0,1,3),(1,2,3))
        else: s=[(0,j,j+1) for j in range(1,FL[k]-1)]
        for t in s: C.append([a+j for j in t]); fi.append(k)
    C=np.array(C); T=FI[C]; return dict(d=d,P=P,n=n,T=T,C=C,uv=u['uv'],island=u['island'][np.array(fi)],face=np.array(fi),FL=FL,FI=FI,st=st)
def normals(P,T):
    n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); v=np.zeros_like(P)
    for i in range(3):
        a=P[T[:,(i+1)%3]]-P[T[:,i]]; b=P[T[:,(i+2)%3]]-P[T[:,i]]; w=np.arccos(np.clip((a*b).sum(1)/np.maximum(np.linalg.norm(a,axis=1)*np.linalg.norm(b,axis=1),1e-12),-1,1)); np.add.at(v,T[:,i],n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-15)*w[:,None])
    return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-12)
def raster(s,S,grow=3):
    """for a picture S dots wide: which triangle (or -1) and where in it. Row 0 is v=1 (the top)."""
    tri=np.full((S,S),-1,np.int32); bar=np.zeros((S,S,2),np.float32); uv=s['uv']*S; uv=np.stack([uv[:,0],S-uv[:,1]],1); best=np.full((S,S),1e9,np.float32)
    for k,c in enumerate(s['C']):
        a,b,e=uv[c]; lo=np.maximum(np.floor(np.min([a,b,e],0)).astype(int)-grow,0); hi=np.minimum(np.ceil(np.max([a,b,e],0)).astype(int)+grow,S-1); d=(b[0]-a[0])*(e[1]-a[1])-(e[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-9: continue
        X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5); l1=((X-a[0])*(e[1]-a[1])-(e[0]-a[0])*(Y-a[1]))/d; l2=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d; l0=1-l1-l2
        # outside: how many dots away
        h=lambda p,q: abs(d)/max(np.hypot(*(q-p)),1e-6); m=np.maximum(np.maximum(-l0*h(b,e),-l1*h(a,e)),-l2*h(a,b)); m=np.maximum(m,0); sl=(slice(lo[1],hi[1]+1),slice(lo[0],hi[0]+1)); w=(m<grow)&(m<best[sl]); best[sl][w]=m[w]; tri[sl][w]=k; bar[sl][w]=np.stack([l1[w],l2[w]],1)
    return tri,bar,best
def spread(tri,bar,T,A):
    """values at the points -> values at the dots"""
    m=tri>=0; t=T[tri[m]]; b=bar[m]; A=np.asarray(A,np.float32); q=A[t[:,0]]*(1-b.sum(1))[(...,)+(None,)*(A.ndim-1)]+A[t[:,1]]*b[:,0][(...,)+(None,)*(A.ndim-1)]+A[t[:,2]]*b[:,1][(...,)+(None,)*(A.ndim-1)]; return q
