# What each hand hold wants. Everything for a right hand, in the thing's own frame (forward -z, up y).
import sys; import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; from here import *; from solve import *
WRAP=[0,24,34,26,28, 0,48,58,36, 0,52,60,38, 0,54,60,38, -2,56,58,36]; SIG=[13,13,15,13,14]+[7,20,20,14]*4
F3={f+str(k):(1.5,.35) for f in ('middle','ring','pinky') for k in range(3)}
GUN=dict(kind='gun',pose=[-4,16,20,14,16, 3,22,40,26, 0,56,66,40, 0,58,66,40, -2,58,64,38],sig=SIG,touch={**F3,'index0':(.35,.0),'thumb2':(1.5,.3),'thumb1':(.6,.15),'thenar':(1.2,.25),'heel':(1.0,.2),'pads':(1.2,.12),'fork':(1.6,.3)},arm=(.05,-.10,1.0),armw=9,upw=4)
BAR=dict(kind='bar',pose=WRAP,sig=SIG,touch={**F3,**{f'index{k}':(1.5,.35) for k in range(3)},'thumb2':(1.3,.25),'thumb1':(.4,.1),'thenar':(1.0,.2),'heel':(1.2,.2),'pads':(1.2,.12)},arm=(.05,-.12,1.0),armw=6,upw=8)
def unit(v): v=np.array(v,float); return v/np.linalg.norm(v)
def gun(up,centre,trigger,r=.019,thumb=(-.018,.014,-.022),**k): S=dict(GUN,**k); S['thumb']=thumb; S['thn']=(-1,0,0); S['up']=-unit(up); S['arm']=unit(S['arm']); S['trigger']=np.array(trigger,float)+np.array([0,0,-.0028]); S['start']=[start(up,S['arm'],centre,r)]; return S
def bar(up,centre,r,high=.038,**k): S=dict(BAR,**k); S.setdefault('thumb',tuple(np.array(centre)+unit(up)*high+np.array([-r-.002,0,0])+np.cross(unit(up),(1,0,0))*r*.5)); S.setdefault('thn',(-1,0,0)); S['up']=-unit(up); S['arm']=unit(S['arm']); S['start']=[start(up,S['arm'],centre,r)]; return S
AX=(0,.93,-.37); BAR['alike']=(1,2,3)
def low(S):
    a=S['start'][0]; b=a.copy(); b[1,3]-=.012; c=a.copy(); c[2,3]+=.012; c[1,3]-=.006; S['start']=[a,b,c]; S['touch']=dict(S['touch'],fork=(1.2,.2)); return S
