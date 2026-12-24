import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *
import ctypes, numpy as np
L=ctypes.CDLL(WORK+'tex.so'); f=ctypes.POINTER(ctypes.c_float)
p=lambda a: a.ctypes.data_as(f)
def noise(P,freq,oct=1,seed=0): P=np.ascontiguousarray(P,np.float32); o=np.empty(len(P),np.float32); L.noise3(len(P),p(P),ctypes.c_float(freq),oct,ctypes.c_uint32(seed),p(o)); return o
def cells(P,freq,seed=0): P=np.ascontiguousarray(P,np.float32); a,b,c=(np.empty(len(P),np.float32) for _ in range(3)); L.cells3(len(P),p(P),ctypes.c_float(freq),ctypes.c_uint32(seed),p(a),p(b),p(c)); return a,b,c
def hairs(S,isl,rgb,hgt,cov,root=.52): S=np.ascontiguousarray(S,np.float32); H,W=isl.shape; i=np.ascontiguousarray(isl,np.int16); L.hairs(len(S),p(S),W,H,i.ctypes.data_as(ctypes.POINTER(ctypes.c_int16)),p(rgb),p(hgt),p(cov),ctypes.c_float(root))
def strands(S,home,mesh,isl,rgb,hgt,cov,root=.52):
    """mesh: Q G T N V ti, see tex.c"""
    I=ctypes.POINTER(ctypes.c_int); J=ctypes.POINTER(ctypes.c_int16); fl=lambda a: np.ascontiguousarray(a,np.float32); it=lambda a: np.ascontiguousarray(a,np.int32); S,Q,G,V=fl(S),fl(mesh['Q']),fl(mesh['G']),fl(mesh['V']); h,T,N=it(home),it(mesh['T']),it(mesh['N']); ti=np.ascontiguousarray(mesh['ti'],np.int16); i=np.ascontiguousarray(isl,np.int16); H,W=isl.shape
    L.strands(len(S),p(S),h.ctypes.data_as(I),p(Q),p(G),T.ctypes.data_as(I),N.ctypes.data_as(I),p(V),ti.ctypes.data_as(J),W,H,i.ctypes.data_as(J),p(rgb),p(hgt),p(cov),ctypes.c_float(root))
