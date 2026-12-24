# The head: the free human one pulled into a male proboscis monkey's by moving marked points; everything between follows smoothly.
# Its own frame: 0 between the eyes, metres, looking towards -z.
import sys, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import mh
# centimetres: on the human (nearest point is used) -> on the monkey. Right side; the left follows.
MARKS=[
 # middle line, crown to chin
 ((0,12.1,8.5),(0,7.0,7.4)),((0,11.3,5.8),(0,6.7,5.0)),((0,9.3,3.0),(0,5.9,2.6)),((0,7.3,1.6),(0,4.7,.7)),((0,4.9,.5),(0,3.3,-.6)),((0,2.8,.2),(0,2.1,-1.2)),((0,1.4,.3),(0,1.1,-1.15)),((0,.4,.4),(0,.45,-1.05)),
 ((0,-5.6,-.2),(0,-8.55,-4.75)),((0,-6.3,-.4),(0,-9.2,-4.8)),((0,-6.8,0),(0,-9.65,-4.5)),((0,-7.0,0),(0,-9.75,-4.4)),((0,-7.6,-.1),(0,-10.3,-4.4)),((0,-8.3,.5),(0,-10.9,-3.8)),((0,-9.6,.5),(0,-11.9,-3.0)),((0,-10.8,1.2),(0,-12.6,-1.6)),((0,-11.3,2.6),(0,-12.9,.4)),((0,-11.2,5.2),(0,-12.8,3.4)),((0,-12.1,8),(0,-13.9,4.9)),
 ((0,11.6,12.4),(0,6.4,11.0)),((0,6,18.4),(0,3.3,14.4)),((0,0,18.7),(0,-1.5,15.5)),((0,-5,16.7),(0,-6,16.6)),((0,-11,17.2),(0,-12,18.6)),
 # skull
 ((6.9,4,8),(6.7,2.7,7.3)),((7.4,3,11),(7.1,1.9,10.4)),((6.3,8.2,9),(5.4,5.3,8.4)),((4.2,10.6,8),(3.6,6.4,7.6)),((4.5,5.5,3),(4.4,3.5,1.1)),((3.2,2,1.1),(2.6,1.65,-.75)),((5,1.8,2.6),(4.3,1.35,1.0)),((1.6,2.2,.5),(1.3,1.9,-1.15)),((6,1,16),(5.6,-.5,13.2)),((5,8.5,13.5),(4.5,4.8,11.5)),
 # eyes
 ((1.55,-.1,1.9),(1.22,-.16,.42)),((5.3,0,2.9),(3.75,0,1.05)),((3.1,1.3,1.1),(2.4,1.18,-.42)),((3.2,-1.35,1.5),(2.45,-1.22,-.02)),((3.08,0,4.6),(2.35,0,2.6)),((3.08,1.5,3.1),(2.35,1.2,1.35)),((3.08,-1.5,3.1),(2.35,-1.2,1.35)),
 # cheeks, muzzle, jaw
 ((5,-2.5,2.6),(4.7,-2.6,1.0)),((3.2,-2.3,1.6),(3.0,-2.5,-.75)),((3.4,-3.6,1.5),(3.7,-4.6,-1.3)),((2.55,-5.3,.7),(3.3,-8.0,-3.3)),
 ((2.6,-6.8,1.2),(4.0,-9.35,-2.1)),((1.4,-6.3,.1),(2.2,-9.2,-4.2)),((1.4,-6.75,.1),(2.2,-9.62,-4.05)),((1.4,-6.95,.2),(2.2,-9.72,-4.0)),((1.4,-7.4,.3),(2.2,-10.15,-3.8)),((3.5,-5.8,1.6),(4.6,-7.9,-1.5)),((4.6,-5.5,3),(5.5,-6.6,1.0)),((4.5,-8,3.2),(5.0,-9.9,.8)),((2.2,-10,1.6),(2.7,-12.0,-1.4)),((5.6,-7,7.2),(7.1,-8,5.4)),((3.5,-10.2,5),(4.4,-12.5,2.7)),((3.2,-7.8,1.9),(3.9,-10.4,-1.6)),
 # ears, neck
 ((7,-1.5,9.5),(7.0,-.6,9.0)),((7.9,.5,10.8),(7.5,1.0,10.6)),((7.2,-4.5,9.7),(7.4,-2.7,9.6)),((8.7,-1,11.6),(7.9,-.4,11.5)),((5,-9,12),(8.0,-9.5,11.2)),((4.6,-12,12.5),(8.9,-12.7,11.2)),
]
# Where the nose begins on the human (seen from the front) and on the monkey, from the top round the right side to the bottom. Then its middle line with how fat it is.
PATCH=[(0,.12),(.45,-.2),(.78,-.9),(1.08,-1.7),(1.34,-2.5),(1.66,-3.0),(1.9,-3.7),(1.95,-4.3),(1.62,-4.74),(1.0,-4.87),(.5,-4.83),(0,-4.94)]
EDGE=[(0,.15,-1.08),(.72,-.4,-.95),(1.3,-1.4,-.92),(1.68,-2.6,-1.25),(1.88,-4.0,-1.9),(1.95,-5.4,-2.75),(1.8,-6.6,-3.5),(1.4,-7.35,-4.02),(.75,-7.75,-4.35),(0,-7.85,-4.4)]
CORE=[((0,.3,.15),1.05),((0,-1.6,-.5),1.28),((0,-3.6,-1.8),1.46),((0,-5.6,-3.35),1.58),((0,-7.3,-4.6),1.82),((0,-8.7,-5.35),2.14),((0,-9.45,-5.6),2.24)]; WIDE=1.14
def nose_far(p):
    """how far a point is from the skin of the nose, below 0 inside"""
    q=p/[WIDE,1,1]; c=np.array([a for a,_ in CORE])/100; r=np.array([b for _,b in CORE])/100; d=[]
    for i in range(len(c)-1):
        ab=c[i+1]-c[i]; h=np.clip((q-c[i])@ab/(ab@ab),0,1); h2=h*h*(3-2*h); d.append(np.linalg.norm(q-c[i]-h[:,None]*ab,axis=1)-(r[i]+(r[i+1]-r[i])*h2))
    d=np.array(d); k=.0016; m=d.min(0); return m-k*np.log(np.exp(-(d-m)/k).sum(0))
