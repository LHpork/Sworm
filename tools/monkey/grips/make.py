# make.py ids... : solves each hold for a right hand, looks whether the same hold fits a left one, and saves it
import sys; import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; from here import *; from specs import *; from scipy.spatial.transform import Rotation as Rot
FIST=np.array([0,-.027,-.060]); MIR=np.array([-1,1,1.])
def pull(root,ang,by):
    """how much more the index finger bends to move its tip `by` metres towards the hand"""
    a=ang.copy(); M=root[None]; tip=lambda x: skin(fk(x[None],M))[0][TRIG].mean(0); p0=tip(a); goal=p0+np.array([0,0,by])
    for _ in range(25):
        r=np.r_[(tip(a)-goal)*1000,(a[6:9]-ang[6:9])*np.array([.05,.04,.05])]; J=np.zeros((6,3))
        for k in range(3): b=a.copy(); b[6+k]+=.5; J[:,k]=(np.r_[(tip(b)-goal)*1000,(b[6:9]-ang[6:9])*np.array([.05,.04,.05])]-r)/.5
        a[6:9]-=np.linalg.solve(J.T@J+np.eye(3)*1e-4,J.T@r)
    return a[6:9]-ang[6:9]
for id in sys.argv[1:]:
    ids,scale,S=SPEC[id]; p,t=merge(ids); p=p*scale; m=S['start'][0]; o=m[:3,:3]@np.array([0,-.02,-.08])+m[:3,3]; F=Field(p,t,o-.115,o+.115,.0014); best=None
    rng=np.random.default_rng(5); tries=[(m,np.array(S['pose'],float)) for m in S['start']]
    for k in range(4): m=S['start'][k%len(S['start'])].copy(); m[:3,:3]=Rot.from_rotvec(rng.normal(size=3)*.09).as_matrix()@m[:3,:3]; m[:3,3]+=rng.normal(size=3)*.004; tries.append((m,np.array(S['pose'],float)+rng.normal(size=21)*6))
    for m,a in tries: r=solve(F,S,m,a,60); best=r if best is None or r[2]<best[2] else best
    r=solve(F,S,best[0],best[1],60); best=r if r[2]<best[2]*1.02 else best
    root,ang,cost,info=best; out=dict(root=root,ang=ang,cost=cost,pull=pull(root,ang,.0045) if S['kind']=='gun' else np.zeros(0))
    # the same hold on the thing seen in a mirror is what the left hand does
    o2=o*1; G2=Field(p*MIR,t[:,::-1],o2-.115,o2+.115,.0014); r2=solve(G2,S,root,ang,0); same=r2[2]<cost*1.25+15
    if not same: r2=solve(G2,S,root,ang,60); out.update(root2=r2[0],ang2=r2[1],pull2=pull(r2[0],r2[1],.0045) if S['kind']=='gun' else np.zeros(0))
    np.savez(GRIPS+f'{id}.npz',**out); c=root[:3,3]+root[:3,:3]@FIST; print(f"{id:9s} cost {cost:6.1f} deep {info['deep']:.1f} left {'same' if same else 'own'} {r2[2]:6.1f} deep {r2[3]['deep']:.1f}  fist at {np.round(c,3).tolist()} pull {np.round(out['pull']).tolist()}",flush=True)
