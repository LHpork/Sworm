# What grows where: colour, how much fur, how long, and which way it is combed. For any point of the skin at rest.
import numpy as np, ctex
smooth=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
rgb=lambda h: np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
unit=lambda v: v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-9)
# natural colours
CAP,CAP_DARK,WHORL=rgb('6f3a22'),rgb('3a1a11'),rgb('a56c3d')
CHEEK,NAPE,RUFF,BEARD,CHEST=rgb('9d6a40'),rgb('8a5232'),rgb('b0966e'),rgb('b2a284'),rgb('9c6a41')
SADDLE,SHOULDER,RUMP,BELLY,TAIL=rgb('70402a'),rgb('87553a'),rgb('978b77'),rgb('a8936f'),rgb('9d947f')
GREY,GREY_DARK,INNER=rgb('817c75'),rgb('5c5853'),rgb('9f9480')
FACE,NOSE,LID,LIP,EAR=rgb('97593d'),rgb('9a583b'),rgb('a97557'),rgb('532c26'),rgb('7c6f6a')
BACK,PALM,NAIL=rgb('574f4b'),rgb('6b5b54'),rgb('2a2321')
CLASS=('cap','coat','pale','limb')
# the bare part of the face seen from the front (right half), centimetres
BARE=np.array([(0,2.0),(1.2,2.0),(2.5,1.95),(3.6,1.45),(4.25,.45),(4.25,-1.0),(3.85,-2.6),(3.85,-4.6),(4.3,-6.6),(4.75,-8.4),(4.7,-9.9),(3.7,-11.0),(1.9,-11.55),(0,-11.7)])/100
def poly_far(x,y,G):
    """distance to the outline of a polygon (mirrored in x): below 0 inside"""
    x=np.abs(x); Q=np.r_[G,(G*[-1,1])[::-1]]; d=np.full(len(x),9.); ins=np.zeros(len(x),bool)
    for (x0,y0),(x1,y1) in zip(Q,np.roll(Q,-1,0)):
        ex,ey=x1-x0,y1-y0; t=np.clip(((x-x0)*ex+(y-y0)*ey)/max(ex*ex+ey*ey,1e-12),0,1); d=np.minimum(d,np.hypot(x-x0-t*ex,y-y0-t*ey)); c=(y0>y)!=(y1>y); ins^=c&(x<ex*(y-y0)/np.where(c,ey,1)+x0)
    return np.where(ins,-d,d)
