# The body: neck, chest, pot belly, rounded furry underside. A smooth blend of a few balls, measured by looking outwards from a line through the middle.
import numpy as np
SEG=48
AXIS=np.array([(-.100,.094),(-.15,.092),(-.20,.090),(-.285,.086),(-.37,.074),(-.455,.060),(-.565,.066),(-.70,.070)])     # height, z of the middle line
def ell(p,c,r):
    r=np.array(r); q=(p-c)/r; k0=np.linalg.norm(q,axis=-1); k1=np.linalg.norm(q/r,axis=-1); return k0*(k0-1)/np.maximum(k1,1e-9)
def cap(p,a,b,ra,rb):
    a,b=np.array(a),np.array(b); ab=b-a; h=np.clip((p-a)@ab/(ab@ab),0,1); return np.linalg.norm(p-a-h[...,None]*ab,axis=-1)-(ra+(rb-ra)*h)
def far(p,own=False):
    m=np.abs(p)*[1,0,0]+p*[0,1,1]
    d=[cap(p,(0,-.10,.102),(0,-.20,.094),.086,.106),ell(p,(0,-.280,.090),(.152,.122,.106)),ell(p,(0,-.440,.044),(.138,.150,.140)),ell(p,(0,-.552,.068),(.106,.082,.100)),ell(p,(0,-.250,.132),(.120,.110,.064)),ell(p,(0,-.535,.112),(.098,.085,.072)),cap(m,(.066,-.198,.094),(.130,-.224,.086),.066,.064),ell(m,(.055,-.300,.018),(.062,.052,.036))]
    d=np.array(d); k=.017; lo=d.min(0); return lo-k*np.log(np.exp(-(d-lo)/k).sum(0))
def rings(top,ys=None):
    """top: (origin, direction down) of the plane the head was cut with. Gives points[ring][segment], going round from the back over its right side (+x)."""
    th=2*np.pi*np.arange(SEG)/SEG; R=[]
    o0,n0=np.array(top[0]),np.array(top[1]); n0=n0/np.linalg.norm(n0); f=np.array([0,0,1.])-n0*n0[2]; f/=np.linalg.norm(f)
    ys=[-.150,-.170,-.190,-.210,-.230,-.250,-.272,-.296,-.322,-.350,-.380,-.410,-.440,-.470,-.500,-.525,-.548] if ys is None else ys
    down=[-10,-21,-33,-45,-57,-69,-80]
    az=lambda y: np.interp(y,AXIS[::-1,0],AXIS[::-1,1])
    for y in ys:
        k=np.clip((y+.150)/(-.10),0,1); n=n0*(1-k)+np.array([0,-1.,0])*k; n/=np.linalg.norm(n); c=np.array([0,y,az(y)]); b=np.array([0,0,1.])-n*n[2]; b/=np.linalg.norm(b); r=np.array([1.,0,0]); R.append((c,np.cos(th)[:,None]*b+np.sin(th)[:,None]*r))
    c=np.array([0,-.552,az(-.552)])
    for a in down: a=np.radians(a); R.append((c,np.cos(a)*(np.cos(th)[:,None]*np.array([0,0,1.])+np.sin(th)[:,None]*np.array([1.,0,0]))+np.sin(a)*np.array([0,1.,0])))
    P=[]
    for c,d in R:
        t=np.full(SEG,.40)
        for _ in range(90): t-=far(c+d*t[:,None])*.9
        P.append(c+d*t[:,None])
    t=.4
    for _ in range(90): t-=far(np.array([c+np.array([0,-1.,0])*t]))[0]*.9
    return np.array(P),c+np.array([0,-1.,0])*t
def tail(n=22,seg=10):
    """rings of points along the tail, and its middle line"""
    s=np.linspace(0,1,n); L=.66; a=np.radians(np.interp(s,[0,.12,.35,.7,1],[-28,-52,-74,-58,-36])); d=np.stack([0*s,np.sin(a),np.cos(a)],1); p=np.zeros((n,3)); p[0]=(0,-.545,.150); step=L/(n-1)
    for i in range(1,n): p[i]=p[i-1]+(d[i-1]+d[i])/2*step
    r=np.interp(s,[0,.08,.5,.96,1],[.020,.0150,.0110,.0085,.004]); th=2*np.pi*np.arange(seg)/seg; up=np.stack([0*s,np.cos(a),-np.sin(a)],1)
    return p[:,None]+r[:,None,None]*(np.sin(th)[None,:,None]*np.array([1.,0,0])+np.cos(th)[None,:,None]*up[:,None]),p,d
