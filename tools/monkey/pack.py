# Everything the game needs of the monkey, in small files: monkey.webp (colour), monkey_n.webp (bumps, and how furry), hair.webp, monkey.bin (shapes, bones, hair cards).  pack.py outfolder
import sys, json, struct, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import texel, coat, ctex, head
from coat import smooth, unit
from scipy.spatial import cKDTree
from PIL import Image
out=sys.argv[1]+'/'; o=OUT; s=texel.load(); d=s['d']; n0=s['n']; P,T,C,uv=s['P'],s['T'],s['C'],s['uv']; N=texel.normals(P,T); BB=[str(b) for b in d['bones']]; AB=[str(b) for b in d['AB']]; M=d['AM']; ib={b:i for i,b in enumerate(AB)}
def free(want=300,gap=12):
    """an empty square in the picture for the eye: x, y, size"""
    m=np.load(o+'raster2048.npz')['tri']>=0; I=np.pad(m.astype(np.int64).cumsum(0).cumsum(1),((1,0),(1,0)))
    for z in range(want,120,-10):
        k=z+2*gap; q=I[k:,k:]-I[:-k,k:]-I[k:,:-k]+I[:-k,:-k]; w=np.argwhere(q==0)
        if len(w): return int(w[0][1])+gap,int(w[0][0])+gap,z
    raise SystemExit('no room for the eye')
EYES=free(); print('eye at',EYES)
# ---------------------------------------------------------------- what each point is made of
part=d['part']; Pb,Pa=P[:n0],P[n0:]; cb=coat.body(Pb,part,d['nose']); kind=np.zeros((len(P),4)); kind[:n0]=cb['cls']; bare=np.zeros((len(P),4)); ao=np.load(o+'ao.npz')
lid=np.linalg.norm(np.stack([np.abs(Pb[:,0])-head.EYE[0],Pb[:,1]-head.EYE[1],Pb[:,2]-head.EYE[2]],1),axis=1); rough=.52-.09*d['nose']; rough=np.where((lid<.0128)&(Pb[:,2]<.012),.24,rough); bare[:n0,3]=rough
AW=d['AW']; Na=N[n0:]; dn=sum(AW[:,i]*(Na@M[i][:3,1]) for i in range(len(AB))); hand=AW[:,5:].sum(1); S0=d['Ashoulder'][:3,3]; E0=M[ib['fore0']][:3,3]; along=np.clip((Pa-E0)@(S0-E0)/((S0-E0)@(S0-E0)),0,1.2); n1=ctex.noise(Pa+3,25,3,1)
mix=lambda k,i,w: k*(1-w[:,None])+np.eye(4)[i]*w[:,None]
k=np.tile(np.eye(4)[3],(len(Pa),1)); k=mix(k,2,smooth(.1,-.8,dn)*(1-hand)*.5); k=mix(k,1,smooth(.34,.72,along+n1*.12)*smooth(-.35,.35,dn+.2)); k=mix(k,2,smooth(.30,.70,along+n1*.12)*smooth(.35,-.35,dn+.2)); k=mix(k,1,smooth(.74,1.0,along+n1*.1)*smooth(0,.6,dn)*.75); kind[n0:]=k
palm=smooth(.10,-.22,dn)*smooth(.35,.75,hand); tip=sum(AW[:,ib[f+'2']] for f in ('thumb','index','middle','ring','pinky')); bare[n0:]=np.stack([smooth(.2,.8,hand),palm,tip,.60-.10*palm-.12*tip],1)
W=np.zeros((len(P),len(BB)+2+len(AB)),np.float32); nb=len(BB)+2; W[:n0,:len(BB)]=d['W']; W[n0:,nb:]=AW                          # two more bones: the eyes
def four(w):                                    # the four bones that pull hardest, in 255ths
    i=np.argsort(-w,1)[:,:4]; v=np.take_along_axis(w,i,1); v/=v.sum(1,keepdims=True); q=np.round(v*255).astype(int); q[:,0]+=255-q.sum(1); return np.where(q>0,i,0).astype(np.uint8),q.astype(np.uint8)
# ---------------------------------------------------------------- shapes
arr={}; rec=lambda name,a: arr.__setitem__(name,np.ascontiguousarray(a)); SIZE=1.3
def shape(name,p,nn,uvs,w,kd,br,tri):
    si,sw=four(w); assert np.abs(p).max()<SIZE; rec(name+'.place',np.round(p/SIZE*32767).astype(np.int16)); rec(name+'.normal',np.round(np.c_[nn,np.zeros(len(nn))]*127).astype(np.int8)); rec(name+'.uv',np.round(np.clip(uvs,0,1)*65535).astype(np.uint16)); rec(name+'.bone',si); rec(name+'.pull',sw); rec(name+'.kind',np.round(np.clip(kd,0,1)*255).astype(np.uint8)); rec(name+'.bare',np.round(np.clip(br,0,1)*255).astype(np.uint8)); rec(name+'.tri',tri.reshape(-1).astype(np.uint16)); print(name,len(p),'points',len(tri),'triangles')
