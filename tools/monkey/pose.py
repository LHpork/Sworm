# Puts the arm on: from where the shoulder and the hand are to where every bone of the arm is. The game does the same sums.
import sys, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; from hand import Rig, rot, FINGERS, D
unit=lambda v: v/max(np.linalg.norm(v),1e-9)
class Arm(Rig):
    def __init__(s):
        super().__init__(); i=s.i; s.E0=s.M[i['fore0']][:3,3]; s.S0=s.shoulder[:3,3]; s.L=np.linalg.norm(s.E0); s.U=np.linalg.norm(s.S0-s.E0)
        n=unit(np.cross(s.S0-s.E0,-s.E0)); B=lambda z,n: np.stack([z,n,np.cross(z,n)],1); s.Bu=B(unit(s.S0-s.E0),n); s.Bf=B(unit(s.E0),n); s.B2=B
        s.n0=n
    def pose(s,S,root,fingers={},pole=(.7,-.75,.35),side=1):
        """S: the shoulder; root: 4x4 of the hand (wrist at its origin); all as a right arm: for a left one give everything mirrored"""
        W=root[:3,3]; S=np.asarray(S,float); d=W-S; dist=np.linalg.norm(d); k=max(1,dist/((s.U+s.L)*.992)); U,L=s.U*k,s.L*k; u=d/dist
        a=np.clip((U*U+dist*dist-L*L)/(2*dist),-U,U); h=np.sqrt(max(U*U-a*a,0)); p=np.asarray(pole,float); p=unit(p-u*(p@u)); E=S+u*a+p*h
        n=unit(np.cross(S-E,W-E)); n=n if np.linalg.norm(np.cross(S-E,W-E))>1e-9 else unit(np.cross(p,u)); Ru=s.B2(unit(S-E),n)@s.Bu.T; Rf=s.B2(unit(E-W),n)@s.Bf.T
        M=s.bones(fingers,root); i=s.i
        def T(R,at,rest,z,k): m=np.eye(4); m[:3,:3]=R@(np.eye(3)+np.outer(z,z)*(k-1)); m[:3,3]=at; r=rest.copy(); r[:3,3]=0; return m@r
        zu,zf=unit(s.S0-s.E0),unit(s.E0); M[i['upper']]=T(Ru,E,s.M[i['upper']],zu,k)
        # how far the hand is turned about the forearm
        z=unit(E-W); q=root[:3,:3]@s.M[i['hand']][:3,:3]; rel=Rf.T@root[:3,:3]; w=np.array([rel[2,1]-rel[1,2],rel[0,2]-rel[2,0],rel[1,0]-rel[0,1]]); tr=1+np.trace(rel); qv=np.array([*w,tr]); qv/=np.linalg.norm(qv); tw=2*np.arctan2(qv[:3]@zf,qv[3]); tw=(tw+np.pi)%(2*np.pi)-np.pi
        def about(z,a): c,s1=np.cos(a),np.sin(a); K=np.array([[0,-z[2],z[1]],[z[2],0,-z[0]],[-z[1],z[0],0]]); return np.eye(3)+s1*K+(1-c)*K@K
        for b,f in (('fore0',.0),('fore1',.5),('fore2',.92)): M[i[b]]=T(Rf@about(zf,tw*f),E,s.M[i[b]],zf,k)
        # the elbow: half way between
        R=Ru.T@Rf; w=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]]); a=np.arctan2(np.linalg.norm(w)/2,(np.trace(R)-1)/2); M[i['elbow']]=T(Ru@(about(unit(w),a/2) if a>1e-6 else np.eye(3)),E,s.M[i['elbow']],zf,1.)
        return M,E,tw
def root(at,fwd,up):
    """a hand whose fingers point along fwd with its back towards up"""
    z=-unit(np.array(fwd,float)); y=np.array(up,float); x=unit(np.cross(y,z)); M=np.eye(4); M[:3,0]=x; M[:3,1]=np.cross(z,x); M[:3,2]=z; M[:3,3]=at; return M