P2={f+str(k):(1.6,.4) for f in ('index','middle','ring','pinky') for k in (1,2)}
DISC=dict(kind='disc',pose=[10,30,10,14,14, 4,40,20,12, 0,42,22,14, -2,42,24,14, -6,40,24,14],sig=SIG,touch={**P2,'thumb2':(1.6,.4),'pads':(.8,.05),'fork':(1.0,.1)},alike=(1,2,3),armw=6,upw=0)
def disc(c,r,low): S=dict(DISC); S['up']=np.zeros(3); S['arm']=unit((.28,-.20,1)); S['thumb']=(c[0]+r*.42,c[1]+.004,c[2]+r*.38); S['thn']=(0,1,0); S['thw']=.25; S['start']=[place((.72,-.70,0),S['arm'],(-.030,-.022,-.060),(c[0]+r*.68,c[1]-.012,c[2]+r*.72)),place((.35,-.94,0),S['arm'],(-.020,-.026,-.070),(c[0]+r*.45,low,c[2]+r*.55))]; return S
FOREG=dict(kind='fore',pose=[10,14,20,14,16, 4,34,44,28, 0,36,46,30, 0,36,46,30, -3,34,44,28],sig=SIG,touch={**P2,**{f+'0':(.8,.15) for f in ('index','middle','ring','pinky')},'thumb2':(1.4,.35),'pads':(1.3,.15),'thenar':(1.0,.15),'heel':(.6,.08)},alike=(1,2,3),armw=6,upw=2.5)
def fore(c,r): S=dict(FOREG); S['up']=np.array((0,0,1.)); S['arm']=unit((.42,-.58,.70)); S['thumb']=(r+.002,c[1]+.004,c[2]-.030); S['thn']=(1,0,0); S['thw']=.22; S['start']=[place((-.45,-.89,0),S['arm'],(0,-.020-r,-.066),c)]; return S
SPEC={
 'pistol':(['pistol'],1,gun((0,1,-.16),(0,-.010,0),(0,.012,-.0565))),
 'uzi':(['uzi'],1,gun((0,1,-.02),(0,-.020,.0),(0,.014,-.063),r=.022)),
 'shotgun':(['shotgun'],1,low(gun((0,1,-.30),(0,-.046,.020),(0,.013,-.0615),arm=(.03,-.55,.85),armw=5,thumb=(-.021,-.004,.000),thw=.45,stay=0))),
 'smg':(['smg'],1,gun((0,1,-.06),(0,-.015,.0),(0,.012,-.0615))),
 'ak47':(['ak47'],1,gun((0,1,-.32),(0,-.015,.008),(0,.014,-.0585))),
 'flamer':(['flamer'],1,gun((0,1,-.18),(0,-.015,.008),(0,.014,-.0605))),
 'rpg':(['rpg'],1,gun((0,1,-.10),(0,-.015,.005),(0,.013,-.0615))),
 'hook':(['hook'],1,gun((0,1,-.16),(0,-.015,.005),(0,.014,-.0615))),
 'machete':(['machete'],1,bar(AX,(0,.0,-.006),.017,thumb=None)),
 'crowbar':(['crowbar'],1,bar(AX,(0,.0,-.0),.011,thumb=None)),
 'bat':(['bat'],1,bar(AX,(0,.0,-.0),.014,thumb=None)),
 'katana':(['katana'],1,bar(AX,(0,.014,-.006),.015,thumb=None)),
 'axe':(['axe'],1,bar(AX,(0,.0,-.0),.017,thumb=None)),
 'hammer':(['hammer'],1,bar(AX,(0,.0,-.0),.017,thumb=None)),
 'bombs':(['bombs'],1,bar((0,1,0),(0,-.004,-.045),.033,thumb=(-.031,.026,-.028),thn=(-.8,0,.6),armw=5)),
 'frost':(['frost'],1,bar((0,1,0),(0,-.004,-.048),.029,thumb=(-.028,.034,-.034),thn=(-.8,0,.6),armw=5)),
 'bait':(['bait'],1,bar((0,1,-.25),(0,-.034,-.010),.013,thumb=(-.013,.004,-.020),thw=.2,armw=5)),
 'banana':(['banana'],1,bar((.12,1,.16),(.012,.005,-.030),.019,high=.045,thumb=(-.006,.050,-.026),armw=5)),
 'coil':(['coil'],.72,bar((0,1,0),(0,.098,0),.015,high=.045,armw=5)),
 'turret':(['turret'],.5,bar((0,1,0),(0,.112,0),.018,high=.040,armw=5)),
 'mines':(['mines'],1,disc((0,.017,-.082),.074,-.020)),
 'dome':(['dome'],1,disc((0,.012,-.075),.076,-.016)),
 'shotgun+':(['shotgun','shotgun_pump'],1,fore((0,.047,-.31),.024)),
 'smg+':(['smg'],1,fore((0,.060,-.25),.024)),
 'ak47+':(['ak47'],1,fore((0,.066,-.30),.022)),
 'flamer+':(['flamer'],1,fore((0,-.008,-.26),.033)),
 'rpg+':(['rpg'],1,bar((0,1,.03),(0,.006,.211),.016,high=.035,armw=5)),
}
def run(id,out=None,iters=70):
    ids,scale,S=SPEC[id]; p,t=merge(ids); p=p*scale; c=S['start'][0][:3,3]*.4; m=S['start'][0]; o=m[:3,:3]@np.array([0,-.02,-.08])+m[:3,3]; F=Field(p,t,o-.115,o+.115,.0015); best=None
    for m in S['start']:
        for a in S.get('angs',[S['pose']]):
            r=solve(F,S,m,np.array(a,float),iters); best=r if best is None or r[2]<best[2] else best
    return best,(p,t)