def onto(p,n=6):
    for _ in range(n):
        e=1e-4; g=np.stack([(nose_far(p+[e*(i==j) for j in range(3)])-nose_far(p-[e*(i==j) for j in range(3)]))/(2*e) for i in range(3)],1); p=p-g*(nose_far(p)/np.maximum((g*g).sum(1),.2))[:,None]
    return p
def spline(pts,t):
    from scipy.interpolate import CubicSpline
    pts=np.array(pts,float); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; s/=s[-1]; return CubicSpline(s,pts)(t)
def nose(P,F):
    """The bit of skin that is the nose, laid out as a disc and then drawn over the new nose. Gives the points, their places, and the rim."""
    half=np.array(PATCH); G=np.r_[half,(half*[-1,1])[::-1]]/100; ins=np.zeros(len(P),bool)
    for (x0,y0),(x1,y1) in zip(G,np.roll(G,-1,0)): c=(y0>P[:,1])!=(y1>P[:,1]); ins^=c&(P[:,0]<(x1-x0)*(P[:,1]-y0)/np.where(c,y1-y0,1)+x0)
    ins&=(P[:,2]<.026)&(P[:,1]>-.05); near={}
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]): near.setdefault(a,set()).add(b); near.setdefault(b,set()).add(a)
    tip0=int(np.argmin(P[:,2]+np.abs(P[:,0]))); seen={tip0}; todo=[tip0]              # only what hangs together with the tip: not the inside of the mouth
    while todo:
        for j in near[todo.pop()]:
            if ins[j] and j not in seen: seen.add(j); todo.append(j)
    ins=np.isin(np.arange(len(P)),list(seen))
    ff=[f for f in F if any(ins[i] for i in f)]; 
    from collections import Counter,defaultdict
    ec=Counter(); 
    for f in ff:
        for a,b in zip(f,f[1:]+f[:1]): ec[(a,b)]+=1
    nx={a:b for (a,b) in ec if (b,a) not in ec}; st=max(nx,key=lambda i:P[i,1]-abs(P[i,0])*5); loop=[st]
    while nx[loop[-1]]!=st: loop.append(nx[loop[-1]])
    assert len(loop)==len(nx),(len(loop),len(nx)); loop=np.array(loop)
    if P[loop[len(loop)//4],0]<0: loop=np.r_[loop[:1],loop[1:][::-1]]
    # round the rim by how far along it is, top to bottom, the same on both sides
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[np.r_[loop,loop[:1]]],axis=0),axis=1))]; bot=int(np.argmin(P[loop,1]+np.abs(P[loop,0])*5)); ang=np.where(np.arange(len(loop))<=bot,s[:-1]/s[bot]*.5,.5+(s[:-1]-s[bot])/(s[-1]-s[bot])*.5)
    n=len(loop); h=np.where(ang<=.5,ang*2,2-ang*2); rim=spline(EDGE,h)/100; rim[:,0]*=np.where(ang<=.5,1,-1); rim[[0,bot],0]=0
    # lines from the rim to the tip, over the new nose; rings across them
    tip=np.array([0,-.1005,-.0782]); q=rim.copy(); steps=[q]
    for k in range(500):
        d=tip-q; far=np.linalg.norm(d,axis=1,keepdims=True); q=np.where(far>.0005,onto(q+d/np.maximum(far,1e-6)*np.minimum(far,.0005),2),tip); steps.append(q)
        if (far<=.0005).all(): break
    ST=np.stack(steps,1); rings=np.zeros((RINGS,n,3)); g=(np.arange(RINGS)+1)/(RINGS+1)
    for i in range(n): l=ST[i]; z=np.r_[0,np.cumsum(np.linalg.norm(np.diff(l,axis=0),axis=1))]; rings[:,i]=np.stack([np.interp(g*z[-1],z,l[:,j]) for j in range(3)],1)
    # nostrils
    X=np.r_[rings.reshape(-1,3),tip[None]]; e=1e-4; N=np.stack([(nose_far(X+[e*(i==j) for j in range(3)])-nose_far(X-[e*(i==j) for j in range(3)]))/(2*e) for i in range(3)],1); N/=np.linalg.norm(N,axis=1,keepdims=True)
    hole=np.zeros(len(X))
    for sx in (1,-1): r=(X-np.array([sx*.0088,-.1065,-.0505]))/[.0036,.0060,.0062]; hole=np.maximum(hole,np.exp(-(r**2).sum(1)))
    X=X-N*(hole*.0062)[:,None]
    base=len(P); K=[loop.tolist()]+[[base+r*n+i for i in range(n)] for r in range(RINGS)]; nf=[[K[r][i],K[r][(i+1)%n],K[r+1][(i+1)%n],K[r+1][i]] for r in range(RINGS) for i in range(n)]+[[K[-1][i],K[-1][(i+1)%n],base+len(X)-1] for i in range(n)]
    f0=np.array([X[i-base] if i>=base else rim[loop.tolist().index(i)] for i in nf[n*3+n//2]]); fn=np.cross(f0[1]-f0[0],f0[2]-f0[0]); mid=f0.mean(0)[None]; out=nose_far(mid+fn/np.linalg.norm(fn)*.001)[0]>nose_far(mid)[0]
    if not out: nf=[x[::-1] for x in nf]
    nose_cuts=[(K[r][i],K[r][(i+1)%n]) for r in (0,) for i in range(n)]+[(K[r][bot],K[r+1][bot]) for r in range(RINGS)]+[(K[-1][bot],base+len(X)-1)]
    gone=set(map(tuple,ff)); return X,nf,loop,rim,[f for f in F if tuple(f) not in gone],hole,nose_cuts
RINGS=13
def rbf(A,B,X,smooth=0.):
    """the smoothest move that takes every A to its B, applied to X"""
    n=len(A); K=np.linalg.norm(A[:,None]-A[None],axis=2); K+=np.eye(n)*smooth; Q=np.c_[np.ones(n),A]; M=np.block([[K,Q],[Q.T,np.zeros((4,4))]]); w=np.linalg.solve(M,np.r_[B-A,np.zeros((4,3))]); return X+np.linalg.norm(X[:,None]-A[None],axis=2)@w[:n]+np.c_[np.ones(len(X)),X]@w[n:]
def soften(Q,F,loop,hole):
    """rounds off the crease where the nose leaves the face: much at the top, hardly at all where the bulb hangs free"""
    import scipy.sparse as sp; n=len(Q); I=[];J=[]
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]): I+=[a,b]; J+=[b,a]
    A=sp.csr_matrix((np.ones(len(I)),(I,J)),(n,n)); A.data[:]=1; A=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
    d=np.linalg.norm(Q[:,None]-Q[loop][None],axis=2).min(1); w=np.exp(-(d/.0085)**2)*np.clip((Q[:,1]+.082)/.03,0.12,1)
    w=np.maximum(w,.55*np.exp(-(((np.abs(Q[:,0])-.031)/.011)**2+((Q[:,1]+.062)/.017)**2))); w*=np.clip((np.linalg.norm(np.abs(Q)*[1,0,0]+Q*[0,1,1]-[EYE[0],EYE[1],.001],axis=1)-.0125)/.006,0,1); w=w[:,None]
    for k in range(30): Q=Q+w*.5*(A@Q-Q); Q=Q-w*.36*(A@Q-Q)
    return Q
EYE=(.0235,-.0003,.0122,.0122)            # where the right eyeball is and how big
LID=(.97,.47,.45,-.05)                    # half the opening's width; how far up and down it goes from its middle, and where that is
def lid_rings(P,F):
    """the three loops of points round the opening of the eye at +x: inner edge, edge, outer edge of the lids"""
    fv={}
    for k,f in enumerate(F):
        for a in f: fv.setdefault(a,[]).append(k)
    deep=[i for i in fv if abs(P[i][0]-.0308)<.006 and abs(P[i][1])<.006 and .01<P[i][2]<.08]; st=max(deep,key=lambda i:P[i][2]); seen={st}; ring=[st]; out=[]
    for k in range(13):
        ring=sorted({j for i in ring for f in fv[i] for j in F[f]}-seen); seen|=set(ring); out.append(ring)
    return [np.array(o) for o in out[10:13]]
def build(folder=MH,marks=MARKS):
    m=mh.load(folder); P=m['V']-[0,.7284,-.155]; W=m['W']; hw=np.zeros(len(P))
    for k in W:
        if k in('head','jaw','neck01','neck02','neck03') or k[:4] in('eye.','leva','ocul','orbi','oris','riso','spec','tong'): i,x=W[k]; hw[i]+=x
    F=[f for f in m['F'] if all(hw[i]>.5 for i in f)]; used=np.array(sorted({i for f in F for i in f})); new=-np.ones(len(P),int); new[used]=np.arange(len(used)); F=[[int(new[i]) for i in f] for f in F]; P=P[used]; F0=F
    NX,NF,loop,rim,F,hole,cuts=nose(P,F)
    ft={}                                  # where the free body's own picture is cut
    for q,t in zip(m['F'],m['FT']):
        if not all(new[i]>=0 for i in q): continue
        for k in range(4):
            a,b=int(new[q[k]]),int(new[q[(k+1)%4]]); ta,tb=t[k],t[(k+1)%4]; e=(min(a,b),max(a,b)); u=(ta,tb) if a<b else (tb,ta)
            if e in ft and ft[e]!=u: cuts.append(e)
            ft[e]=u
    A=[];B=[]
    for a,b in marks:
        for s in ((1,) if a[0]==0 else (1,-1)):
            t=np.array(a)*[s,1,1]/100; c=np.abs(P[:,0])<1e-5 if a[0]==0 else np.ones(len(P),bool); ids=np.where(c)[0]; i=ids[np.argmin(np.linalg.norm(P[ids]-t,axis=1))]; A.append(P[i]); B.append(np.array(b)*[s,1,1]/100)
    # the edges of the eyelids lie on the eyeball, in an opening of their own shape
    lids={}
    for s in (1,-1):
        for k,ring in enumerate(lid_rings(P*[s,1,1],F0)):
            q=P[ring]*[s,1,1]*100; c=np.array([3.18,.02]); dx=(q[:,0]-c[0])/1.21; dy=(q[:,1]-c[1])/np.where(q[:,1]>c[1],.47,.46); up=q[:,1]>c[1]; dx=np.clip(dx,-1.02,1.02); y=np.sign(dy)*np.abs(dy)**.72*np.where(up,LID[1],LID[2])+LID[3]; x=EYE[0]*100+LID[0]*dx; r=EYE[3]*100+(.015,.05,.12)[k]; z=EYE[2]*100-np.sqrt(np.maximum(r*r-(x-EYE[0]*100)**2-(y-EYE[1]*100)**2,.01)); lids[s,k]=ring; A+=list(P[ring]); B+=list(np.stack([x*s,y,z],1)/100)
    A,B=np.array(A),np.array(B)
    A,B=np.r_[A,P[loop]],np.r_[B,rim]; u=np.unique(A.round(6),axis=0,return_index=True)[1]; 
    if len(u)<len(A): print('marks that fell on the same point:',[i for i in range(len(A)) if i not in set(u.tolist())])
    A,B=A[u],B[u]; Q=rbf(A,B,P); Q[loop]=rim; n0=len(P); Q=np.r_[Q,NX]; F=F+NF; tag=np.r_[np.zeros(n0),np.ones(len(NX))]; hole=np.r_[np.zeros(n0),hole]
    seen=np.r_[np.load(OUT+'seen.npy')[used],np.ones(len(NX))]; F=[f for f in F if any(seen[i]>.03 for i in f)]
    live=np.array(sorted({i for f in F for i in f})); new=-np.ones(len(Q),int); new[live]=np.arange(len(live)); F=[[int(new[i]) for i in f] for f in F]; Q=Q[live]; tag=tag[live]; hole=hole[live]; src=np.r_[used,-np.ones(len(NX),int)][live]
    Q=soften(Q,F,new[loop],hole); cuts={(int(min(new[a],new[b])),int(max(new[a],new[b]))) for a,b in cuts if new[a]>=0 and new[b]>=0}
    return dict(P=Q,F=F,src=src,nose=tag,hole=hole,mh=m,cuts=cuts)
if __name__=='__main__':
    from flat import *
    r=build(); P,F=r['P'],r['F']; box=(-.10,-.15,.10,.09); a=draw(P,F,('-x','y','-z'),box,800,wire=len(sys.argv)>1); b=draw(P,F,('-z','y','x'),(-.165,-.15,.085,.09),1000,wire=True); beside([a,b]).save(OUT+'head.png')
    np.savez(OUT+'head.npz',P=P,F=np.array([f if len(f)==4 else f+[f[-1]] for f in F]),src=r['src'],nose=r['nose'],hole=r['hole'])
