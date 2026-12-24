# Quick pictures of a hand on a thing: draw(list of (points, triangles, colour)), eyes) -> picture. Sharp enough to judge a grip.
import os, sys; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; from here import *
import sys, os, ctypes, subprocess, numpy as np
here=WORK
SRC=r'''
#include <math.h>
#include <string.h>
void raster(int n,const float*v,const int*id,int w,int h,float*z,int*out,float*bary){
 for(int t=0;t<n;t++){const float*a=v+t*9,*b=a+3,*c=a+6;float ar=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(fabsf(ar)<1e-9f||a[2]<=0||b[2]<=0||c[2]<=0)continue;
  int x0=(int)floorf(fminf(a[0],fminf(b[0],c[0]))),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=(int)floorf(fminf(a[1],fminf(b[1],c[1]))),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],c[1])));if(x0<0)x0=0;if(y0<0)y0=0;if(x1>=w)x1=w-1;if(y1>=h)y1=h-1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f;float u=((b[0]-px)*(c[1]-py)-(c[0]-px)*(b[1]-py))/ar,q=((c[0]-px)*(a[1]-py)-(a[0]-px)*(c[1]-py))/ar,s=1-u-q;if(u<0||q<0||s<0)continue;float iz=u/a[2]+q/b[2]+s/c[2];int k=y*w+x;if(iz>z[k]){z[k]=iz;out[k]=t;bary[k*2]=u;bary[k*2+1]=q;}}}}
'''
so=here+'raster.so'
if not os.path.exists(so): open(here+'raster.c','w').write(SRC); subprocess.check_call(['gcc','-O3','-shared','-fPIC','-o',so,here+'raster.c','-lm'])
L=ctypes.CDLL(so)
def normals(p,t): n=np.zeros_like(p); f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); [np.add.at(n,t[:,i],f) for i in range(3)]; return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def draw(parts,eye,to,size=(480,480),fov=26,up=(0,1,0),ss=2,bg=(58,62,70)):
    w,h=size[0]*ss,size[1]*ss; eye,to=np.array(eye,float),np.array(to,float); f=to-eye; f/=np.linalg.norm(f); r=np.cross(f,up); r/=np.linalg.norm(r); u=np.cross(r,f); k=h/2/np.tan(np.radians(fov/2)); Z=np.zeros(w*h,np.float32); I=np.full(w*h,-1,np.int32); B=np.zeros(w*h*2,np.float32); V=[];C=[];Nn=[]
    for p,t,c in parts:
        q=p-eye; s=np.c_[q@r,q@u,q@f]; s=np.c_[w/2+s[:,0]/s[:,2]*k,h/2-s[:,1]/s[:,2]*k,s[:,2]]; V.append(s[t]); n=normals(p,t); Nn.append(n[t]); C.append(np.broadcast_to(np.asarray(c,float),(len(p),3))[t])
    V=np.concatenate(V).astype(np.float32); C=np.concatenate(C); Nn=np.concatenate(Nn); idx=np.arange(len(V),dtype=np.int32); P=ctypes.POINTER; F=lambda a,t: a.ctypes.data_as(P(t)); V=np.ascontiguousarray(V); L.raster(len(V),F(V,ctypes.c_float),F(idx,ctypes.c_int),w,h,F(Z,ctypes.c_float),F(I,ctypes.c_int),F(B,ctypes.c_float))
    im=np.tile(np.array(bg,float)/255,(w*h,1))**2.2; m=I>=0; t=I[m]; b=B.reshape(-1,2)[m]; b=np.c_[b,1-b.sum(1)]; n=(Nn[t]*b[...,None]).sum(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); n=np.where((n@f)[:,None]>0,-n,n); c=(C[t]*b[...,None]).sum(1); l1=(-f*.55+u*.75+r*-.35); l1/=np.linalg.norm(l1); l2=(r*.9+u*.1-f*.2); l2/=np.linalg.norm(l2)
    hv=l1-f; hv/=np.linalg.norm(hv); im[m]=c*(.20+.85*np.maximum(0,n@l1)[:,None]+.25*np.maximum(0,n@l2)[:,None])+(np.maximum(0,n@hv)**30*.16)[:,None]
    z=Z.reshape(h,w); e=np.zeros((h,w)); inv=np.where(z>0,1/np.maximum(z,1e-9),9); 
    for a in (0,1): e=np.maximum(e,np.abs(np.diff(inv,axis=a,append=inv.take([-1],a))))
    ink=np.clip((e-.006)/.02,0,1)[...,None]*.55; im=im.reshape(h,w,3)*(1-ink); im=im.reshape(h//ss,ss,w//ss,ss,3).mean((1,3)); return (np.clip(im,0,1)**(1/2.2)*255).astype(np.uint8)
