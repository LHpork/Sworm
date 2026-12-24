# everything there is of the shape, in one file for Blender
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import numpy as np, skin, arm, head
from arm import four
s=skin.build(); w=skin.weights(s); a=arm.build(); P,Q=s['P'],a['P']; n=len(P); o=OUT
edges=lambda F:{(min(x,y),max(x,y)) for f in F for x,y in zip(f,f[1:]+f[:1])}
E1=edges(s['F']); E2=edges(a['F']); print('cuts',len(s['cuts']),'not real edges',len(s['cuts']-E1),'arm',len(a['cuts']),len(a['cuts']-E2))
F1=s['F']; F2=a['F']; ngon=lambda F: (np.array([len(f) for f in F]),np.array([i for f in F for i in f]))
l1,c1=ngon(F1); l2,c2=ngon(F2)
np.savez(o+'shape.npz',P=P,FL=l1,FI=c1,W=w,part=s['part'],nose=s['ex'][:,0],hole=s['ex'][:,1],jaw=s['ex'][:,2],cuts=np.array(sorted(s['cuts']&E1)),grid=s['grid'],loop=s['loop'],tail=s['tail'],taildir=s['taildir'],bones=np.array(skin.BONES),
 AP=Q,AFL=l2,AFI=c2,AW=a['W'],Apar=a['par'],Acuts=np.array(sorted(a['cuts']&E2)),AB=np.array(a['B']),AM=np.stack([a['M'][b] for b in a['B']]),Ashoulder=a['M']['shoulder'])
print(len(P),len(F1),len(Q),len(F2))
