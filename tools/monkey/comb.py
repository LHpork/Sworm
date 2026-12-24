# A second lie of the skin, for the fine hairs: across the hair and along it, in metres, the same size everywhere.  paint0.npz -> comb.npz (for every corner of every triangle)
import sys, numpy as np, scipy.sparse as sp
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import texel
from coat import unit
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components
o=OUT; s=texel.load(); T,P,isl=s['T'],s['P'],s['island']; q=np.load(o+'paint0.npz'); tri=np.load(o+'raster2048.npz')['tri']; t=tri[tri>=0]; nt=len(T)
_,TT=np.unique(np.c_[T.reshape(-1),np.round(s['uv'][s['C'].reshape(-1)]*65535).astype(int)],axis=0,return_inverse=True); TT=TT.reshape(-1,3)                    # points, but parted where the picture is cut
a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]]; n=np.cross(b-a,c-a); A=np.linalg.norm(n,axis=1)/2; n=n/np.maximum(2*A,1e-14)[:,None]; A=np.maximum(A,1e-10)
D=np.zeros((nt,3)); np.add.at(D,t,q['dir']); vt=np.zeros((len(P),3))                                        # which way the hair lies on every triangle, ironed over its neighbours
for k in range(3): np.add.at(vt,T[:,k],unit(D))
for _ in range(3):
    D=sum(vt[T[:,k]] for k in range(3)); D=unit(D-n*(D*n).sum(1,keepdims=True)); vt[:]=0
    for k in range(3): np.add.at(vt,T[:,k],D*A[:,None]**.5)
X=np.cross(D,n); W=np.zeros((nt,3,2)); G=[np.cross(n,c-b)/(2*A)[:,None],np.cross(n,a-c)/(2*A)[:,None],np.cross(n,b-a)/(2*A)[:,None]]
def patches(ids,size):
    """cuts a piece of skin into smaller ones, so that nothing has to be stretched"""
    if size is None: return [ids]
    ce=P[T[ids]].mean(1); rng=np.random.default_rng(1); k=[int(rng.integers(len(ids)))]; d=np.linalg.norm(ce-ce[k[0]],axis=1)
    while d.max()>size: k.append(int(d.argmax())); d=np.minimum(d,np.linalg.norm(ce-ce[k[-1]],axis=1))
    w=np.linalg.norm(ce[:,None]-ce[k][None],axis=2).argmin(1); out=[]
    for j in range(len(k)):
        m=ids[w==j]
        if not len(m): continue
        v=np.unique(TT[m]); r=np.searchsorted(v,TT[m]); g=sp.csr_matrix((np.ones(2*len(m)),(np.r_[r[:,0],r[:,1]],np.r_[r[:,1],r[:,2]])),(len(v),len(v))); _,lab=connected_components(g,False); f=lab[r[:,0]]; out+=[m[f==i] for i in np.unique(f)]
    return out
patch=np.zeros(nt,int); count=0; SIZE=float(sys.argv[1]) if len(sys.argv)>1 else None
def solve(ids):
    v=np.unique(TT[ids]); r=np.searchsorted(v,TT[ids]); m=len(v); L=sp.csc_matrix((m,m)); R=np.zeros((m,2)); I=[];J=[];V=[]
    gx=[(G[i][ids]*X[ids]).sum(1) for i in range(3)]; gd=[(G[i][ids]*D[ids]).sum(1) for i in range(3)]; V2=[]; soft=.12
    for i in range(3):
        for j in range(3): I.append(r[:,i]); J.append(r[:,j]); V.append((gx[i]*gx[j]*soft+gd[i]*gd[j])*A[ids]); V2.append((gd[i]*gd[j]+gx[i]*gx[j]*soft)*A[ids])
        np.add.at(R[:,0],r[:,i],gx[i]*soft*A[ids]); np.add.at(R[:,1],r[:,i],gd[i]*A[ids])
    I,J=np.concatenate(I),np.concatenate(J); eps=sp.eye(m)*1e-10; one=lambda V,b: splu((sp.csc_matrix((np.concatenate(V),(I,J)),(m,m))+eps).tocsc()).solve(b); return np.stack([one(V,R[:,0]),one(V2,R[:,1])],1)[r]
def bad(ids,U):
    gu=sum(G[i][ids]*U[:,i,0,None] for i in range(3)); gv=sum(G[i][ids]*U[:,i,1,None] for i in range(3)); see=np.cross(n[ids],gu); return np.linalg.norm(gu,axis=1),np.linalg.norm(gv,axis=1),np.abs((see*D[ids]).sum(1))/np.maximum(np.linalg.norm(see,axis=1),1e-9)
E1=np.zeros((nt,3))
for i in np.unique(isl):
    todo=[np.where(isl==i)[0]]; level=0
    while todo:
        ids=todo.pop(); U=solve(ids); su,sv,al=bad(ids,U); w=A[ids]; err=(w*((su<.72)|(su>1.4)|(sv<.72)|(sv>1.4)|(al<.94))).sum()/w.sum(); ext=np.ptp(P[T[ids]].reshape(-1,3),axis=0).max()
        if err>.10 and ext>.035 and len(ids)>30: todo+=patches(ids,ext*.42); continue
        W[ids]=U-U.reshape(-1,2).min(0); patch[ids]=count; count+=1; E1[ids]=np.stack([su,sv,al],1)
part=np.r_[s['d']['part'],np.full(len(P)-s['n'],3)][T[:,0]]; print('pieces',count)
for k,nm in enumerate(('head','trunk','tail','arm')): m=part==k; w=A[m]/A[m].sum(); print(nm,'pieces',len(np.unique(patch[m])),'across',[round(float(np.quantile(E1[m][:,0],x)),2) for x in (.05,.5,.95)],'along',[round(float(np.quantile(E1[m][:,1],x)),2) for x in (.05,.5,.95)],'same way',round(float((w*E1[m][:,2]).sum()),3))
np.savez(o+'comb.npz',at=W.astype(np.float32),patch=patch)
