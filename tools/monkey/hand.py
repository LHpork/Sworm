# How the hand bends: from a handful of angles to where every bone is, and from bones to where the skin is.
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *
import numpy as np
D=np.pi/180
def rot(axis,a):
    a=np.asarray(a,float); c,s=np.cos(a),np.sin(a); M=np.zeros((*a.shape,4,4)); M[...,3,3]=1
    i,j,k={'x':(0,1,2),'y':(1,2,0),'z':(2,0,1)}[axis]; M[...,i,i]=1; M[...,j,j]=c; M[...,k,k]=c; M[...,j,k]=-s; M[...,k,j]=s; return M
FINGERS=('thumb','index','middle','ring','pinky')
class Rig:
    def __init__(s,path=OUT+'arm.npz'):
        d=np.load(path); s.P,s.F,s.W,s.par=d['P'],d['F'],d['W'],d['par']; s.B=[str(b) for b in d['B']]; s.i={b:k for k,b in enumerate(s.B)}; s.M=d['M']; s.inv=np.linalg.inv(s.M); s.shoulder=d['shoulder']
        s.loc={}                       # each finger bone as its parent sees it, when straight
        from arm import REST
        for f in FINGERS:
            up=s.M[s.i['hand']]
            for k in range(3):
                m=s.M[s.i[f+str(k)]]; l=np.linalg.inv(up)@m
                if f!='thumb': l=l@rot('x',REST[k]*D)       # take the resting bend out again
                s.loc[f+str(k)]=l; up=m
    def bones(s,pose,root=None):
        """pose: {finger: (spread, bend, bend, bend)} in degrees, for the thumb: (swing, lift, roll, bend, bend), all from how it rests. root: 4x4 of the hand."""
        M=np.repeat((np.eye(4) if root is None else root)[None],len(s.B),0)@s.M*1.0
        r=np.eye(4) if root is None else root; h=r@s.M[s.i['hand']]
        for f in FINGERS:
            a=pose.get(f)
            if f=='thumb':
                a=a if a is not None else (0,0,0,0,0); m=h@s.loc['thumb0']@rot('y',a[0]*D)@rot('x',-a[1]*D)@rot('z',a[2]*D); M[s.i['thumb0']]=m; m=m@s.loc['thumb1']@rot('x',-a[3]*D); M[s.i['thumb1']]=m; M[s.i['thumb2']]=m@s.loc['thumb2']@rot('x',-a[4]*D)
            else:
                a=a if a is not None else (0,12,18,12); m=h@s.loc[f+'0']@rot('y',a[0]*D)@rot('x',-a[1]*D); M[s.i[f+'0']]=m
                for k in (1,2): m=m@s.loc[f+str(k)]@rot('x',-a[k+1]*D); M[s.i[f+str(k)]]=m
        return M
    def skin(s,M,P=None,W=None):
        P=s.P if P is None else P; W=s.W if W is None else W; A=M@s.inv; return np.einsum('nb,bij,nj->ni',W,A[:,:3,:3],P)+W@A[:,:3,3]