def weld(tid,tuv,base=None):                    # corners that are the same point and the same place in the picture become one
    key=np.c_[tid.reshape(-1),np.round(tuv.reshape(-1,2)*65535).astype(int)]; u,inv=np.unique(key,axis=0,return_inverse=True); return u[:,0],u[:,1:3]/65535,inv.reshape(-1,3)
def eye(a,b):
    """the front of both eyeballs: a rings of b"""
    pp=[];nn=[];uu=[];tt=[];ww=[]; x0,y0,sz=EYES
    for side,bone in ((1,len(BB)),(-1,len(BB)+1)):
        base=len(pp); an=np.r_[0,np.linspace(.22,1.32,a)]; 
        for i,t in enumerate(an):
            for j in range(b if i else 1):
                th=2*np.pi*j/b; q=np.array([np.sin(t)*np.cos(th),np.sin(t)*np.sin(th),-np.cos(t)]); pp.append(q*head.EYE[3]+np.array([side*head.EYE[0],head.EYE[1],head.EYE[2]])); nn.append(q); r=t/1.45*.5; uu.append([(x0+sz*(.5+r*np.cos(th)*side))/2048,1-(y0+sz*(.5-r*np.sin(th)))/2048]); ww.append(bone)
        ring=lambda i,j: base+(0 if i==0 else 1+(i-1)*b+j%b)
        for j in range(b): tt.append([ring(0,0),ring(1,j),ring(1,j+1)])
        for i in range(1,a):
            for j in range(b): tt+=[[ring(i,j),ring(i+1,j),ring(i+1,j+1)],[ring(i,j),ring(i+1,j+1),ring(i,j+1)]]
    pp,nn,uu,tt=np.array(pp),np.array(nn),np.array(uu),np.array(tt); f=np.cross(pp[tt[:,1]]-pp[tt[:,0]],pp[tt[:,2]]-pp[tt[:,0]]); m=(f*nn[tt[:,0]]).sum(1)<0; tt[m]=tt[m][:,::-1]; w=np.zeros((len(pp),W.shape[1])); w[np.arange(len(pp)),ww]=1; kd=np.zeros((len(pp),4)); br=np.zeros((len(pp),4)); br[:,3]=.05; return pp,nn,uu,w,kd,br,tt
def join(A,B): return tuple(np.concatenate([a,b]) for a,b in zip(A[:-1],B[:-1]))+(np.concatenate([A[-1],B[-1]+len(A[0])]),)
isarm=T[:,0]>=n0; full=lambda ids: (P[ids],N[ids],W[ids],kind[ids],bare[ids])
comb=np.load(o+'comb.npz')['at']/[.05,.10];                                # in lengths of the picture of fine hairs
def lod0(m,name):
    key=np.c_[T[m].reshape(-1),np.round(uv[C[m]].reshape(-1,2)*65535).astype(int),np.round(comb[m].reshape(-1,2)*2048).astype(int)]; u,inv=np.unique(key,axis=0,return_inverse=True); assert u[:,3:].min()>=0 and u[:,3:].max()<65536,u[:,3:].max(); cm[name]=u[:,3:]; p,nn,w,kd,br=full(u[:,0]); return p,nn,u[:,1:3]/65535,w,kd,br,inv.reshape(-1,3)
cm={}; tell=lambda name,more=0: rec(name+'.comb',np.r_[cm[name],np.zeros((more,2),int)].astype(np.uint16))
body=lod0(~isarm,'body0'); ey=eye(7,22); shape('body0',*join(body,ey)); tell('body0',len(ey[0])); shape('arm0',*lod0(isarm,'arm0')); tell('arm0')
# your own body, seen from inside your head: nothing above the shoulders
keep=(P[T][:,:,1].max(1)<-.150)&~isarm; own=lod0(keep,'own'); shape('own',*own); tell('own')
L=np.load(o+'lod.npz')
def near(p,m):
    """anything known at the points, for places close to the skin"""
    from numpy.linalg import norm
    tr=T[m]; ce=P[tr].mean(1); kt=cKDTree(ce); _,j=kt.query(p,k=24); best=np.full(len(p),9.); bt=np.zeros(len(p),int); bb=np.zeros((len(p),3))
    for q in range(j.shape[1]):
        t=tr[j[:,q]]; a,b,c=P[t[:,0]],P[t[:,1]],P[t[:,2]]; e0,e1,e2=b-a,c-a,p-a; d00=(e0*e0).sum(1); d01=(e0*e1).sum(1); d11=(e1*e1).sum(1); d20=(e2*e0).sum(1); d21=(e2*e1).sum(1); dd=np.maximum(d00*d11-d01*d01,1e-18); v=(d11*d20-d01*d21)/dd; w=(d00*d21-d01*d20)/dd; bc=np.clip(np.stack([1-v-w,v,w],1),0,1); bc/=bc.sum(1,keepdims=True); h=norm(a*bc[:,:1]+b*bc[:,1:2]+c*bc[:,2:]-p,axis=1); m2=h<best; best[m2]=h[m2]; bt[m2]=j[m2,q]; bb[m2]=bc[m2]
    t=tr[bt]; f=lambda A: (A[t]*bb[:,:,None]).sum(1); return unit(f(N)),f(W),f(kind),f(bare)
