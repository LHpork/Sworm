# Head, body and tail put together into one skin, with the bones each point follows. Metres, 0 between the eyes, looking towards -z.
import sys, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import head, trunk
smooth=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
CUT=((0,-.1235,.080),(0,-.955,.30))            # where the head stops: a point and the way down
BONES=['hips','chest','neck','head','jaw','nose0','nose1','lidUR','lidUL','lidDR','lidDL','tail0','tail1','tail2','tail3','tail4']
AT=dict(hips=(0,-.545,.075),chest=(0,-.40,.085),neck=(0,-.195,.096),head=(0,-.068,.082),jaw=(0,-.045,.060),nose0=(0,-.018,-.010),nose1=(0,-.066,-.040),lidUR=head.EYE[:3],lidUL=(-head.EYE[0],*head.EYE[1:3]),lidDR=head.EYE[:3],lidDL=(-head.EYE[0],*head.EYE[1:3]))
def clip(P,F,o,n,extra):
    """keeps what lies above the plane; gives back the points, faces and the loop of new points round the cut"""
    o,n=np.array(o),np.array(n,float); n/=np.linalg.norm(n); d=(P-o)@n; pts=[]; ex=[]; cut={}; F2=[]; edges={}; base=len(P)
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in cut: t=d[a]/(d[a]-d[b]); cut[k]=base+len(pts); pts.append(P[a]+(P[b]-P[a])*t); ex.append(extra[a]+(extra[b]-extra[a])*t)
        return cut[k]
    for f in F:
        if all(d[i]<=0 for i in f): F2.append(list(f)); continue
        if all(d[i]>0 for i in f): continue
        g=[];e=[]
        for a,b in zip(f,f[1:]+f[:1]):
            if d[a]<=0: g.append(a)
            if (d[a]<=0)!=(d[b]<=0): m=mid(a,b); g.append(m); e.append((m,d[a]<=0))
        if len(g)<3: continue
        F2.append(g)
        if len(e)==2: a=[m for m,out in e if out][0]; b=[m for m,out in e if not out][0]; edges[a]=b
    # the loops; the longest is the neck
    loops=[]; left=dict(edges)
    while left:
        s=next(iter(left)); l=[s]; c=left.pop(s)
        while c!=s and c in left: l.append(c); c=left.pop(c)
        loops.append(l)
    return np.r_[P,np.array(pts)],F2,max(loops,key=len),np.r_[extra,np.array(ex)],cut
def zipper(A,B,PA,PB):
    """triangles between two loops that both start at the back and go the same way round"""
    a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[PA,PA[:1]],axis=0),axis=1))]; b=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[PB,PB[:1]],axis=0),axis=1))]; a/=a[-1]; b/=b[-1]; i=j=0; T=[]
    while i<len(A) or j<len(B):
        if j>=len(B) or (i<len(A) and a[i+1]<=b[j+1]): T.append([A[i%len(A)],A[(i+1)%len(A)],B[j%len(B)]]); i+=1
        else: T.append([A[i%len(A)],B[(j+1)%len(B)],B[j%len(B)]]); j+=1
    return T
