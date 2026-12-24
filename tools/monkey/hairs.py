# Combs the fur onto the painted skin, hair by hair.  paint0.npz -> paint1.npz
import sys, time, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import ctex, texel
from coat import smooth, unit
o=OUT; t0=time.time(); q=dict(np.load(o+'paint0.npz')); r=np.load(o+'raster2048.npz'); tri=r['tri']; m=tri>=0; S=m.shape[0]; ys,xs=np.where(m); s=texel.load(); isl=np.where(m,s['island'][tri],-1).astype(np.int16); rng=np.random.default_rng(7)
f=q['fur']; dens=q['dens']; L=q['len']*dens; t=tri[m]
D=q['dir']; N=q['nn']; D=D-N*(D*N).sum(1,keepdims=True); D=unit(D)
# the skin the hairs are walked over: every triangle with its place in the picture, its neighbours (also over a cut), and which way the hair lies at its corners
T,P=s['T'],s['P']; nt=len(T); uv=s['uv'][s['C']]*S; Q=np.stack([uv[:,:,0],S-uv[:,:,1]],2).reshape(nt,6); e1,e2=P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]; nr=np.cross(e1,e2); A2=np.linalg.norm(nr,axis=1); nr=nr/np.maximum(A2,1e-15)[:,None]
E,F,K=(e1*e1).sum(1),(e1*e2).sum(1),(e2*e2).sum(1); dt=np.maximum(E*K-F*F,1e-22); flat=np.abs((Q[:,2]-Q[:,0])*(Q[:,5]-Q[:,1])-(Q[:,4]-Q[:,0])*(Q[:,3]-Q[:,1])); den=np.sqrt(flat/np.maximum(A2,1e-14)); G=np.c_[e1,e2,nr,K/dt,-F/dt,E/dt,den]
side={}; NB=np.full((nt,3),-1)
for i in range(nt):
    for j in range(3):
        u,v=T[i][(j+1)%3],T[i][(j+2)%3]; k=(min(u,v),max(u,v)); w=side.pop(k,None)
        if w is None: side[k]=(i,j)
        else: NB[i,j]=w[0]; NB[w[0],w[1]]=i
way=np.zeros((nt,3)); np.add.at(way,t,D); have=np.bincount(t,minlength=nt)>0; way=unit(way); V=np.zeros((len(P),3))
for j in range(3): np.add.at(V,T[have][:,j],way[have]*A2[have][:,None]**.5)
V=unit(V); mesh=dict(Q=Q,G=G,T=T,N=NB,V=V,ti=s['island'])
rgb=np.zeros((S,S,3),np.float32); hgt=np.zeros((S,S),np.float32); cov=np.zeros((S,S),np.float32); bar=r['bar'][m]; inside=r['best'][m]<=0
Lp=np.clip(q['len']*dens,5,60); wd=np.clip(.00034*dens,.60,1.05); per=8.0/(Lp*wd*1.9)*inside           # hairs per dot so that every spot is covered about eight times
clump=ctex.noise(q['p'],120,2,77); big=ctex.noise(q['p'],28,2,78); salt=q['salt']>0
ids=np.repeat(np.arange(len(f)),rng.poisson(per*np.clip(f*1.15,0,1))); rng.shuffle(ids); n=len(ids); print(n,'hairs',round(time.time()-t0,1))
g=rng.standard_normal(n); k=1+.11*g+.15*clump[ids]+.11*big[ids]; sa=salt[ids]; pick=rng.random(n); k=np.where(sa,k*np.where(pick<.30,.70,np.where(pick>.74,1.26,1.0)),k*np.where(pick<.10,.80,np.where(pick>.90,1.12,1))); col=q['fcol'][ids]*np.clip(k,.28,1.9)[:,None]; col*=1+rng.standard_normal((n,3))*[.035,.02,.05]
# a hair keeps to the way its own dot lies, against the ironed way of the corners round it
b=bar[ids]; tt=T[t[ids]]; X=V[tt[:,0]]*(1-b.sum(1))[:,None]+V[tt[:,1]]*b[:,:1]+V[tt[:,2]]*b[:,1:]; nn=nr[t[ids]]; X=unit(X-nn*(X*nn).sum(1,keepdims=True)); Y=np.cross(nn,X); D2=D[ids]; own=np.arctan2((D2*Y).sum(1),(D2*X).sum(1)); own=np.where(np.abs(own)>1.2,0,own)
b=np.clip(b,0,1); b/=np.maximum(b.sum(1,keepdims=True),1)
H=np.c_[b,Lp[ids]*rng.uniform(.6,1.2,n)/dens[ids],.00034*rng.uniform(.75,1.35,n),own+rng.standard_normal(n)*.10+clump[ids]*.26,rng.standard_normal(n)*.13+clump[ids]*.2,np.clip(col,0,1.2),rng.uniform(0,5,n)+np.arange(n)/n*1.5,np.full(n,4.),rng.uniform(-.25,.05,n)]
ctex.strands(H,t[ids],mesh,isl,rgb,hgt,cov,.74); print('drawn',round(time.time()-t0,1))
C=cov[m][:,None]; h=hgt[m]; q['col']=q['col']*(1-C)+rgb[m]*C; q['hgt']=q['hgt']+h/dens*.085; q['rough']=q['rough']*(1-C[:,0])+C[:,0]*(.80-.10*np.clip(h/9,0,1)); q['cov']=cov[m]
np.savez(o+'paint1.npz',**q); print('saved',round(time.time()-t0,1))
