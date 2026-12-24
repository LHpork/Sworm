# The monkey in a pose, for pictures: posed.npz, views.json
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import numpy as np, json
from pose import *
o=OUT; d=np.load(o+'shape.npz',allow_pickle=True); A=Arm(); SH=(.148,-.222,.084); which=sys.argv[1] if len(sys.argv)>1 else 'show'
flat={f:(s,-4,6,3) for f,s in zip(FINGERS[1:],(4,1,-2,-6))}|{'thumb':(16,6,0,-6,0)}; soft={'index':(0,18,24,14),'middle':(0,24,30,18),'ring':(0,30,34,20),'pinky':(0,34,36,22),'thumb':(6,4,0,8,10)}
R=dict(show=(((.20,-.40,-.24),(-.10,.25,-1),(.55,.85,.1),soft),((.24,-.66,-.10),(.10,-.25,-1),(.2,1,-.1),flat)))[which]
g={}
for side,name,(at,fw,up,fg) in ((1,'right',R[0]),(-1,'left',R[1])): M,E,tw=A.pose(SH,root(at,fw,up),fg); P=A.skin(M,d['AP'],d['AW']); g[name]=P*[side,1,1]; g[name+'M']=M
np.savez(o+'posed.npz',body=d['P'],headM=np.eye(4),**g)
hr=np.array(R[0][0]); hl=np.array(R[1][0])*[-1,1,1]
V=dict(face=dict(eye=[0,-.03,-.50],to=[0,-.035,0],lens=80),face34=dict(eye=[-.33,.02,-.38],to=[0,-.035,0],lens=80),side=dict(eye=[-.55,-.02,0],to=[0,-.035,.03],lens=80),low=dict(eye=[-.16,-.30,-.34],to=[0,-.045,-.01],lens=80),eye=dict(eye=[-.10,.01,-.22],to=[-.016,-.022,-.0],lens=80),front=dict(eye=[0,-.25,-1.75],to=[0,-.30,.05],lens=70),three=dict(eye=[-1.15,-.05,-1.3],to=[0,-.30,.05],lens=70),back=dict(eye=[-1.0,.1,1.5],to=[0,-.30,.05],lens=70),left=dict(eye=[-1.75,-.2,.05],to=[0,-.30,.05],lens=70),
 handback=dict(eye=(hr+[.10,.30,.06]).tolist(),to=(hr+[-.005,.0,-.085]).tolist(),lens=62),palm=dict(eye=(hr+[-.24,-.16,-.12]).tolist(),to=(hr+[-.005,.0,-.075]).tolist(),lens=62),own=dict(eye=[0,0,0],to=[.13,-.33,-.30],lens=30,near=.17),handl=dict(eye=(hl+[-.05,.28,-.02]).tolist(),to=(hl+[0,0,-.09]).tolist(),lens=62),fingers=dict(eye=(hr+[.02,.14,-.24]).tolist(),to=(hr+[-.01,.01,-.12]).tolist(),lens=62))
json.dump(V,open(o+'views.json','w'))
