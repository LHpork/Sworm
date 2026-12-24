# The picture of eight little wisps of hair that every hair card uses: brightness, and how solid.  -> hair.png
import sys, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; from PIL import Image
o=OUT; K=4; W,H=1024*K,256*K; rng=np.random.default_rng(11); lum=np.zeros((H,W),np.float32); al=np.zeros((H,W),np.float32); yy=np.arange(H)
def hair(x0,x1,y0,y1,w,b,bend):
    """from the root at y0 (counted from the top) up to y1, from x0 to x1"""
    t=(y0-yy)/(y0-y1); ok=(t>=0)&(t<=1); t2=t[ok]; cx=x0+(x1-x0)*t2**1.25+bend*np.sin(t2*np.pi)*26*K; r=np.maximum(w*K*(1-t2**1.8*.85)*np.minimum(1,.45+t2*6),.45*K); ys=yy[ok]
    for c in range(int(np.ceil(w*K))*2+3):
        X=np.floor(cx).astype(int)+c-int(np.ceil(w*K))-1; d=np.abs(X+.5-cx); a=np.clip(r+.5-d,0,1); m=(X>=0)&(X<W)&(a>0); s=(.46+.54*np.minimum(1,t2*1.5))*b*(1-.25*(d/(r+.5))**2); Y=ys[m]; X2=X[m]; A=a[m]; lum[Y,X2]=lum[Y,X2]*(1-A)+s[m]*A; al[Y,X2]=np.maximum(al[Y,X2],A)
for k in range(8):
    long=k>=4; c0=(k*128+64)*K; n=30 if not long else 26; lean=rng.uniform(-9,9)*K
    lock=rng.uniform(-.8,.8,5)                 # hairs keep together in a few pointed locks
    for j in range(n):
        u=np.clip(rng.normal()*.42,-1,1); e=abs(u); L=lock[np.argmin(np.abs(lock-u))]; x0=c0+u*48*K; x1=c0+(u*.45+L*.55)*50*K+lean+rng.normal()*5*K; top=(rng.uniform(.02,.45)+.34*e**1.5)*H if not long else (rng.uniform(.01,.50)+.26*e**1.5)*H; root=(1-rng.uniform(0,.22)*(.3+e))*H-1; x1=np.clip(x1,(k*128+4)*K,(k*128+124)*K); hair(x0,x1,root,min(top,H*.80),rng.uniform(.8,1.5) if not long else rng.uniform(.7,1.3),rng.uniform(.72,1.10),rng.normal()*.12)
f=lambda a: a.reshape(H//K,K,W//K,K).mean((1,3)); A=f(al); Lm=f(lum*al)/np.maximum(A,1e-4)
from scipy.ndimage import distance_transform_edt
idx=distance_transform_edt(A<.05,return_distances=False,return_indices=True); Lm=Lm[idx[0],idx[1]]; im=np.stack([Lm]*3+[A],2); Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8),'RGBA').save(o+'hair.png'); print('solid',(A>.5).mean(),A.mean())
Image.fromarray((np.clip(Lm*A,0,1)*255).astype(np.uint8)).save(o+'hairshow.png')
