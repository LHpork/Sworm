# Little strips of hair standing on the skin.  -> cards.npz: for the body and for one arm, in an order where any first part is an even spread
import sys, time, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import ctex, texel
from coat import smooth, unit
from scipy.spatial import cKDTree
o=OUT; q=np.load(o+'paint0.npz'); r=np.load(o+'raster2048.npz'); tri=r['tri']; m=tri>=0; inside=r['best'][m]<=0; s=texel.load(); d=s['d']; T=s['T']; n0=s['n']; t=tri[m]; arm=T[t][:,0]>=n0; rng=np.random.default_rng(5)
p,nn,dr,ln,f,col,dens=q['p'],q['nn'],q['dir'],q['len'],q['fur'],q['fcol'],q['dens']; W=np.zeros((len(s['P']),len(d['bones'])+len(d['AB'])),np.float32); nb=len(d['bones']); W[:n0,:nb]=d['W']; W[n0:,nb:]=d['AW']
part=np.r_[d['part'],np.full(len(s['P'])-n0,9)][T[t][:,0]]; x,y,z=p.T
def pick(sel,want,rad):
    """dots spread evenly: want of them, further apart where rad is bigger"""
    c=np.where(sel&inside&(f>.55))[0]; w=1/dens[c]**2; c=rng.choice(c,min(len(c),want*14),replace=False,p=w/w.sum()); lo,hi=.0005,.12
    for _ in range(13):
        k=np.sqrt(lo*hi); kept=[]; tr=cKDTree(p[c]); dead=np.zeros(len(c),bool)
        for i in range(len(c)):
            if dead[i]: continue
            kept.append(i); dead[tr.query_ball_point(p[c[i]],k*rad[c[i]])]=True
        if len(kept)>want: lo=k
        else: hi=k
    return c[np.array(kept)]
def build(ids,wide,lift,style,longer=1.):
    """six points each: root, middle, tip"""
    k=len(ids); P,N=p[ids],nn[ids]; D=dr[ids]; D=unit(D-N*(D*N).sum(1,keepdims=True)); turn=rng.standard_normal(k)*.22; X=np.cross(N,D); D=D*np.cos(turn)[:,None]+X*np.sin(turn)[:,None]; X=np.cross(N,D); L=(ln[ids]*longer[ids]*rng.uniform(.8,1.25,k))[:,None]; up=(lift[ids]*rng.uniform(.65,1.35,k))[:,None]; roll=rng.uniform(-1,1,k)*.75; X2=X*np.cos(roll)[:,None]+N*np.sin(roll)[:,None]; w=(wide[ids]*rng.uniform(.85,1.2,k))[:,None]
    a=P-N*.0012-D*L*.10; b=a+D*L*.55*np.sqrt(1-np.minimum(up*.8,.9)**2)+N*L*.55*up*.75; c=b+D*L*.60*np.sqrt(1-np.minimum(up*1.1,.95)**2)+N*L*.55*up*1.05
    V=np.stack([a-X2*w*.55,a+X2*w*.55,b-X2*w*.60,b+X2*w*.60,c-X2*w*.50,c+X2*w*.50],1); cell=np.where(style[ids],rng.integers(4,8,k),rng.integers(0,4,k)); fl=rng.random(k)<.5; u0,u1=(cell+.03)/8,(cell+.97)/8; u0,u1=np.where(fl,u1,u0),np.where(fl,u0,u1); U=np.stack([np.stack([u,np.full(k,v)],1) for v in (.0,.5,1.) for u in (u0,u1)],1)
    g=1+.07*rng.standard_normal(k)+.20*ctex.noise(P,110,2,77); C=col[ids]*np.clip(g,.6,1.4)[:,None]; sa=arm[ids]; pk=rng.random(k); C=np.where((sa&(pk<.25))[:,None],C*.72,np.where((sa&(pk>.78))[:,None],C*1.25,C)); C=np.clip(C,0,1); wt=texel_w(ids); Nn=np.repeat(unit(N+D*.18)[:,None],6,1)
    return dict(P=V,U=U,C=C,N=Nn,W=wt,root=P,fur=f[ids],keep=keep[ids])
bar=r['bar'][m]
def texel_w(ids): b=bar[ids]; T3=T[t[ids]]; return W[T3[:,0]]*(1-b.sum(1))[:,None]+W[T3[:,1]]*b[:,:1]+W[T3[:,2]]*b[:,1:]
one=np.ones(len(p)); keep=np.zeros(len(p)); brow=np.exp(-((y-.021)/.010)**2)*(z<.028)*(part==0); beard=smooth(-.097,-.110,y)*smooth(.06,.015,z)*(part==0); keep=.55*np.clip(beard,0,1)*(np.abs(x)<.05); neck=smooth(-.05,-.11,y)*smooth(.045,.09,z)*(part==0); ruff=(part==1)*smooth(-.30,-.21,y); cap=smooth(.0,.02,y)*(part==0); tail=part==2; back=(part==1)*smooth(.05,.12,z)
rad=1.0*one; rad[part==0]=.62; rad=np.where(brow>.4,.44,rad); rad=np.where(beard>.4,.52,rad); rad=np.where(part==1,1.35-.45*ruff-.45*smooth(-.50,-.57,y),rad); rad[tail]=1.05
wide=np.where(part==0,.0105,np.where(part==1,.020,.0125)); wide=np.where(tail,.013,wide); wide=wide*(1+.25*neck); lift=np.where(part==0,.30,.36)+.10*brow+.12*beard+.10*ruff; lift=np.where(tail,.45,lift); hem=(part==1)*smooth(-.50,-.57,y); lift=lift*(1-.35*hem); style=(ruff>.4)|((part==1)&(y<-.51))|(beard>.5)|(neck>.5)|tail|((part==1)&(z<.05)); longer=1.15+.35*brow+.25*beard+.25*neck+.1*ruff
ha=np.where(arm,W[T[t][:,0]][:,nb+5:].sum(1),0); fr=np.where(arm,(d['AM'][list(d['AB']).index('fore0')][:3,3]-p)@d['AM'][list(d['AB']).index('fore0')][:3,2]/.3,0); rad=np.where(arm,np.where(ha>.5,.50,.80+.25*(fr<0)),rad); wide=np.where(arm,np.where(ha>.5,.0066,.0112+.005*(fr<0)),wide); lift=np.where(arm,np.where(ha>.5,.20,.30),lift); longer=np.where(arm,np.where(ha>.5,1.0,1.25),longer)
out={}; t0=time.time()
for name,sel,want in (('head',part==0,980),('trunk',part==1,1050),('tail',tail,130),('arm',arm,640)):
    ids=pick(sel,want,rad); rng.shuffle(ids); b=build(ids,wide,lift,style,longer); out.update({f'{name}_{k}':v.astype(np.float32) for k,v in b.items()}); print(name,len(ids),round(time.time()-t0,1))
np.savez(o+'cards.npz',**out)
