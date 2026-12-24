# The right arm and hand: taken from the free human body, given a monkey's proportions, laid out straight and rigged.
# Everything is in the hand's own frame while it is built: wrist at 0, fingers along -z, back of the hand +y, thumb at -x. Metres.
import sys, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import mh
np.set_printoptions(precision=4,suppress=True)
unit=lambda v: v/np.linalg.norm(v)
smooth=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def rx(a): c,s=np.cos(a),np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def ry(a): c,s=np.cos(a),np.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rz(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
D=np.pi/180
def frame(z,y):                         # columns x,y,z of a frame whose -z looks along the bone and whose y is as near as can be to y
    z=unit(z); x=unit(np.cross(y,z)); return np.stack([x,np.cross(z,x),z],1)

# --- the monkey's hand: where each finger starts, its lengths, how it fans out and how far it is bent while at rest
LEN={2:(.0465,.0315,.0255),3:(.0515,.0360,.0275),4:(.0500,.0345,.0270),5:(.0405,.0265,.0235)}
BASE={2:(-.0255,.0010,-.0835),3:(-.0040,.0030,-.0860),4:(.0165,.0012,-.0810),5:(.0335,-.0030,-.0730)}
FAN={2:6,3:0,4:-6,5:-14}                # degrees, towards the thumb
REST=(12,18,12)
THUMB=dict(at=(-.0165,-.0095,-.0140),len=(.0420,.0300,.0245))
SLIM={2:.93,3:.93,4:.92,5:.92}; PALM=(.90,.96)       # finger thickness; palm width and depth
FORE,UPPER=.300,.310

def build(folder=MH):
    m=mh.load(folder); V,J,W,F=m['V'],m['J'],m['W'],m['F']
    w0=J['r-hand']; f=J['r-finger-3-1']-w0; f/=np.linalg.norm(f); a=J['r-finger-2-1']-J['r-finger-5-1']; a-=f*(a@f); a/=np.linalg.norm(a)
    Z=-f; X=-a; Y=np.cross(Z,X); R=np.stack([X,Y,Z]); H=lambda p: (np.asarray(p)-w0)@R.T
    n=len(V); P=H(V); j={k:H(J[k]) for k in J if k.startswith('r-')}
    w={k[:-2]:np.zeros(n) for k in W if k.endswith('.R')}
    for k in w: i,x=W[k+'.R']; w[k][i]=x
    fing=np.stack([sum(w[f'finger{k}-{q}'] for q in (1,2,3)) for k in range(1,6)],1); hand=w['wrist']+sum(w[f'metacarpal{q}'] for q in (1,2,3,4))+fing.sum(1); low=w['lowerarm01']+w['lowerarm02']; up=w['upperarm01']+w['upperarm02']
    # which faces: from a ring round the upper arm to the finger tips
    S0,E0=j['r-shoulder'],j['r-elbow']; ua=unit(E0-S0); along=(P-S0)@ua
    keep=(hand+low+up>.6)&~((up>.3)&(along<.055)); faces=[q for q in F if all(keep[i] for i in q)]
    used=np.array(sorted({i for q in faces for i in q})); new=-np.ones(n,int); new[used]=np.arange(len(used)); faces=[[int(new[i]) for i in q] for q in faces]
    P=P[used]; fing=fing[used]; hand=hand[used]; low=low[used]; up=up[used]; N=len(P)
    # --- where things are in the human hand
    old={}; nu={}                       # bone name -> (4x4 frame), human and monkey
    def T(R3,p): M=np.eye(4); M[:3,:3]=R3; M[:3,3]=p; return M
    dors=np.array([0,1.,0])
    for k in range(2,6):
        q=[j[f'r-finger-{k}-{i}'] for i in (1,2,3,4)]; d0=unit(q[1]-q[0]); q[0]=q[0]-d0*.0125-dors*.0005
        old[k]=q
    q=[j[f'r-finger-1-{i}'] for i in (1,2,3,4)]; back=unit(q[0]-q[1]); q[0]=np.array([-.0150,-.0085,-.0120]); old[1]=q
    tn=unit(np.cross(q[1]-q[0],q[3]-q[1])); 
    names=['upper','elbow','fore0','fore1','fore2','hand']+[f'{t}{i}' for t in ('thumb','index','middle','ring','pinky') for i in (0,1,2)]
    B={b:i for i,b in enumerate(names)}; wt=np.zeros((N,len(names)))
    # --- weights: fingers
    ax=lambda a,b: unit(b-a)
    fk=fing.copy(); s=fk.sum(1); soft=np.zeros((N,5))
    for k in range(2,6):                                             # near the knuckles, share by how close each finger's line is
        a,b=old[k][0],old[k][1]; d=ax(a,b); r=(P-a)-np.outer((P-a)@d,d); soft[:,k-1]=np.exp(-(np.linalg.norm(r,axis=1)/.0095)**2)
    ss=soft.sum(1,keepdims=True); soft=soft/np.maximum(ss,1e-6)
    cls=np.where((s>.55)[:,None],fk/np.maximum(s,1e-6)[:,None],soft); thumbish=fk[:,0]
    prox=np.zeros((N,6)); par=np.zeros((N,3)); par[:,0]=0            # par: finger, length along it from the knuckle, how much on the back of it
    tot=np.zeros(N)
    nm={2:'index',3:'middle',4:'ring',5:'pinky'}
    for k in range(2,6):
        q=old[k]; d=ax(q[0],q[1]); side=unit(np.cross(dors,-d)); yy=np.cross(-d,side); rel=P-q[0]; t=rel@d; h=rel@yy
        t0=np.interp(h,[-.010,.008],[.0165,-.001]); inn=smooth(t0-.0095,t0+.0085,t)*cls[:,k-1]*(hand>.3)
        inn[(fk[:,0]>.4)]=0
        d1=ax(q[1],q[2]); b1=unit(d+d1); u1=(P-q[1])@b1; d2=ax(q[2],q[3]); b2=unit(d1+d2); u2=(P-q[2])@b2
        c1=smooth(-.0062,.0062,u1); c2=smooth(-.0052,.0052,u2)
        wt[:,B[nm[k]+'0']]+=inn*(1-c1); wt[:,B[nm[k]+'1']]+=inn*c1*(1-c2); wt[:,B[nm[k]+'2']]+=inn*c1*c2; tot+=inn
        on=inn>.5; par[on,0]=k; L1=np.linalg.norm(q[1]-q[0]); L2=np.linalg.norm(q[2]-q[1]); par[on,1]=np.where(c1[on]<.5,t[on],np.where(c2[on]<.5,L1+(P[on]-q[1])@d1,L1+L2+(P[on]-q[2])@d2))
    # thumb: the ball of the thumb moves with its first bone, more the nearer it is
    q=old[1]; d=ax(q[0],q[1]); L=np.linalg.norm(q[1]-q[0]); t=np.clip((P-q[0])@d,0,L); near=np.linalg.norm(P-q[0]-np.outer(t,d),axis=1)
    ball=(1-smooth(.012,.034,near))*smooth(-.004,.022,(P-q[0])@d)*(1-smooth(-.012,.012,P[:,0]))*(hand>.5)*(tot<.2)
    d1=ax(q[1],q[2]); b1=unit(d+d1); u1=(P-q[1])@b1; d2=ax(q[2],q[3]); b2=unit(d1+d2); u2=(P-q[2])@b2; tb=np.maximum(ball,smooth(.25,.9,thumbish)); tb*=(1-tot)
    c1=smooth(-.0072,.0072,u1)*smooth(.1,.6,thumbish); c2=smooth(-.0058,.0058,u2)*smooth(.1,.6,thumbish)
    wt[:,B['thumb0']]+=tb*(1-c1); wt[:,B['thumb1']]+=tb*c1*(1-c2); wt[:,B['thumb2']]+=tb*c1*c2; tot+=tb; on=(tb*c1)>.5; par[on,0]=1; par[on,1]=np.where(c2[on]<.5,(P[on]-q[1])@d1,np.linalg.norm(q[2]-q[1])+(P[on]-q[2])@d2)
    # wrist, forearm, elbow, upper arm: by how far along
    E=E0; fd=unit(-E); lf=np.linalg.norm(E); u=(P-E)@fd/lf; hnd=smooth(.93,1.07,u); hnd=np.where(hand>.9,np.maximum(hnd,smooth(.95,1.05,u)),hnd)
    bis=unit(unit(E-S0)+fd); ue=(P-E)@bis; armrest=1-np.clip(tot,0,1)
    is_low=smooth(-.034,.034,ue); half=np.exp(-(ue/.019)**2)*.8
    f1=smooth(.12,.52,u); f2=smooth(.52,.92,u)
    wt[:,B['hand']]+=armrest*hnd; r=armrest*(1-hnd); wt[:,B['upper']]+=r*(1-is_low)*(1-half); wt[:,B['elbow']]+=r*half; lo=r*is_low*(1-half); wt[:,B['fore0']]+=lo*(1-f1); wt[:,B['fore1']]+=lo*f1*(1-f2); wt[:,B['fore2']]+=lo*f1*f2
    wt/=wt.sum(1,keepdims=True)
    # --- frames of the human bones and of the monkey's
    O={};M={};G={}                      # human frame, monkey frame, size
    O['hand']=T(np.eye(3),(0,0,0)); M['hand']=T(np.eye(3),(0,0,0)); G['hand']=(PALM[0],PALM[1],np.nan)
    for k in range(2,6):
        q=old[k]; fr=[frame(q[i]-q[i+1],dors) for i in range(3)]
        for i in range(3): O[nm[k]+str(i)]=T(fr[i],q[i])
        base=T(ry(FAN[k]*D)@rx(-REST[0]*D),BASE[k]); M[nm[k]+'0']=base; m1=base@T(rx(-REST[1]*D),(0,0,-LEN[k][0])); M[nm[k]+'1']=m1; M[nm[k]+'2']=m1@T(rx(-REST[2]*D),(0,0,-LEN[k][1]))
        for i in range(3): G[nm[k]+str(i)]=(SLIM[k],SLIM[k],LEN[k][i]/np.linalg.norm(q[i+1]-q[i]))
    q=old[1]; ty=unit(np.cross(tn,q[2]-q[1])); ty=ty if ty@np.array([-1,1,0])>0 else -ty        # nail side of the thumb
    tf=[frame(q[i]-q[i+1],ty) for i in range(3)]
    for i in range(3): O[f'thumb{i}']=T(tf[i],q[i])
    # the monkey's thumb: the same way it points in the human hand, only shorter
    p=np.array(THUMB['at']); M['thumb0']=T(tf[0],p); p=p-tf[0][:,2]*THUMB['len'][0]; M['thumb1']=T(tf[1],p); p=p-tf[1][:,2]*THUMB['len'][1]; M['thumb2']=T(tf[2],p)
    for i in range(3): G[f'thumb{i}']=(.86,.86,THUMB['len'][i]/np.linalg.norm(q[i+1]-q[i]))
    # forearm straight behind the hand; the upper arm keeps the bend it has
    fo=frame(-fd,dors); O['fore0']=T(fo,E); el=np.array([0,-.004,FORE]); fm=frame(el,dors); M['fore0']=T(fm,el); G['fore0']=(1.05,1.05,FORE/lf)
    for i in (1,2): O[f'fore{i}']=O['fore0']; M[f'fore{i}']=M['fore0']; G[f'fore{i}']=G['fore0']
    uo=frame(S0-E,dors); O['upper']=T(uo,E); rel=fo.T@uo; M['upper']=T(fm@rel,el); G['upper']=(1.27,1.27,UPPER/np.linalg.norm(E-S0)); G['elbow']=(1.13,1.13,1.2)
    O['elbow']=T(fo,E); M['elbow']=T(fm,el)
    Q=np.zeros((N,3)); LZ=np.linalg.norm(old[3][0]); zs=abs(BASE[3][2])/LZ
    for b,i in B.items():
        inv=np.linalg.inv(O[b]); loc=P@inv[:3,:3].T+inv[:3,3]; g=np.array(G[b],float)
        if b=='hand': g[2]=zs
        loc=loc*g; Q+=wt[:,[i]]*(loc@M[b][:3,:3].T+M[b][:3,3])
    M['shoulder']=M['upper']@T(np.eye(3),(0,0,UPPER))          # upper's own frame sits at the elbow; the shoulder is behind it
    # seams of the free body's own picture, kept as cuts for ours; and which of its points each one was
    ft={}; cuts=set()
    for q,t in zip(m['F'],m['FT']):
        if not all(new[i]>=0 for i in q): continue
        for k in range(4):
            a,b=int(new[q[k]]),int(new[q[(k+1)%4]]); ta,tb=t[k],t[(k+1)%4]; e=(min(a,b),max(a,b)); u=(ta,tb) if a<b else (tb,ta)
            if e in ft and ft[e]!=u: cuts.add(e)
            ft[e]=u
    return dome(dict(P=Q,F=faces,W=wt,B=names,M=M,par=par,O=O,raw=P,cuts=cuts),B)
def dome(r,B,at=.112,ball=.056,seg=22):
    """cuts the open end of the upper arm straight and closes it with a round shoulder"""
    from skin import clip,zipper
    P,F=r['P'],r['F']; T=r['M']['shoulder']; o=T[:3,3]; z=T[:3,2]; n0=len(P); ex=np.c_[r['W'],r['par']]
    P2,F2,loop,ex2,_=clip(P,F,o-z*at,z,ex); q=(P2[loop]-o)@T[:3,:3]; c=q.mean(0); a=np.arctan2(q[:,0]-c[0],q[:,1]-c[1])%(2*np.pi); l=np.array(loop)
    if np.median(np.diff(a))<0: l=l[::-1]; a=a[::-1]
    l=np.roll(l,-int(np.argmin(a))); q=(P2[l]-o)@T[:3,:3]; a=np.arctan2(q[:,0]-c[0],q[:,1]-c[1])%(2*np.pi); rad=np.hypot(q[:,0]-c[0],q[:,1]-c[1]); th=2*np.pi*np.arange(seg)/seg; r0=np.interp(th,np.r_[a-2*np.pi,a,a+2*np.pi],np.tile(rad,3)); rows=[]
    for k,zz in enumerate((-.094,-.074,-.052,-.030,-.010,.004,.018,.034,.047,.0545)):
        t=smooth(-at,-.028,zz); rr=r0*(1-t)+np.sqrt(max(ball**2-min(max(zz,0),ball)**2,0))*t; cc=c[:2]*(1-t); rows.append(np.stack([cc[0]+np.sin(th)*rr,cc[1]+np.cos(th)*rr,np.full(seg,zz)],1))
    G=np.concatenate(rows+[np.array([[0,0,ball]])]); b=len(P2); g=b+np.arange(len(rows)*seg).reshape(-1,seg); P3=np.r_[P2,G@T[:3,:3].T+o]; w=np.zeros((len(G),ex2.shape[1])); w[:,B['upper']]=1
    nf=[[int(g[i][j]),int(g[i][(j+1)%seg]),int(g[i+1][(j+1)%seg]),int(g[i+1][j])] for i in range(len(rows)-1) for j in range(seg)]+[[int(g[-1][j]),int(g[-1][(j+1)%seg]),b+len(G)-1] for j in range(seg)]; tz=zipper(l.tolist(),g[0].tolist(),P3[l],P3[g[0]])
    v=lambda f: np.cross(P3[f[1]]-P3[f[0]],P3[f[2]]-P3[f[0]]); f=nf[seg*3]; nf=nf if v(f)@(P3[f].mean(0)-o)>0 else [x[::-1] for x in nf]
    mid=o-z*at*.85; f=tz[0]; tz=tz if np.median([np.sign(v(f)@(P3[f].mean(0)-mid)) for f in tz])>0 else [x[::-1] for x in tz]
    F3=F2+tz+nf; live=np.array(sorted({i for f in F3 for i in f})); nw=-np.ones(len(P3),int); nw[live]=np.arange(len(live)); ex3=np.r_[ex2,w][live]; k=len(B)
    cut={(int(min(nw[a],nw[b])),int(max(nw[a],nw[b]))) for a,b in r['cuts'] if nw[a]>=0 and nw[b]>=0}; W=ex3[:,:k]; r.update(P=P3[live],F=[[int(nw[i]) for i in f] for f in F3],W=W/W.sum(1,keepdims=True),par=np.where(np.arange(len(live))[:,None]<n0,ex3[:,k:],0),cuts=cut,rim=nw[l],top=nw[g]); return r
def four(F):
    """every face as four corners (a triangle has its last one twice)"""
    out=[]
    for f in F: out+=[f] if len(f)==4 else [f+[f[-1]]] if len(f)==3 else [[f[0],f[1],f[2],f[3]]]+[[f[0],f[k],f[k+1],f[k+1]] for k in range(3,len(f)-1)]
    return out
if __name__=='__main__':
    r=build(); print(len(r['P']),'points',len(r['F']),'faces',{len(f) for f in r['F']}); print(r['P'].min(0),r['P'].max(0))
    for k,v in r['M'].items(): print(k,v[:3,3])
    np.savez(OUT+'arm.npz',P=r['P'],F=np.array(four(r['F'])),W=r['W'],B=np.array(r['B']),M=np.stack([r['M'][b] for b in r['B']]),shoulder=r['M']['shoulder'],par=r['par'],cuts=np.array(sorted(r['cuts'])))
