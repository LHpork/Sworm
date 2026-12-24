# Draws a shape flat on, with a grid in centimetres, so that places on it can be read off. Quick: no Blender.
import numpy as np
from PIL import Image, ImageDraw
def draw(P,F,axes,box,size,light=(.35,.5,.8),color=(200,170,150),grid=True,wire=False,C=None):
    """axes: (right, up, towards the eye) as signed letters like 'x','-z'"""
    ax=lambda s: (-1 if s[0]=='-' else 1)*P[:,'xyz'.index(s[-1])]
    u,v,w=[ax(s) for s in axes]; x0,y0,x1,y1=box; k=size/(x1-x0); H=int((y1-y0)*k); X=(u-x0)*k; Y=(y1-v)*k; Q=np.stack([u,v,w],1)
    T=[];
    for f in F:
        f=list(dict.fromkeys(f))
        for i in range(1,len(f)-1): T.append((f[0],f[i],f[i+1]))
    T=np.array(T); n=np.cross(Q[T[:,1]]-Q[T[:,0]],Q[T[:,2]]-Q[T[:,0]]); vn=np.zeros((len(P),3)); [np.add.at(vn,T[:,i],n) for i in range(3)]; vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-12)
    zb=np.full((H,size),-1e9); im=np.full((H,size,3),(38,40,46),np.uint8); L=np.array(light)/np.linalg.norm(light); sh=np.clip(vn@L,0,1)*.8+.25
    for a,b,c in T:
        xs=X[[a,b,c]]; ys=Y[[a,b,c]]; lo=np.floor([xs.min(),ys.min()]).astype(int); hi=np.ceil([xs.max(),ys.max()]).astype(int); lo=np.maximum(lo,0); hi=np.minimum(hi,[size-1,H-1])
        if (hi<lo).any(): continue
        gx,gy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); d=(xs[1]-xs[0])*(ys[2]-ys[0])-(xs[2]-xs[0])*(ys[1]-ys[0])
        if abs(d)<1e-9: continue
        l1=((gx-xs[0])*(ys[2]-ys[0])-(xs[2]-xs[0])*(gy-ys[0]))/d; l2=((xs[1]-xs[0])*(gy-ys[0])-(gx-xs[0])*(ys[1]-ys[0]))/d; l0=1-l1-l2; m=(l0>=-1e-6)&(l1>=-1e-6)&(l2>=-1e-6); z=l0*w[a]+l1*w[b]+l2*w[c]; s=(slice(lo[1],hi[1]+1),slice(lo[0],hi[0]+1)); m&=z>zb[s]
        if not m.any(): continue
        zb[s][m]=z[m]; k2=(l0*sh[a]+l1*sh[b]+l2*sh[c])[m][:,None]; cc=np.array(color)[None] if C is None else (l0[m][:,None]*C[a]+l1[m][:,None]*C[b]+l2[m][:,None]*C[c])*255; im[s][m]=np.clip(k2*cc,0,255).astype(np.uint8)
    I=Image.fromarray(im); D=ImageDraw.Draw(I)
    if wire:
        for f in F:
            if np.mean(vn[f][:,2])>0: D.line([(X[i],Y[i]) for i in f]+[(X[f[0]],Y[f[0]])],fill=(60,50,45))
    if grid:
        for g in range(int(np.ceil(x0*100)),int(x1*100)+1): D.line([((g/100-x0)*k,0),((g/100-x0)*k,H)],fill=(255,220,90) if g==0 else (90,110,150) if g%5==0 else (62,70,86)); g%5==0 and D.text(((g/100-x0)*k+2,2),str(g),fill=(255,255,255))
        for g in range(int(np.ceil(y0*100)),int(y1*100)+1): D.line([(0,(y1-g/100)*k),(size,(y1-g/100)*k)],fill=(255,220,90) if g==0 else (90,110,150) if g%5==0 else (62,70,86)); g%5==0 and D.text((2,(y1-g/100)*k+2),str(g),fill=(255,255,255))
    return I
def beside(l): s=Image.new('RGB',(sum(i.size[0] for i in l),max(i.size[1] for i in l))); x=0; [ (s.paste(i,(sum(q.size[0] for q in l[:n]),0))) for n,i in enumerate(l)]; return s
