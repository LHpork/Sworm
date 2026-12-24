# Paints the skin: colour, how high every dot stands (wrinkles, pores, nails, hairs), how rough it is.  -> paint.npz
import sys, time, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import ctex, texel, coat
from coat import smooth, blend, unit
from scipy.ndimage import gaussian_filter
o=OUT; S=2048; t0=time.time(); say=lambda *a: print(*a,round(time.time()-t0,1),'s')
s=texel.load(); d=s['d']; T=s['T']; P=s['P']; n=s['n']; N=texel.normals(P,T); r=np.load(o+'raster2048.npz'); tri,bar=r['tri'],r['bar']; m=tri>=0; idx=np.where(m); ao=np.load(o+'ao.npz'); AO=np.r_[ao['body'],ao['arm']]
get=lambda A: texel.spread(tri,bar,T,A)
p=get(P); nn=unit(get(N)); is_arm=T[tri[m]][:,0]>=n; a_o=get(AO)
# how big a dot is there, and how the picture lies on the body
C=s['C']; uv=s['uv']*S; e1,e2=uv[C[:,1]]-uv[C[:,0]],uv[C[:,2]]-uv[C[:,0]]; e1=e1*[1,-1]; e2=e2*[1,-1]; q1,q2=P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]; dt=e1[:,0]*e2[:,1]-e2[:,0]*e1[:,1]; dt=np.where(np.abs(dt)<1e-9,1e-9,dt); TU=(q1*e2[:,1:2]-q2*e1[:,1:2])/dt[:,None]; TV=(q2*e1[:,0:1]-q1*e2[:,0:1])/dt[:,None]
size=np.sqrt(np.maximum(np.linalg.norm(np.cross(TU,TV),axis=1),1e-14)); den=1/size                          # dots per metre
def soft(v):                                                                                                    # face values -> the same everywhere round a point
    w=np.zeros(len(P)); c=np.zeros(len(P)); 
    for k in range(3): np.add.at(w,T[:,k],v); np.add.at(c,T[:,k],1)
    return w/np.maximum(c,1)
dens=get(soft(den)); say('laid out',m.sum())
col=np.zeros((len(p),3)); fur=np.zeros(len(p)); hgt=np.zeros(len(p)); rough=np.full(len(p),.55); ln=np.zeros(len(p)); dr=np.zeros((len(p),3)); 
def lines(x,step,warp,sharp=5): return np.abs(np.cos(np.pi*(x/step+warp)))**sharp        # thin valleys, step apart
# ------------------------------------------------------------------ head and trunk
def seg_far(q,A,B):
    """how far points are from the nearest of a chain of short lines"""
    from scipy.spatial import cKDTree
    k=9; t=np.linspace(0,1,k)[None,:,None]; X=(A[:,None]*(1-t)+B[:,None]*t).reshape(-1,3); return cKDTree(X).query(q)[0]
def mouth_far(q):
    from collections import Counter
    e=Counter()
    for t in T[(T<n).all(1)]:
        for i in range(3): a,b=int(t[i]),int(t[(i+1)%3]); e[(min(a,b),max(a,b))]+=1
    E=np.array([k for k,v in e.items() if v==1]); mid=P[E].mean(1); E=E[(mid[:,1]<-.08)&(mid[:,1]>-.115)&(mid[:,2]<.0)&(np.abs(mid[:,0])<.05)]; print('mouth edges',len(E)); return seg_far(q,P[E[:,0]],P[E[:,1]]),0
