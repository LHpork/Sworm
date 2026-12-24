# Reads the finished weapons back out of assets/arms.bin: {id: (points, triangles)}
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *
import json, struct, numpy as np
def load(path=GAME+'assets/arms.bin'):
    b=open(path,'rb').read(); n=struct.unpack('<I',b[:4])[0]; idx=json.loads(b[4:4+n]); base=4+n; out={}
    for k,v in idx.items():
        p=np.frombuffer(b,np.int16,v['points']*3,base+v['at']).reshape(-1,3).astype(np.float64)/32767*v['size']
        t=np.frombuffer(b,np.uint16,v['count'],base+v['index']).reshape(-1,3).astype(int); out[k]=(p,t)
    return out
if __name__=='__main__':
    for k,(p,t) in load().items(): print(f"{k:16s} {len(p):6d} pts {len(t):6d} tri  x {p[:,0].min():.3f}..{p[:,0].max():.3f}  y {p[:,1].min():.3f}..{p[:,1].max():.3f}  z {p[:,2].min():.3f}..{p[:,2].max():.3f}")