for l,(a,b) in ((1,(3,12)),(2,(2,6))):
    for nm,m in (('body',~isarm),('arm',isarm)):
        p,t,u=L[f'{nm}{l}_P'],L[f'{nm}{l}_T'],L[f'{nm}{l}_uv']; nn,w,kd,br=near(p,m); ids,uu,tt=weld(t,u); g=(p[ids],nn[ids],uu,w[ids],kd[ids],br[ids],tt); shape(f'{nm}{l}',*(join(g,eye(a,b)) if nm=='body' else g))
# ---------------------------------------------------------------- hair cards: six points each, everything else once a card
c=np.load(o+'cards.npz'); lin=lambda c: np.where(c<.04045,c/12.92,((np.clip(c,0,1)+.055)/1.055)**2.4)
def cards(name,parts):
    g=lambda k: np.concatenate([c[f'{q}_{k}'] for q in parts]); p=g('P'); r=g('root'); w0=g('W'); w=np.zeros((len(r),W.shape[1])); w[:,:len(BB)]=w0[:,:len(BB)]; w[:,nb:]=w0[:,len(BB):]; m=(r[:,0]<9)&(('arm' in parts)|(True)); nn,_,kd,br=near(r,isarm if 'arm' in parts else ~isarm); si,sw=four(w); rng=np.random.default_rng(3); q=np.arange(len(r))
    if len(parts)>1: q=np.argsort(np.concatenate([(np.arange(len(c[f'{k}_root']))+rng.random())/len(c[f'{k}_root']) for k in parts]),kind='stable')            # any first part is spread over the whole of it
    rec(name+'.place',np.round(p[q]/SIZE*32767).astype(np.int16).reshape(-1,3)); rec(name+'.uv',np.round(np.clip(g('U')[q],0,1)*65535).astype(np.uint16).reshape(-1,2)); rec(name+'.normal',np.round(np.c_[unit(g('N')[q][:,0]),np.zeros(len(r))]*127).astype(np.int8)); rec(name+'.tint',np.round(np.c_[np.sqrt(lin(g('C')[q])),g('keep')[q]]*255).astype(np.uint8)); rec(name+'.bone',si[q]); rec(name+'.pull',sw[q]); rec(name+'.kind',np.round(kd[q]*255).astype(np.uint8)); rec(name+'.bare',np.round(np.clip(br[q],0,1)*255).astype(np.uint8)); print(name,len(r),'cards')
