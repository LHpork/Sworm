# the hair cards in the pose of posed.npz, for look.py -> cardsp.npz
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import numpy as np
from coat import unit
o=OUT; c=np.load(o+'cards.npz'); g=np.load(o+'posed.npz',allow_pickle=True); d=np.load(o+'shape.npz',allow_pickle=True); nb=len(d['bones']); inv=np.linalg.inv(d['AM']); out={}; sides=[]; lin=lambda c: np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
def put(name,P,U,C,N):
    k=len(P); F=(np.arange(k)[:,None,None]*6+np.array([[0,1,3,2],[2,3,5,4]])).reshape(-1,4); out.update({name+'_P':P.reshape(-1,3),name+'_F':F,name+'_uv':U.reshape(-1,2),name+'_c':np.repeat(lin(C),6,0),name+'_N':N.reshape(-1,3)}); sides.append(name)
for n in ('head','trunk','tail'): put(n,c[n+'_P'],c[n+'_U'],c[n+'_C'],c[n+'_N'])
for n,s in (('right',1),('left',-1)):
    A=g[n+'M']@inv; W=c['arm_W'][:,nb:]; M=np.einsum('kb,bij->kij',W,A); P=np.einsum('kij,kvj->kvi',M[:,:3,:3],c['arm_P'])+M[:,None,:3,3]; N=unit(np.einsum('kij,kvj->kvi',M[:,:3,:3],c['arm_N']).reshape(-1,3)).reshape(P.shape); put(n,P*[s,1,1],c['arm_U'],c['arm_C'],N*[s,1,1])
np.savez(o+'cardsp.npz',sides=np.array(sides),**out)
