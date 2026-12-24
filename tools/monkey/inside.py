# which points of the human head can be seen from outside at all (run with Blender's python): the rest is mouth and eye sockets
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import mh, numpy as np
import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
m=mh.load(MH); P=m['V']-[0,.7284,-.155]; F=m['F']
near=np.where((P[:,1]>-.2)&(np.abs(P[:,0])<.14)&(P[:,1]<.2))[0]; ok=np.zeros(len(P),bool); ok[near]=True; f2=[f for f in F if all(ok[i] for i in f)]
pts=P.tolist(); fs=[list(f) for f in f2]
for sx in (1,-1):                        # eyeballs, so that the sockets count as inside
    b=len(pts); n=24
    for i in range(n+1):
        for j in range(n): a=np.pi*i/n; c=2*np.pi*j/n; pts.append([sx*.0320+.0142*np.sin(a)*np.cos(c),.0002+.0142*np.sin(a)*np.sin(c),.0290-.0142*np.cos(a)])
    fs+=[[b+i*n+j,b+i*n+(j+1)%n,b+(i+1)*n+(j+1)%n,b+(i+1)*n+j] for i in range(n) for j in range(n)]
t=BVHTree.FromPolygons([tuple(p) for p in pts],fs); N=np.zeros_like(P)
for f in F:
    for a,b,c in ((f[0],f[1],f[2]),(f[0],f[2],f[3])): k=np.cross(P[b]-P[a],P[c]-P[a]); N[[a,b,c]]+=k
N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
g=np.arange(300)+.5; phi=np.arccos(1-2*g/300); th=np.pi*(1+5**.5)*g; D=np.stack([np.cos(th)*np.sin(phi),np.sin(th)*np.sin(phi),np.cos(phi)],1); seen=np.zeros(len(P)); used=sorted({i for f in f2 for i in f})
for i in used:
    d=D[(D@N[i])>.05]; o=P[i]+N[i]*.0004; c=0
    for q in d: c+=t.ray_cast(Vector(o),Vector(q),.5)[0] is None
    seen[i]=c/max(len(d),1)
np.save(OUT+'seen.npy',seen); u=np.array(used); print(len(u),'hidden',(seen[u]<.02).sum(),(seen[u]<.05).sum(),(seen[u]<.1).sum())
