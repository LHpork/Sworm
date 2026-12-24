# A small picture of real-sized hairs that repeats without a seam: brightness, slope across the hair, and pores for bare skin.  -> fine.png (5 cm wide, 10 cm high)
import sys, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import ctex
from PIL import Image
from scipy.ndimage import gaussian_filter
o=OUT; K=3; N=512; W=H=N*K; pad=170*K; rng=np.random.default_rng(3)
# locks: places the tips of a few hairs lean to
def draw(n,wide,long,seed,bright,lock):
    rng=np.random.default_rng(seed); x=rng.random(n)*W; y=rng.random(n)*H; lx=np.round(x/(lock*K)+rng.normal(0,.35,n))*(lock*K); lx+=np.sin(lx*7.7+np.floor(y/(90*K))*3.1)*lock*K*.35; L=rng.uniform(*long,n)*K; dx=np.clip((lx-x)*.55,-lock*K,lock*K)/L+rng.normal(0,.13,n); return np.stack([x,y,dx,np.ones(n),L,rng.uniform(*wide,n)*K,rng.normal(0,.13,n),*[np.clip(bright+rng.normal(0,.20,n)+.10*np.sin(lx*1.3),.3,1.8)]*3,rng.uniform(0,4,n)*K+np.arange(n)/n*3*K,np.full(n,3.*K),rng.uniform(-.25,0,n),np.zeros(n)],1)
S=np.r_[draw(4200,(.55,1.25),(35,95),1,.90,15),draw(2600,(.45,1.0),(25,80),2,1.02,10),draw(2300,(.35,.85),(18,70),4,1.14,7)]; S[:,2:4]/=np.linalg.norm(S[:,2:4],axis=1,keepdims=True)
E=[S+np.r_[a*W,b*H,np.zeros(12)] for a in (-1,0,1) for b in (-1,0,1)]; E=np.stack(E,1).reshape(-1,14); E[:,:2]+=pad; m=(E[:,0]>5)&(E[:,1]>5)&(E[:,0]<W+2*pad-5)&(E[:,1]<H+2*pad-5); E=E[m]; Z=W+2*pad; rgb=np.full((Z,Z,3),.55,np.float32); h=np.zeros((Z,Z),np.float32); c=np.zeros((Z,Z),np.float32)
ctex.hairs(E,np.zeros((Z,Z),np.int16),rgb,h,c,.50); sl=np.zeros_like(h); sl[:,1:-1]=(h[:,2:]-h[:,:-2])/2; cut=slice(pad,pad+W); f=lambda a: a[cut,cut].reshape(N,K,N,K).mean((1,3)); B=f(rgb[...,0]); X=f(np.clip(sl,-1.5,1.5))
B=B/gaussian_filter(B,24,mode='wrap'); B=np.clip(B,.35,1.75); print('hair',B.mean().round(3),B.std().round(3),'slope',X.std().round(3),'covered',f(c).mean().round(3))
# pores and the small nets of lines between them, 5 x 10 cm as well
g=(np.arange(N)+.5)/N; gx,gy=np.meshgrid(g,g); th,ph=gx*2*np.pi,gy*2*np.pi; r1,r2=.05/(2*np.pi),.10/(2*np.pi)            # on a ring in four dimensions nothing has an edge; two of them are folded into a third
def wrap(fn): 
    a=0; w=0
    for sx in (0,1):
        for sy in (0,1):
            k=(gx if sx else 1-gx)*(gy if sy else 1-gy); p=np.stack([(gx-sx)*.05,(gy-sy)*.10,0*gx+.7],-1).reshape(-1,3); a=a+k*fn(p).reshape(N,N); w=w+k
    return a/w
def skin(p): f1,f2,_=ctex.cells(p,900,5); a=np.clip((f2-f1)*2.2,0,1); f1,_,wid=ctex.cells(p,520,6); return a*.55-.9*np.exp(-(f1/.26)**2)*(wid>.4)+.25*ctex.noise(p,700,2,7)
Q=wrap(skin); Q=(Q-Q.mean())/Q.std(); im=np.stack([B/2,.5+X*.42,.5+Q*.14],2); Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)).save(o+'fine.png'); print('saved')
