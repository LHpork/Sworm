# how much sky each point sees (Blender's python): soft shadow in folds, armpits and under the nose
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *
import bpy, sys, numpy as np
from mathutils.bvhtree import BVHTree; from mathutils import Vector
o=OUT; d=np.load(o+'shape.npz',allow_pickle=True); out={}
for p,fl,fi,name,reach in (('P','FL','FI','body',.12),('AP','AFL','AFI','arm',.05)):
    P=d[p]; st=np.r_[0,np.cumsum(d[fl])]; F=[d[fi][st[i]:st[i+1]].tolist() for i in range(len(d[fl]))]; t=BVHTree.FromPolygons([tuple(q) for q in P],F); N=np.zeros_like(P)
    for f in F:
        n=np.zeros(3)
        for i in range(1,len(f)-1): n+=np.cross(P[f[i]]-P[f[0]],P[f[i+1]]-P[f[0]])
        N[f]+=n
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-15); k=160; g=np.arange(k)+.5; u=np.sqrt(g/k); th=np.pi*(1+5**.5)*g; ao=np.zeros(len(P))
    for i in range(len(P)):
        n=N[i]; a=np.cross(n,[0,1,0] if abs(n[1])<.9 else [1,0,0]); a/=np.linalg.norm(a); b=np.cross(n,a); D=(np.cos(th)*u)[:,None]*a+(np.sin(th)*u)[:,None]*b+np.sqrt(1-u*u)[:,None]*n; q=Vector(P[i]+n*.0006); s=0
        for w in D: h=t.ray_cast(q,Vector(w),reach); s+=1 if h[0] is None else min(1,h[3]/reach)**.6
        ao[i]=s/k
    out[name]=ao; print(name,ao.min(),ao.mean())
np.savez(o+'ao.npz',**out)
