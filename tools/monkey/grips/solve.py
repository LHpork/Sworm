# Closes a hand round a thing: moves the wrist and 21 finger angles until the skin lies on it without going in.
import sys, json, time, numpy as np
import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; from here import *
from field import *; from hand import Rig, FINGERS, D
G=Rig(); H0=G.i['hand']; BN=['hand']+[f+str(k) for f in FINGERS for k in range(3)]; BI=[G.i[b] for b in BN]; INV=G.inv[BI]; LOC=np.array([[G.loc[f+str(k)] for k in range(3)] for f in FINGERS]); HM=G.M[H0]
# ---- the hand's skin: its points, and one more in the middle of every face
P0,F0,W0=G.P,G.F,G.W; Wh=W0[:,BI].copy(); Wh[:,0]+=W0[:,[i for i in range(len(G.B)) if i not in BI]].sum(1); keep=(P0[:,2]<.012); fk=keep[F0].all(1); F1=F0[fk]
n=np.zeros_like(P0); a,b,c,d=[P0[F0[:,i]] for i in range(4)]; fn=np.cross(c-a,d-b); [np.add.at(n,F0[:,i],fn) for i in range(4)]; N0=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
if (N0*(P0-P0.mean(0))).sum()<0: N0=-N0
u=np.unique(F1); SP=np.r_[P0[u],P0[F1].mean(1)]; SW=np.r_[Wh[u],Wh[F1].mean(1)]; SN=np.r_[N0[u],N0[F1].mean(1)]; SN/=np.linalg.norm(SN,axis=1,keepdims=True); SW/=SW.sum(1,keepdims=True); top=SW.argmax(1); LN=np.einsum('nji,nj->ni',G.M[BI][top][:,:3,:3],SN); LP=np.einsum('nij,nj->ni',INV[top][:,:3,:3],SP)+INV[top][:,:3,3]
PATCH={}
for i,b in enumerate(BN[1:],1): PATCH[b]=np.where((top==i)&(SW[:,i]>.6)&(LN[:,1]<-.72))[0]
TIPL={f:-LP[top==BN.index(f+'2')][:,2].min() for f in FINGERS}      # how long the last bone is, to the end of the skin
PADZ={f:TIPL[f]*(.30 if f=='index' else .62) for f in FINGERS}; t=PATCH['index2']; TRIG=t[np.argsort(np.linalg.norm(LP[t]-np.array([0,LP[t][:,1].min(),-PADZ['index']]),axis=1))[:6]]
TPAD=PATCH['thumb2']; palm=(top==0)&(SN[:,1]<-.6); x,z=SP[:,0],SP[:,2]; PATCH['thenar']=np.where(palm&(x<.0)&(z>-.052)&(z<-.012))[0]; PATCH['heel']=np.where(palm&(x>.012)&(z>-.055)&(z<-.008))[0]; PATCH['pads']=np.where(palm&(z<-.060))[0]
# the fork between thumb and index: what sits under the tail of a pistol
PATCH['fork']=np.where((top==0)&(x<-.018)&(z<-.040)&(z>-.075)&(np.abs(SN[:,1])<.75))[0]
RAD={f:[max(.004,np.sqrt((LP[(top==BN.index(f+str(k)))][:,0]**2+LP[(top==BN.index(f+str(k)))][:,1]**2).mean())) for k in range(3)] for f in FINGERS}
def R(ax,a): return rotb(ax,a)
def rotb(ax,a):
    c,s=np.cos(a*D),np.sin(a*D); M=np.zeros((len(a),4,4)); M[:,3,3]=1; i,j,k={'x':(0,1,2),'y':(1,2,0),'z':(2,0,1)}[ax]; M[:,i,i]=1; M[:,j,j]=c; M[:,k,k]=c; M[:,j,k]=-s; M[:,k,j]=s; return M
def rotvec(v):
    a=np.linalg.norm(v,axis=1); k=v/np.maximum(a,1e-9)[:,None]; K=np.zeros((len(v),3,3)); K[:,0,1],K[:,0,2],K[:,1,0],K[:,1,2],K[:,2,0],K[:,2,1]=-k[:,2],k[:,1],k[:,2],-k[:,0],-k[:,1],k[:,0]; s,c=np.sin(a)[:,None,None],np.cos(a)[:,None,None]; return np.eye(3)+s*K+(1-c)*(K@K)