def build():
    r=head.build(); P,F=r['P'],r['F']; n=len(P); W=r['mh']['W']; big=np.zeros(len(r['mh']['V']))
    def mw(names): 
        w=big.copy()
        for k in names: i,x=W[k]; w[i]+=x
        return np.where(r['src']>=0,w[np.maximum(r['src'],0)],0)
    ex=np.stack([r['nose'],r['hole'],mw(['jaw','oris01','oris03.L','oris03.R'] if 'oris01' in W else ['jaw']),mw([k for k in W if k[:4]=='tong'])],1)
    P,F,loop,ex,cut=clip(P,F,CUT[0],CUT[1],ex); cuts=set(r['cuts']); d=(P-np.array(CUT[0]))@np.array(CUT[1]); cuts|={(a if d[a]<=0 else b,m) for (a,b),m in cut.items() if (a,b) in cuts}
    R,pole=trunk.rings(CUT); nr,ns=R.shape[:2]; base=len(P); grid=base+np.arange(nr*ns).reshape(nr,ns); P=np.r_[P,R.reshape(-1,3),pole[None]]; part=np.r_[np.zeros(base,int),np.ones(nr*ns+1,int)]; ex=np.r_[ex,np.zeros((nr*ns+1,4))]
    # both loops start at the back and go round over +x
    l=np.array(loop); q=P[l]-P[l].mean(0); ang=np.arctan2(q[:,0],q[:,2])%(2*np.pi); 
    if np.median(np.diff(ang))<0: l=l[::-1]; ang=ang[::-1]
    k=int(np.argmin(ang)); l=np.roll(l,-k); top=grid[0]
    T=zipper(l.tolist(),top.tolist(),P[l],P[top])
    quad=[[int(grid[i][j]),int(grid[i][(j+1)%ns]),int(grid[i+1][(j+1)%ns]),int(grid[i+1][j])] for i in range(nr-1) for j in range(ns)]+[[int(grid[-1][j]),int(grid[-1][(j+1)%ns]),base+nr*ns] for j in range(ns)]
    # the same side out as the head has
    v=lambda f: np.cross(P[f[1]]-P[f[0]],P[f[2]]-P[f[0]]); mid=P[quad[0]].mean(0); s=np.sign(v(quad[0])@(mid-[0,mid[1],.09])); quad=quad if s>0 else [f[::-1] for f in quad]
    t=T[0]; mid=P[t].mean(0); T=T if np.median([np.sign(v(t)@(P[t].mean(0)-[0,P[t].mean(0)[1],.09])) for t in T])>0 else [f[::-1] for f in T]
    tl,line,dr=trunk.tail(); a,b=tl.shape[:2]; tb=len(P); g=tb+np.arange(a*b).reshape(a,b); P=np.r_[P,tl.reshape(-1,3),line[-1:]+dr[-1:]*.004]; tq=[[int(g[i][j]),int(g[i][(j+1)%b]),int(g[i+1][(j+1)%b]),int(g[i+1][j])] for i in range(a-1) for j in range(b)]+[[int(g[-1][j]),int(g[-1][(j+1)%b]),tb+a*b] for j in range(b)]
    f=tq[b*4]; tq=tq if v(f)@(P[f].mean(0)-line[4])>0 else [f[::-1] for f in tq]; part=np.r_[part,np.full(a*b+1,2)]; ex=np.r_[ex,np.zeros((a*b+1,4))]
    F=F+T+quad+tq; live=np.array(sorted({i for f in F for i in f})); new=-np.ones(len(P),int); new[live]=np.arange(len(live)); F=[[int(new[i]) for i in f] for f in F]
    col=ns*11//32                          # the body's own picture is cut down one side, under the arm; the tail's underneath
    cuts|={(int(a),int(b)) for a,b in zip(l,np.roll(l,-1))}|{(int(grid[i][col]),int(grid[i+1][col])) for i in range(nr-1)}|{(int(grid[-1][col]),base+nr*ns)}|{(int(g[i][b//2]),int(g[i+1][b//2])) for i in range(a-1)}
    near=l[np.argmin(np.linalg.norm(P[l]-P[grid[0][col]],axis=1))]; cuts|={(int(near),int(t)) for f in T if near in f for t in [grid[0][col]] if t in f}
    cuts={(int(min(new[a],new[b])),int(max(new[a],new[b]))) for a,b in cuts if new[a]>=0 and new[b]>=0}
    # no crease where head and body meet: the skin there is ironed until it runs on smoothly
    P=P[live]; import scipy.sparse as sp; I=[a for f in F for a in f]; J=[b for f in F for b in f[1:]+f[:1]]; A=sp.csr_matrix((np.ones(2*len(I)),(I+J,J+I)),(len(P),len(P))); A.data[:]=1; A=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
    from scipy.spatial import cKDTree; dist=cKDTree(P[new[l]]).query(P)[0]; w=np.exp(-(dist/.030)**2)*(part[live]<2)*smooth(-.103,-.118,P[:,1]+1.2*np.clip(.03-P[:,2],0,.1)); w=w[:,None]
    for _ in range(160): P=P+w*.6*(A@P-P)
    return dict(P=P,F=F,part=part[live],ex=ex[live],loop=new[l],grid=new[grid],tail=line,taildir=dr,cuts=cuts)
def weights(s):
    P,part,ex=s['P'],s['part'],s['ex']; w=np.zeros((len(P),len(BONES))); i={b:k for k,b in enumerate(BONES)}; y=P[:,1]; h=part==0; t=part==1; z=P[:,2]
    # how far up the neck, measured along the slanted neck: 0 at the chest, 1 in the head
    up=np.where(h,smooth(-.150,-.075,y+(z-.085)*.35),0); up=np.maximum(up,np.where(h,smooth(.075,.045,z),0)); neck=smooth(-.235,-.150,y)
    w[:,i['head']]=up; w[:,i['neck']]=(1-up)*neck; low=(1-up)*(1-neck); c=smooth(-.56,-.36,y); w[:,i['chest']]=low*c; w[:,i['hips']]=low*(1-c)
    jaw=np.clip(ex[:,2],0,1)*h; w[:,i['jaw']]=w[:,i['head']]*jaw; w[:,i['head']]*=1-jaw
    # the nose hangs loose, more towards its tip
    n=ex[:,0]; a=smooth(-.012,-.055,y)*n; b=smooth(-.050,-.092,y)*n; m=w[:,i['head']].copy(); w[:,i['nose1']]=m*b*.95; w[:,i['nose0']]=m*(a-b*.95).clip(0); w[:,i['head']]=m*(1-np.maximum(a,b*.95))
    # lids: only what lies close to the edges of the opening
    for s2,u,d in ((1,'lidUR','lidDR'),(-1,'lidUL','lidDL')):
        q=P-np.array([head.EYE[0]*s2,head.EYE[1],head.EYE[2]]); r=np.linalg.norm(q,axis=1); k=(1-smooth(.0132,.0185,r))*(q[:,2]<.002)*h; e=np.arcsin(np.clip(q[:,1]/np.maximum(r,1e-6),-1,1)); side=1-smooth(.7,1.12,np.abs(np.arctan2(q[:,0],-q[:,2])))
        for bone,kk in ((u,k*(q[:,1]>-.0002)*(1-smooth(.62,1.25,e))),(d,k*(q[:,1]<=-.0002)*(1-smooth(.55,1.1,-e)))): kk=kk*side; w[:,i[bone]]=w[:,i['head']]*kk; w[:,i['head']]*=1-kk
    tl=part==2; w[tl]=0; L=s['tail']; k=np.linalg.norm(P[tl][:,None]-L[None],axis=2).argmin(1)/(len(L)-1)*4.999; b=np.floor(k).astype(int); f=k-b; f=f*f*(3-2*f); ids=np.where(tl)[0]; w[ids,i['tail0']+b]=1-f; m=b<4; w[ids[m],i['tail0']+b[m]+1]=f[m]; w[ids[~m],i['tail4']]=1
    return w/w.sum(1,keepdims=True)
if __name__=='__main__':
    import json
    s=build(); w=weights(s); P,F=s['P'],np.array([f if len(f)==4 else f+[f[-1]] for f in s['F'] if len(f)<5]+[g for f in s['F'] if len(f)>4 for g in ([f[0],f[1],f[2],f[3]],[f[0],f[3],f[4],f[4]])]); print(len(P),'points',len(F),'faces',P.min(0),P.max(0))
    rng=np.random.default_rng(4); col=rng.random((len(BONES),3))*.75+.15; C=w@col
    v=[dict(eye=[0,-.2,-1.9],to=[0,-.28,.05],lens=75),dict(eye=[-1.3,.05,-1.3],to=[0,-.28,.05],lens=75),dict(eye=[-1.9,-.2,.1],to=[0,-.28,.12],lens=75),dict(eye=[-1.1,.2,1.5],to=[0,-.28,.1],lens=75)]
    for q in v: q['show']=['h']
    np.savez(sys.argv[1],P_h=P,F_h=F,C_h=C,views=json.dumps(v),cols=2)