def blend(base,col,k): return base+(col-base)*np.clip(k,0,1)[:,None]
def body(P,part,nose,N=None):
    """head, trunk and tail. part: 0 head 1 trunk 2 tail"""
    x,y,z=P.T; ax=np.abs(x); sx=np.sign(x); n=len(P); wob=ctex.noise(P,55,2,3)*.006; wob2=ctex.noise(P,14,2,9)*.022
    bare=np.where((z<.036)&(part==0),poly_far(x,y,BARE),.05); bare=np.where(nose>.5,-.03,bare)+wob*.45; bare=np.where(z>.02,np.maximum(bare,(z-.02)*.6),bare)
    ear=np.exp(-(((ax-.0755)/.0105)**2+((y+.007)/.019)**2+((z-.101)/.017)**2)**2)*(part==0)*(ax>.0655)
    fur=smooth(-.0045,.0035,bare)*(1-.80*smooth(.25,.7,ear))
    # head
    whorl=np.array([0,.0515,.004]); w=P-whorl; r=np.linalg.norm(w,axis=1); edge=np.interp(z,[-.02,.0,.04,.09,.14],[.013,.012,.010,.012,-.004]); soft_=.0065+.017*smooth(.015,.055,z); cap=smooth(-1,1,(y-edge+wob*.9+wob2*.35*smooth(.02,.06,z))/soft_)*(part==0)
    col=np.tile(CHEEK,(n,1)); col=blend(col,NAPE,smooth(.05,.13,z)*.75); ruffc=blend(np.tile(CHEST,(n,1)),RUFF,smooth(.025,.10,z+wob2)); col=blend(col,ruffc,smooth(-.058,-.115,y-(z-.05)*.45+wob2*.6)*(z>.0)); pale=smooth(-.058,-.115,y-(z-.05)*.45+wob2*.6)
    beard=smooth(-.099,-.113,y+wob*.7)*smooth(.055,.012,z); col=blend(col,BEARD,beard*smooth(-.158,-.108,y+wob2*.8-.25*np.clip(z,0,.1))*.72); pale=np.maximum(pale,beard)
    capc=blend(np.tile(CAP,(n,1)),CAP_DARK,np.exp(-((y-edge-.008)/.012)**2)*.75*(z<.03)+.35*np.exp(-((ax-.03)/.02)**2)*(z<.02)); capc=blend(capc,WHORL,np.exp(-(r/.0135)**2)*.85); capc=blend(capc,NAPE,smooth(.075,.15,z)*.65); col=blend(col,capc,cap)
    # trunk
    t=part==1; back=smooth(.055,.135,z+wob2*.7-.35*np.maximum(ax-.09,0)); ruff=smooth(-.285,-.215,y+wob2*.8+.35*(z-.09)*(z>.09)-.10*smooth(.06,.15,ax)); tc=np.tile(BELLY,(n,1)); tc=blend(tc,CHEST,smooth(-.53,-.20,y+wob2*2.4+wob*3-.06*np.exp(-(x/.05)**2))*.94); tc=blend(tc,SADDLE,back*smooth(-.62,-.40,y+wob2*1.6)); tc=blend(tc,SHOULDER,back*smooth(-.33,-.25,y+wob2)*.6); tc=blend(tc,RUMP,smooth(-.48,-.56,y+wob2)*smooth(.03,.12,z)); tc=blend(tc,ruffc,ruff); low=smooth(-.47,-.60,y+wob2)*(1-back); tc=blend(tc,rgb('857a68'),low*.75); mid=np.exp(-(x/.016)**2)*(z<.05)*smooth(-.24,-.30,y)*smooth(-.60,-.50,y); tc=blend(tc,tc*.80,mid*(.6+wob*30)); chest=np.exp(-((np.abs(ax-.052)/.05)**2+((y+.355)/.012)**2))*(z<.06); tc=blend(tc,tc*.90,chest*.35)
    sh=np.exp(-((ax-.150)**2+(y+.235)**2*.6+(z-.080)**2*.8)/.070**2); sh=smooth(.16,.62,sh+wob2*7+wob*9); tc=blend(tc,SHOULDER,sh); ruff=ruff*(1-sh); coat=np.maximum(back*smooth(-.62,-.40,y+wob2*1.6)*(1-ruff),sh); col=np.where(t[:,None],tc,col); col=np.where((part==2)[:,None],blend(np.tile(TAIL,(n,1)),RUMP,smooth(-.62,-.56,y)),col)
    cls=np.zeros((n,4)); h=part==0; cls[:,0]=cap; cls[:,2]=np.where(h,(1-cap)*pale,np.where(t,1-coat,1)); cls[:,1]=np.where(h,(1-cap)*(1-pale),np.where(t,coat,0))
    # which way it lies
    out=np.stack([np.clip(x/.045,-1,1)*.2,-.42+0*x,1+0*x],1); d=unit(w); capd=d*1.0+np.stack([0*x,-.25*smooth(.02,.0,z),0*x],1); capd=capd*(1-smooth(.03,.07,z))[:,None]+unit(np.stack([x*4,-.12-1.2*smooth(.05,-.02,y-.02),1+0*x],1))*smooth(.03,.07,z)[:,None]
    chin=np.stack([x*6,-1+0*x,-.55*smooth(.03,-.01,z)+.6*smooth(.02,.06,z)],1); hd=out*(1-smooth(-.085,-.108,y)*smooth(.075,.03,z))[:,None]+chin*(smooth(-.085,-.108,y)*smooth(.075,.03,z))[:,None]; hd=unit(hd)*(1-cap)[:,None]+unit(capd)*cap[:,None]
    nk=np.maximum(smooth(-.05,-.11,y)*smooth(.05,.09,z),smooth(-.118,-.140,y)); hd=hd*(1-nk)[:,None]+np.stack([x*2.8,-1+0*x,.50*np.clip((z-.085)/.05,-1,1)],1)*nk[:,None]
    td=np.stack([-x*.9*smooth(-.25,-.5,y)*(z<.05)+x*2.8*smooth(-.27,-.17,y),-1+0*x,.50*np.clip((z-.085)/.05,-1,1)*smooth(-.29,-.17,y)],1); dr=np.where(h[:,None],hd,td)
    lean=ctex.noise(P,23,1,21)[:,None]*.35*np.stack([1+0*x,0*x,0*x],1)+ctex.noise(P,23,1,22)[:,None]*.35*np.stack([0*x,.3+0*x,1+0*x],1); dr=unit(dr)+lean
    # how long, in metres
    ln=np.full(n,.013); ln=ln*(1-cap)+cap*(.0105+.006*np.exp(-((y-edge-.008)/.012)**2)*(z<.03)); ln+=.013*pale*smooth(.02,.08,z)*(1-cap); ln+=beard*.007; ln*=1-.45*smooth(.012,0,bare); ln=np.where(t,.024+.014*ruff-.006*smooth(.0,-.06,z)*(1-ruff)+.034*smooth(-.525,-.585,y),ln); ln=np.where(part==2,.016,ln); ln*=1-.55*np.clip(ear*1.5,0,1)
    return dict(col=col,fur=fur,len=ln,dir=dr,cls=cls,bare=bare,ear=ear,cap=cap,beard=beard,ruff=np.where(t,ruff,pale))
def arm(P,W,par,B,seat):
    """right arm and hand. seat: rest places of the shoulder and elbow"""
    i={b:k for k,b in enumerate(B)}; x,y,z=P.T; n=len(P); up=W[:,i['upper']]+W[:,i['elbow']]*.5; hand=W[:,5:].sum(1); wob=ctex.noise(P+7,45,2,5)*.010; S,E=seat; a=np.clip(((P-E)@(S-E))/((S-E)@(S-E)),0,1.2)
    fingers=W[:,6:].sum(1); thumb=W[:,i['thumb0']]+W[:,i['thumb1']]+W[:,i['thumb2']]; k=par[:,0]; f=par[:,1]
    # back or palm of the hand: by which side of the middle plane it lies on, seen in each finger's own frame (given in)
    return dict(up=up,hand=hand,wob=wob,a=a,fingers=fingers,thumb=thumb)