def fk(A,root):
    """A: (B,21) degrees, root: (B,4,4) -> (B,16,4,4) where the hand and its 15 bones are"""
    h=root@HM; out=[h]
    for f in range(5):
        o=1+f*4 if f else 0; m=h@LOC[f,0]@rotb('y',A[:,o])@rotb('x',-A[:,o+1])
        if not f: m=m@rotb('z',A[:,2])
        out.append(m)
        for k in (1,2): m=m@LOC[f,k]@rotb('x',-A[:,o+(1 if f else 2)+k]); out.append(m)
    return np.stack(out,1)
def skin(M,P=SP,W=SW): T=M@INV; return np.einsum('nb,xbij,nj->xni',W,T[:,:,:3,:3],P,optimize=True)+np.einsum('nb,xbi->xni',W,T[:,:,:3,3],optimize=True)
def caps(M):
    """the middle line of each finger bone: (B,5,4,3) joints and tip"""
    J=M[:,1:].reshape(len(M),5,3,4,4); tip=np.stack([J[:,f,2,:3,3]-J[:,f,2,:3,2]*(TIPL[FINGERS[f]]-.006) for f in range(5)],1); return np.concatenate([J[...,:3,3],tip[:,:,None]],2)
def segdist(p,a,b): ab=b-a; t=np.clip(((p-a)*ab).sum(-1)/np.maximum((ab**2).sum(-1),1e-9),0,1); return np.linalg.norm(p-(a+ab*t[...,None]),axis=-1)
LO=np.array([-40,-30,-20,-8,-5]+[-14,-12,0,0]*4,float); HI=np.array([40,42,62,56,66]+[14,92,108,78]*4,float)
def solve(field,S,root0,ang0,iters=70,verbose=False):
    """S: what this hold wants. Returns root, angles, cost, and how it went."""
    want=np.array(S['pose'],float); sig=np.array(S['sig'],float); touch=S['touch']; T=S.get('trigger'); soft=np.full(len(SP),.0006); soft[np.concatenate([PATCH[k] for k in PATCH if k!='fork'])]=.0022; c0=root0[:3,3].copy(); Rz=root0[:3,:3].copy()
    def make(x): r=np.zeros((len(x),4,4)); r[:,3,3]=1; r[:,:3,:3]=rotvec(x[:,:3]*D)@Rz; r[:,:3,3]=c0+x[:,3:6]*.001; return r
    def res(x):
        r=make(x); A=x[:,6:]; M=fk(A,r); Q=skin(M); B=len(x); d=field(Q.reshape(-1,3)).reshape(B,-1)*1000; out=[np.minimum(0,d+soft*1000)*.9]
        for k,(w,m) in touch.items():
            q=d[:,PATCH[k]]; s=-1.2*np.log(np.exp(-np.clip(q,-20,60)/1.2).mean(1)+1e-12); out+=[(np.maximum(0,s+.6)*w)[:,None],(np.maximum(0,q).mean(1)*m)[:,None]]
        if T is not None: p=Q[:,TRIG].mean(1); out.append((p-T)*1000*np.array(S.get('tw',(.8,1.2,2.2)))); f=M[:,6,:3,1]; out.append(((f*np.array([0,0,1])).sum(1)+.80).clip(None,0)[:,None]*0+ (np.minimum(0,(-f*np.array(S.get('pull',(0,0,1)))).sum(1)-.80)*14)[:,None])
        out.append((A-want)/sig); out.append((np.minimum(0,A-LO)+np.maximum(0,A-HI))*.6)
        for f in range(1,5): out.append(((A[:,4+f*4]-.62*A[:,3+f*4]-4)/9)[:,None])                # the last joint follows the one before it
        for f in S.get('alike',(2,3)): out.append((A[:,2+f*4:5+f*4]-A[:,6+f*4:9+f*4])/np.array([13,15,13]))          # and fingers side by side bend alike
        z_=r[:,:3,2]; out.append((z_-S['arm'])*S.get('armw',9)); out.append((r[:,:3,0]-S['up'])*S.get('upw',5)); out.append(x[:,3:6]*S.get('stay',.02))
        C=caps(M); th=[(C[:,0,1]+C[:,0,2])/2,C[:,0,2],(C[:,0,2]+C[:,0,3])/2,C[:,0,3]]                    # the thumb does not go through the other fingers
        for i,p in enumerate(th):
            for f in (1,2):
                for k in range(3): g=segdist(p,C[:,f,k],C[:,f,k+1])*1000-(RAD[FINGERS[f]][k]+RAD['thumb'][1 if i<2 else 2])*1000*.93; out.append(np.minimum(0,g)[:,None]*1.1)
        for f in (1,2,3):
            for k in (1,2,3): g=np.linalg.norm(C[:,f,k]-C[:,f+1,k],axis=1)*1000-(RAD[FINGERS[f]][k-1]+RAD[FINGERS[f+1]][k-1])*1000*.88; out.append(np.minimum(0,g)[:,None]*.8)
        if 'thumb' in S:                                                                              # where the ball of the thumb goes: a place on the thing, or the back of the index finger
            p=Q[:,TPAD].mean(1); y=M[:,3,:3,1]
            if S['thumb'] is None: g=np.stack([segdist(p,C[:,f,k],C[:,f,k+1])*1000-RAD[FINGERS[f]][k]*1000 for f in (1,2) for k in (1,2)],1); out.append((np.maximum(0,g.min(1)-.8)*.8)[:,None])
            else: out.append((p-np.array(S['thumb']))*1000*S.get('thw',.35)); 
            if 'thn' in S: out.append((np.minimum(0,(y*np.array(S['thn'])).sum(1)-.75)*7)[:,None])
        return np.concatenate(out,1)
    x=np.r_[np.zeros(6),ang0]; h=np.r_[np.full(3,.25),np.full(3,.25),np.full(21,.4)]; r=res(x[None])[0]; f=(r**2).sum(); lam=1.; it=0
    for it in range(iters):
        J=(res(x+np.diag(h))-r).T/h; A=J.T@J; g=J.T@r; ok=False
        for _ in range(6):
            dx=-np.linalg.solve(A+lam*np.diag(np.diag(A)+.02),g); dx=np.clip(dx,-12,12); r2=res((x+dx)[None])[0]; f2=(r2**2).sum()
            if f2<f: ok=True; break
            lam*=4
        if not ok: break
        done=f-f2<f*2e-5; x=x+dx; r=r2; f=f2; lam=max(lam*.35,1e-4)
        if done and it>12: break
    M=fk(x[None,6:],make(x[None])); Q=skin(M)[0]; d=field(Q)*1000; near={k:float(np.round(d[PATCH[k]].min(),1)) for k in touch}
    return make(x[None])[0],x[6:],f,{'deep':float(np.round(-d.min(),2)),'over2':int((d<-2.5).sum()),'touch':near,'tip':(np.round((Q[TRIG].mean(0)-T)*1000,1).tolist() if T is not None else None),'iters':it}
def place(y,arm,here,there):
    """y: where the back of the hand faces, arm: where the forearm goes; the place `here` in the hand's own frame comes to lie at `there`"""
    z=np.array(arm,float); z/=np.linalg.norm(z); y=np.array(y,float); y-=z*(z@y); y/=np.linalg.norm(y); m=np.eye(4); m[:3,:3]=np.c_[np.cross(y,z),y,z]; m[:3,3]=np.array(there)-m[:3,:3]@np.array(here); return m
def start(up,arm,centre,r,fwd=.068,down=.020):
    """up: along the handle towards the thumb. arm: where the forearm goes. centre: a point in the middle of the handle, r: its radius"""
    up=np.array(up,float); up/=np.linalg.norm(up); z=np.array(arm,float); z-=up*(z@up); z/=np.linalg.norm(z); X=-up; Y=np.cross(z,X); m=np.eye(4); m[:3,:3]=np.c_[X,Y,z]; m[:3,3]=np.array(centre)-m[:3,:3]@np.array([0,-down-r,-fwd]); return m
