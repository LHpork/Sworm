# The free (CC0) MakeHuman body: points, faces, spots in its picture, joints and bone weights. Metres, y up, looking towards -z, its right side at +x.
import json, numpy as np
def load(folder):
    V=[];T=[];F=[];FT=[];G=[];g=None;J={}
    for l in open(folder+'/base.obj'):
        if l.startswith('v '): V.append(tuple(map(float,l.split()[1:4])))
        elif l.startswith('vt '): T.append(tuple(map(float,l.split()[1:3])))
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '):
            a=[p.split('/') for p in l.split()[1:]]; i=[int(p[0])-1 for p in a]
            if g=='body': F.append(i); FT.append([int(p[1])-1 for p in a])
            elif g.startswith('joint'): J.setdefault(g[6:],set()).update(i)
            else: G.append((g,i))
    V=np.array(V)*[-.1,.1,-.1]; T=np.array(T); J={k:V[sorted(v)].mean(0) for k,v in J.items()}
    W={k:(np.array([i for i,_ in v],int),np.array([w for _,w in v])) for k,v in json.load(open(folder+'/default_weights.mhw'))['weights'].items()}
    return dict(V=V,T=T,F=F,FT=FT,J=J,W=W,G=G)