cards('fur',('head','trunk','tail')); cards('armfur',('arm',))
# ---------------------------------------------------------------- the pictures
col=np.asarray(Image.open(o+'t_col.png')).astype(np.float32)/255; nr=np.asarray(Image.open(o+'t_nrm.png')).astype(np.float32)/255; q=np.load(o+'paint1.npz'); r=np.load(o+'raster2048.npz'); m=r['tri']>=0; from scipy.ndimage import distance_transform_edt, gaussian_filter
f=np.zeros(m.shape,np.float32); f[m]=np.clip(q['fur']*.35+q['cov']*.75,0,1); idx=distance_transform_edt(~m,return_distances=False,return_indices=True); f=f[idx[0],idx[1]]; nr[:,:,2]=f; col=col.copy()
x0,y0,sz=EYES; g=(np.arange(sz)+.5)/sz*2-1; X,Y=np.meshgrid(g,-g); an=np.hypot(X,Y)*1.45; th=np.arctan2(Y,X); q3=np.stack([np.cos(th)*3,np.sin(th)*3,an*.6],-1).reshape(-1,3); fib=ctex.noise(q3,5,3,3).reshape(an.shape); fib2=ctex.noise(q3*[1,1,.4],13,2,4).reshape(an.shape); q4=np.stack([X,Y,0*X],-1).reshape(-1,3); cl=ctex.noise(q4,4,3,5).reshape(an.shape); pu=.325+.012*fib; ir=.625
iris=np.array([.262,.138,.058])[None,None]*(1+.34*fib+.24*fib2)[...,None]; iris=iris*(1+.45*np.exp(-((an-.395)/.05)**2))[...,None]*(1-.60*smooth(.50,.615,an))[...,None]; iris=iris*(1-.55*np.exp(-((an-pu)/.022)**2))[...,None]
scl=np.array([.115,.066,.047])[None,None]*(1+.35*cl+.15*fib2)[...,None]*(1-.35*smooth(.95,1.35,an))[...,None]+np.array([.10,.02,.015])[None,None]*(smooth(.75,1.2,an)*np.clip(np.abs(np.sin(th*2+cl*3)),0,1)**9)[...,None]
e=iris*(1-smooth(ir-.02,ir+.03,an))[...,None]+scl*smooth(ir-.02,ir+.03,an)[...,None]; e=e*(1-.55*np.exp(-((an-ir)/.05)**2))[...,None]; e=e*smooth(pu-.012,pu+.014,an)[...,None]+np.array([.018,.013,.012])*(1-smooth(pu-.012,pu+.014,an))[...,None]
col[y0-8:y0+sz+8,x0-8:x0+sz+8]=np.pad(np.clip(e,0,1),((8,8),(8,8),(0,0)),'edge'); nr[y0-8:y0+sz+8,x0-8:x0+sz+8]=[.5,.5,0]
sv=lambda a,n,q: (Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(out+n,quality=q,method=6),print(n,round(__import__('os').path.getsize(out+n)/1024),'KB')); sv(col,'monkey.webp',84); sv(nr,'monkey_n.webp',86)
h=np.asarray(Image.open(o+'hair.png')).astype(np.float32)/255; h=np.stack([h[...,0],h[...,3],h[...,0]*0],2); sv(h,'hair.webp',88); sv(np.asarray(Image.open(o+'fine.png')).astype(np.float32)/255,'fur.webp',82)
# how bright the natural fur is in each kind of place, so that dye can keep its light and shade
cb=gaussian_filter(lin(col),(6,6,0)); l=cb@[.3,.6,.1]; ids,u,_=weld(T,uv[C]); xy=np.clip(np.stack([u[:,0]*2048,2048-u[:,1]*2048],1).astype(int),0,2047); lv=l[xy[:,1],xy[:,0]]; fv=f[xy[:,1],xy[:,0]]; kv=kind[ids]; ref=[float((lv*kv[:,i]*(fv>.7)*(kv[:,i]>.8)).sum()/max((kv[:,i]*(fv>.7)*(kv[:,i]>.8)).sum(),1e-9)) for i in range(4)]; hs=kind[ids][:,0]*0+bare[ids][:,0]; bv=(hs>.9)&(fv<.2); refh=[float(np.median(lv[bv&(bare[ids][:,1]<.2)])),float(np.median(lv[bv&(bare[ids][:,1]>.8)]))]; print('light',np.round(ref,3),'hand',np.round(refh,3))
# ---------------------------------------------------------------- bones and the file
from hand import Rig, FINGERS
import skin
R=Rig(); loc={k:v.T.reshape(-1).round(6).tolist() for k,v in R.loc.items()}; rest={b:M[i].T.reshape(-1).round(6).tolist() for i,b in enumerate(AB)}; at={k:[float(np.round(x,5)) for x in v] for k,v in skin.AT.items()}; tl=d['tail']; at|={f'tail{b}':[float(np.round(np.interp(b*(len(tl)-1)/4.999,np.arange(len(tl)),tl[:,j]),5)) for j in range(3)] for b in range(5)}
index={}; blob=b''
for k,a in arr.items():
    if len(blob)%4: blob+=b'\0'*(4-len(blob)%4)
    index[k]=[{'int16':'i2','int8':'i1','uint8':'u1','uint16':'u2'}[str(a.dtype)],len(blob),int(a.size)]; blob+=a.tobytes()
js=json.dumps(dict(size=SIZE,arrays=index,body=BB+['eyeR','eyeL'],arm=AB,at=at|dict(eyeR=[float(x) for x in head.EYE[:3]],eyeL=[-float(head.EYE[0]),*[float(x) for x in head.EYE[1:3]]]),shoulder=[float(np.round(x,5)) for x in S0],loc=loc,rest=rest,light=[round(x,4) for x in ref],hand=[round(x,4) for x in refh],tip={f:round(float(np.linalg.norm(M[ib[f+'2']][:3,3]-M[ib[f+'1']][:3,3])*.80),5) for f in FINGERS}),separators=(',',':')).encode(); js+=b' '*(-(len(js)+4)%4)
open(out+'monkey.bin','wb').write(struct.pack('<I',len(js))+js+blob); print('monkey.bin',round((len(js)+len(blob)+4)/1024),'KB, of it the index',round(len(js)/1024,1))