b=~is_arm; q=p[b]; nose=get(np.r_[d['nose'],np.zeros(len(P)-n)])[b]; hole=get(np.r_[d['hole'],np.zeros(len(P)-n)])[b]; part=np.r_[d['part'],np.full(len(P)-n,9)][T[tri[m]][:,0]][b]; c=coat.body(q,part,nose); x,y,z=q.T; ax=np.abs(x); f=c['fur']
n1,n2,n3,n4=(ctex.noise(q,fr,oc,sd) for fr,oc,sd in ((22,3,1),(90,3,2),(420,3,3),(1500,2,4))); w1=ctex.noise(q,60,2,31); w2=ctex.noise(q,130,2,32)
k=coat.FACE[None]*(1+.10*n1[:,None]*[1,.9,.8]+.07*n2[:,None]*[.7,1,1.1]); k=blend(k,coat.NOSE*(1+.06*n1[:,None]),nose); red=np.clip(ctex.noise(q,34,2,11)*1.4+.2,0,1); k=blend(k,coat.rgb('b4553f'),red*.32*np.clip(nose+.35,0,1)*smooth(-.03,-.09,y)); k=blend(k,coat.rgb('8f5038'),np.clip(-n1,0,1)*.45*(1-nose))
h=n3*.00007+n4*.00003+n2*.00010
f1,f2,_=ctex.cells(q,640,5); pore=np.exp(-(f1/.30)**2); h-=pore*.000085*(.45+.75*nose); k*=1-(.13*pore*(.4+.6*nose))[:,None]
f1,f2,_=ctex.cells(q,900,6); h+=(f2-f1)*.00005; k*=(.965+.05*np.clip((f2-f1)*2,0,1))[:,None]
# the muzzle: bumps where whiskers grow
mz=np.exp(-(((ax-.030)/.017)**2+((y+.083)/.017)**2))*(1-nose); f1,_,wid=ctex.cells(q,235,7); bump=np.exp(-(f1/.34)**2)*(wid>.35)*mz; h+=bump*.00042; k=blend(k,coat.rgb('c98468'),bump*.35); dot=np.exp(-(f1/.13)**2)*(wid>.35)*mz; k*=1-.45*dot[:,None]; h-=dot*.00018
# folds beside the nose, from the inner corner of the eye down and out over the cheek
g=(ax-.013-.012*smooth(-.01,-.085,y)-.010*smooth(-.055,-.09,y)); side=smooth(.0005,.004,g)*(1-smooth(.018,.029,g))*smooth(-.006,-.018,y)*(1-smooth(-.078,-.090,y))*(1-nose); w3=ctex.noise(q*[1,.45,1],38,2,51); w4=ctex.noise(q*[1,.6,1],95,2,52); v=lines(g,.0050,w3*.85,9)*np.clip(.35+1.9*w4,0,1); v2=lines(g+y*.22,.0024,w3*1.5+.4,6)*np.clip(.25+1.6*ctex.noise(q*[1,.6,1],120,2,53),0,1); h-=side*(v*.00036+v2*.00017); fold=side*np.clip(v+v2*.45,0,1)
sl=lines(y+.32*ax,.0058,w3*.8,9)*np.clip(w4*1.9+.15,0,1)*np.exp(-((g-.012)/.010)**2)*smooth(-.02,-.035,y)*(1-smooth(-.085,-.095,y))*(1-nose); h-=sl*.00030; fold=np.maximum(fold,sl*.7)
# rings round the eye
ex,ey=(ax-.0235),(y+.0003); ro=np.sqrt((ex*.86)**2+(ey*1.12)**2); th=np.arctan2(ey,ex); un=smooth(.0100,.0125,ro)*(1-smooth(.0200,.0265,ro))*(1-nose)*(z<.03); rl=lines(ro,.0023,w1*.55+.1*np.sin(3*th),7)*np.clip(.65+.9*w2,0,1)*np.where(ey>0,.75,1); h-=un*rl*.00034; fold=np.maximum(fold,un*rl*.85); crow=lines(th,.115,w2*.7,7)*smooth(.0150,.0180,ro)*(1-smooth(.025,.031,ro))*np.clip(1-np.abs(th)/1.0,0,1)*(z<.035); h-=crow*.00034; fold=np.maximum(fold,crow*.7)
k=blend(k,coat.LID*(1+.06*n2[:,None]),(1-smooth(.0125,.0215,ro))*.75*(1-nose)*(z<.03)); lidr=np.linalg.norm(np.stack([ax-.0235,y+.0003,z-.0122],1),axis=1); rim=(1-smooth(.01245,.01375,lidr))*(z<.012); k=blend(k,coat.rgb('2e1813'),rim*.92); k=blend(k,coat.rgb('6e3a2b'),(1-smooth(.0132,.0158,lidr))*(z<.012)*.55)
# lines over the brow and across the top of the nose
bl=lines(y-ax*.10,.0033,w1*.7,7)*np.exp(-((y-.0165)/.0050)**2)*smooth(.036,.022,ax)*np.clip(.6+w2,0,1); h-=bl*.00036; fold=np.maximum(fold,bl*.7); br=lines(y+.9*ax*ax/.02,.0037,w1*.9,8)*nose*smooth(-.034,-.012,y)*np.clip(.35+1.2*w2,0,1); h-=br*.00022; fold=np.maximum(fold,br*.5)
nl=lines(ax,.0052,w1*1.4+y*30,9)*nose*np.clip(w2*1.5+.05,0,1)*smooth(-.035,-.06,y); h-=nl*.00010
# mouth
mo,mdy=mouth_far(q); nearm=np.exp(-(mo/.0058)**2)*(nose<.5); lp=lines(x,.0019,w1*.35,3)*np.exp(-((mo-.0028)/.0026)**2)*(ax<.044)*(nose<.5); h-=lp*.00022; k=blend(k,coat.LIP*1.35,nearm*.62); k=blend(k,coat.LIP*.45,np.exp(-(mo/.0011)**2)*(nose<.5)*.92); fold=np.maximum(fold,lp*.4)
f1,_,wid=ctex.cells(q,95,12); mole=np.exp(-(f1/.055)**4)*(wid>.62); k=blend(k,coat.rgb('4a241b'),mole*.72*np.clip(1-f,0,1)); h+=mole*.00010
k=blend(k,coat.rgb('240f0c'),smooth(.22,.62,hole)); k=blend(k,k*[.63,.50,.47],np.clip(fold,0,1)*.62); k=blend(k,coat.EAR*(1+.08*n2[:,None]),smooth(.15,.5,c['ear'])*(1-nose)); dark=1-.42*(1-smooth(.45,.97,a_o[b])); k*=dark[:,None]*[1]+(1-dark[:,None])*[.18,.03,0]
rg=.66+.05*n2-.03*nose+.10*fold+.03*n4; rg=np.where(nearm>.3,.42,rg); rg=rg*(1-rim)+.22*rim
under=c['col']*(.62+.10*n2[:,None])*(.55+.45*a_o[b][:,None]); k=k*(1-f[:,None])+under*f[:,None]; h=h*(1-f); rg=rg*(1-f)+.82*f
col[b]=k; hgt[b]=h; rough[b]=rg; fur[b]=f; ln[b]=c['len']; dr[b]=c['dir']; say('head and body')
# ------------------------------------------------------------------ arm and hand
a=is_arm; q=p[a]; na=nn[a]; AW=np.zeros((len(P),d['AW'].shape[1]),np.float32); AW[n:]=d['AW']; W=get(AW)[a]; B=[str(v) for v in d['AB']]; M=d['AM']; ib={v:i for i,v in enumerate(B)}; x,y,z=q.T; S0=d['Ashoulder'][:3,3]; E0=M[ib['fore0']][:3,3]
dn=np.zeros(len(q))
for i in range(len(B)): dn+=W[:,i]*(na@M[i][:3,1])
hand=W[:,5:].sum(1); along=np.clip((q-E0)@(S0-E0)/((S0-E0)@(S0-E0)),0,1.2); fore=np.clip((q-E0)@(-E0)/(E0@E0),0,1.1); upper=smooth(.0,.30,along)
n1,n2,n3,n4=(ctex.noise(q+3,fr,oc,sd) for fr,oc,sd in ((25,3,1),(95,3,2),(430,3,3),(1500,2,4))); w1=ctex.noise(q+3,70,2,31); w2=ctex.noise(q+3,150,2,32)
palm=smooth(.10,-.22,dn+n2*.10)*smooth(.35,.75,hand)
k=coat.BACK[None]*(1+.10*n1[:,None]+.08*n2[:,None]*[1.1,1,.9]); k=blend(k,coat.PALM*(1+.08*n1[:,None]),palm)
h=n3*.00006+n4*.00003; f1,f2,_=ctex.cells(q*[1,1,1],820,5); net=np.clip((f2-f1)*2.4,0,1); h+=net*.00009*(1-palm*.4); k*=(.90+.13*net)[:,None]; fold=np.zeros(len(q)); nail=np.zeros(len(q)); knob=np.zeros(len(q)); u_f=np.zeros(len(q)); fw=np.zeros(len(q))
L2={}
for fi,fn in enumerate(('thumb','index','middle','ring','pinky')):
    I=[ib[fn+str(j)] for j in range(3)]; w=W[:,I].sum(1); O=[M[i][:3,3] for i in I]; Z=[-M[i][:3,2] for i in I]; me=(w>.5); tip=O[2]+Z[2]*(np.linalg.norm(O[2]-O[1])*(.80 if fn!='thumb' else .82)); L=np.linalg.norm(tip-O[2])
    for j in ((1,2) if fn!='thumb' else (1,2)):
        ax_=unit((Z[j-1]+Z[j])[None])[0]; sj=(q-O[j])@ax_; r=.0062 if fn!='thumb' else .0070; back=np.exp(-(sj/r)**2)*smooth(-.05,.35,dn)*w; v=lines(sj+.0022*w2,.00195,w1*.95,5)*back*np.clip(.62+.95*w2,.12,1); h-=v*.00021; h+=back*.00012; fold=np.maximum(fold,v*.62); knob=np.maximum(knob,back)
        pc=(np.exp(-((sj+.0008+.0006*w1)/.00055)**2)+.8*np.exp(-((sj-.0013+.0006*w2)/.00050)**2))*smooth(.15,-.25,dn)*w; h-=pc*.00050; fold=np.maximum(fold,pc*.9)
    if fn!='thumb':
        sj=(q-O[0])@Z[0]; mc=np.exp(-((sj-.0235+.0007*w1)/.00065)**2)*smooth(.1,-.3,dn)*w; h-=mc*.0005; fold=np.maximum(fold,mc*.9); kn=np.exp(-((sj)/.0085)**2)*smooth(.2,.6,dn)*np.clip(W[:,I[0]]*2,0,1); v=lines(sj+.0015*w2,.0027,w1*.9,4)*kn; h-=v*.00022; fold=np.maximum(fold,v*.6)
    # the nail
    lo=(q-O[2])@M[I[2]][:3,:3]; tl=np.radians({'thumb':17}.get(fn,14)); sc=1. if fn!='pinky' else .92; xx=(lo[:,0]*np.cos(tl)+lo[:,1]*np.sin(tl))-(.0007 if fn!='thumb' else .0002); zz=-lo[:,2]/(L if L else 1); half=(.0043 if fn!='thumb' else .0050)*sc; a0,a1=(.40,.975) if fn!='thumb' else (.30,.95); u=(zz-(a0+a1)/2)/((a1-a0)/2); sq=(np.abs(xx/half)**3.2+np.abs(u)**3.6)**(1/3.4); on=(1-smooth(.90,1.0,sq))*(dn>.15)*(w>.8); gro=np.exp(-((sq-1.04)/.085)**2)*(dn>.05)*(w>.8); nail=np.maximum(nail,on); h+=on*.00030-gro*.00042; fold=np.maximum(fold,gro*.8)
    ridge=ctex.noise(np.stack([xx*2600,zz*2.2,0*xx+fi],1),1,2,8); k=np.where(on[:,None]>.02,k*(1-on[:,None])+on[:,None]*coat.NAIL*(1+.16*ridge[:,None]+.9*smooth(.80,.97,u)[:,None]*[1,.86,.70]+.35*smooth(-.70,-.98,u)[:,None]),k); h+=on*ridge*.00004; hgt_n=on
    L2[fn]=L; g=np.clip(((q-O[0])@Z[0])/np.linalg.norm(O[1]-O[0]),-1,1)*W[:,I[0]]+W[:,I[1]]*1.5+W[:,I[2]]*2.5; u_f=np.where(me,g,u_f); fw=np.maximum(fw,np.where(me,w,0))
# lines of the palm
def curve(pts,wd,dp):
    global h,fold
    from scipy.interpolate import CubicSpline
    c=CubicSpline(np.linspace(0,1,len(pts)),np.array(pts))(np.linspace(0,1,70)); near=np.where(palm>.05)[0]; qq=q[near][:,[0,2]]+np.stack([w1[near],w2[near]],1)*.0008; from scipy.spatial import cKDTree; dd=cKDTree(CubicSpline(np.linspace(0,1,len(pts)),np.array(pts))(np.linspace(0,1,1500))).query(qq)[0]; e=np.exp(-(dd/wd)**2)*palm[near]*smooth(1.2,.5,fw[near]); h[near]-=e*dp*.7; fold[near]=np.maximum(fold[near],e*.72)
curve([(.037,-.0605),(.022,-.0660),(.004,-.0685),(-.010,-.0765),(-.0135,-.083)],.00085,.00075); curve([(-.036,-.0600),(-.018,-.0560),(.004,-.0480),(.026,-.0370)],.00085,.0007); curve([(-.036,-.0615),(-.022,-.0480),(-.010,-.0300),(-.004,-.0080)],.0010,.0008); curve([(.003,-.010),(.004,-.030),(.001,-.050),(.0,-.066)],.0006,.0004); curve([(.028,-.012),(.026,-.028),(.030,-.050)],.0005,.0003); curve([(-.030,-.020),(-.012,-.010),(.010,-.006),(.030,-.010)],.0007,.0006); curve([(-.022,-.004),(.0,.000),(.024,-.003)],.0007,.0005)
fine=lines(x+z*.4,.0052,w1*2.2,10)*np.clip(w2*1.8,0,1)*palm*(1-fw); h-=fine*.00025; fold=np.maximum(fold,fine*.5)
rid=np.cos((np.linalg.norm(q-ctex.noise(q,60,2,40)[:,None]*.004,axis=1)+ctex.noise(q,45,1,41)*.004)*2*np.pi/.00095); h+=rid*.000022*palm*(1-nail); k*=(1+.03*rid*palm)[:,None]
f=np.where(hand>.02,smooth(.02,.45,dn+n2*.15)*(1-smooth(.35,.95,u_f+n2*.12)*np.clip(fw*1.5,0,1)),1.); f=f*(1-hand)+f*hand; inner=smooth(.86,1.0,fore)*smooth(.0,-.5,dn); f=np.where(fw>.4,f*.55,f)*(1-inner); f=np.maximum(f,(1-smooth(.80,.99,fore))*(hand<.5)); f=np.clip(f,0,1)*(1-nail); f[hand<.02]=1
gc=np.tile(coat.GREY,(len(q),1)); gc=blend(gc,coat.GREY_DARK,smooth(.6,1.05,fore)); gc=blend(gc,coat.INNER,smooth(.1,-.8,dn)*(1-hand)*.6); gc=blend(gc,coat.SHOULDER,smooth(.34,.72,along+n1*.12)*smooth(-.35,.35,dn+.2)); gc=blend(gc,coat.RUFF,smooth(.30,.70,along+n1*.12)*smooth(.35,-.35,dn+.2)); gc=blend(gc,coat.SADDLE,smooth(.74,1.0,along+n1*.1)*smooth(0,.6,dn)*.75)
k=blend(k,k*[.60,.55,.53],np.clip(fold,0,1)*.7); k=blend(k,k*1.16,knob*.5); dark=1-.35*(1-smooth(.5,.97,a_o[a])); k*=dark[:,None]
rg=.60-.10*palm+.10*fold+.04*n2; rg=rg*(1-nail)+.30*nail; k=k*(1-f[:,None])+f[:,None]*gc*(.55+.10*n2[:,None]); h=h*(1-.7*f); rg=rg*(1-f)+.82*f
col[a]=k; hgt[a]=h; rough[a]=rg; fur[a]=f; ln[a]=np.where(hand>.5,.0085*(1-.45*np.clip(fw*2,0,1)),.017-.004*smooth(.5,1,fore)+.006*upper); u_=-M[ib['upper']][:3,2]; fo=-M[ib['fore0']][:3,2]; dd=u_*upper[:,None]+fo*(1-upper[:,None]); dd=dd*(1-hand[:,None])+hand[:,None]*(np.array([0,-.15,-1.])+np.stack([x*4,0*x,0*x],1)); 
for i,bn in enumerate(B):
    if i>5: dd+=W[:,[i]]*2*(-M[i][:3,2])
dr[a]=unit(dd)+np.stack([w1*.30,0*x,w2*.2],1); say('arm and hand')
gcol=np.zeros((len(p),3)); gcol[b]=c['col']; gcol[a]=gc
np.savez(o+'paint0.npz',col=col.astype(np.float32),fur=fur.astype(np.float32),hgt=hgt.astype(np.float32),rough=rough.astype(np.float32),len=ln.astype(np.float32),dir=dr.astype(np.float32),fcol=gcol.astype(np.float32),dens=dens.astype(np.float32),p=p.astype(np.float32),nn=nn.astype(np.float32),TU=TU.astype(np.float32),TV=TV.astype(np.float32),salt=np.where(is_arm,1,0).astype(np.uint8),nail=np.zeros(1)); say('saved')
