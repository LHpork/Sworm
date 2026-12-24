# Lays the skin out flat for painting (run with Blender's python): shape.npz -> uv.npz (a place in the picture for every corner of every face)
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *
import bpy, sys, numpy as np
o=OUT; d=np.load(o+'shape.npz',allow_pickle=True)
P=np.r_[d['P'],d['AP']+[1.5,0,0]]; n=len(d['P']); FL=np.r_[d['FL'],d['AFL']]; FI=np.r_[d['FI'],d['AFI']+n]; cuts={tuple(e) for e in d['cuts'].tolist()}|{(a+n,b+n) for a,b in d['Acuts'].tolist()}
st=np.r_[0,np.cumsum(FL)]; faces=[FI[st[i]:st[i+1]].tolist() for i in range(len(FL))]
# Two more cuts, or skin that goes all the way round has to be stretched: down the middle of chin and throat, and on from the forearm's seam to the top of the shoulder
import heapq
from collections import Counter,defaultdict
use=Counter(); near=defaultdict(set)
for g in faces:
    for a,b in zip(g,g[1:]+g[:1]): use[(min(a,b),max(a,b))]+=1; near[a].add(b); near[b].add(a)
rim={v for e,k in use.items() if k==1 for v in e}
def way(start,goal,dear):
    best={start:0.}; came={}; todo=[(0.,start)]
    while todo:
        c,a=heapq.heappop(todo)
        if a==goal: break
        if c>best[a]: continue
        for b in near[a]:
            k=c+np.linalg.norm(P[a]-P[b])*dear((P[a]+P[b])/2)
            if k<best.get(b,9e9): best[b]=k; came[b]=a; heapq.heappush(todo,(k,b))
    out=[goal]
    while out[-1]!=start: out.append(came[out[-1]])
    return {(min(a,b),max(a,b)) for a,b in zip(out,out[1:])}
# the free head came with a seam over the crown and round the jaws: ours goes down the back of the head instead, where fur parts anyway
loop=set(d['loop'].tolist()); up={}
def top(a):
    while up.setdefault(a,a)!=a: up[a]=up[up[a]]; a=up[a]
    return a
mine=[e for e in cuts if e[0]<n and e[1]<n and d['part'][e[0]]==0 and d['part'][e[1]]==0 and not (e[0] in loop and e[1] in loop) and d['nose'][e[0]]<=.5 and d['nose'][e[1]]<=.5]
for a,b in mine: up[top(a)]=top(b)
old=min(up,key=lambda v:np.linalg.norm(P[v]-[0,-.095,.171])); cuts-={e for e in mine if top(e[0])==top(old)}
head=[v for v in range(n) if d['part'][v]==0]; crown=min(head,key=lambda v:np.linalg.norm(P[v]-[0,.066,.088])); nape=min((int(v) for v in d['loop'] if P[v][2]>.1),key=lambda v:abs(P[v][0])); print('back from',P[crown].round(3),'to',P[nape].round(3)); cuts|=way(crown,nape,lambda q:1+40*abs(q[0])/.05)
mouth=[v for v in rim if v<n and d['part'][v]==0 and P[v][1]<-.08 and P[v][2]<.02]
for s in (1,-1):                             # the lower jaw is a piece of its own, from the corners of the mouth down to the neck
    a=max(mouth,key=lambda v:s*P[v][0]); b=min((int(v) for v in d['loop']),key=lambda v:np.linalg.norm(P[v]-[s*.078,-.165,.03])); print('jaw from',P[a].round(3),'to',P[b].round(3)); cuts|=way(a,b,lambda q:1.)
mid=[v for v in rim if v<n and d['part'][v]==0 and abs(P[v][0])<.003 and P[v][2]<.02 and P[v][1]<-.07]; over=max(mid,key=lambda v:P[v][1]); edge={v for e in cuts for v in e if v<n and d['nose'][v]>.5 or v<n and any(d['nose'][w]>.5 for w in near[v])}; under=min((v for v in edge if abs(P[v][0])<.003 and v!=over),key=lambda v:np.linalg.norm(P[v]-P[over])); print('lip from',P[over].round(3),'to',P[under].round(3)); cuts|=way(over,under,lambda q:1+40*abs(q[0])/.05)
ends=Counter(v for e in cuts for v in e if e[0]>=n); tips=[v for v,k in ends.items() if k==1 and v not in rim]; tips.sort(key=lambda v:-P[v][2]); pole=max(range(n,len(P)),key=lambda v:P[v][2]); print('open ends of the arm\'s seam',[(P[v]-[1.5,0,0]).round(3).tolist() for v in tips[:6]],'top',(P[pole]-[1.5,0,0]).round(3)); cuts|=way(tips[0],pole,lambda q:1.)
bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('m'); me.from_pydata(P.tolist(),[],faces); ob=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
for e in me.edges: a,b=e.vertices; e.use_seam=(min(a,b),max(a,b)) in cuts
# what matters most gets the most room: the bare face
X=P[:n]; h=d['part']==0; f=np.exp(-((np.maximum(np.abs(X[:,0])-.030,0)/.020)**2+(np.maximum(np.abs(X[:,1]+.045)-.055,0)/.022)**2))*(X[:,2]<.03)*h
vg=ob.vertex_groups.new(name='imp')
for i in range(len(P)): vg.add([i],float(.10+.90*f[i]) if i<n else .5,'REPLACE')
me.uv_layers.new(name='uv'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
print(bpy.ops.uv.unwrap(method='MINIMUM_STRETCH',fill_holes=False,use_weights=True,weight_group='imp',weight_factor=1.3,iterations=60,margin=.002))
bpy.ops.object.mode_set(mode='OBJECT'); uv=np.empty(len(me.loops)*2); me.uv_layers['uv'].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
# islands: faces that hang together without crossing a cut
par=list(range(len(faces)))
def find(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
own={}
for k,g in enumerate(faces):
    for a,b in zip(g,g[1:]+g[:1]):
        e=(min(a,b),max(a,b))
        if e in cuts: continue
        if e in own: par[find(k)]=find(own[e])
        else: own[e]=k
isl=np.array([find(k) for k in range(len(faces))]); ids=np.unique(isl); lay=np.zeros(len(faces),int)
tri=lambda q: .5*abs(sum(q[i][0]*q[(i+1)%len(q)][1]-q[(i+1)%len(q)][0]*q[i][1] for i in range(len(q))))
def area3(g): return sum(np.linalg.norm(np.cross(P[g[i]]-P[g[0]],P[g[i+1]]-P[g[0]]))/2 for i in range(1,len(g)-1))
for k,i in enumerate(ids):
    m=np.where(isl==i)[0]; lay[m]=k; a3=sum(area3(faces[j]) for j in m); a2=sum(tri(uv[st[j]:st[j+1]]) for j in m); v=np.unique([x for j in m for x in faces[j]]); c=P[v].mean(0); kind='arm' if v[0]>=n else 'nose' if d['nose'][v].mean()>.5 else 'head' if (d['part'][v]==0).mean()>.5 else 'trunk' if (d['part'][v]==1).mean()>.5 else 'tail'
    if kind=='arm': W=d['AW'][v-n]; hb=W[:,5:].sum(1).mean(); kind='hand' if hb>.5 else 'arm'
    goal={'nose':1.0,'head':.62,'trunk':.27,'tail':.22,'hand':1.08,'arm':.60}[kind]; s=goal*np.sqrt(a3/max(a2,1e-12)); lo=np.concatenate([np.arange(st[j],st[j+1]) for j in m]); uv[lo]*=s; print(kind,len(m),'faces',round(a3*1e4,1),'cm2',c.round(3))
me.uv_layers['uv'].data.foreach_set('uv',uv.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT') if hasattr(bpy.ops.uv,'select_all') and False else None
bpy.context.scene.tool_settings.use_uv_select_sync=True
print(bpy.ops.uv.pack_islands(rotate=True,rotate_method='ANY',scale=True,margin_method='FRACTION',margin=.0035,shape_method='CONCAVE'))
bpy.ops.object.mode_set(mode='OBJECT'); me.uv_layers['uv'].data.foreach_get('uv',uv2:=np.empty(len(me.loops)*2)); uv=uv2.reshape(-1,2); print('uv',uv.min(0),uv.max(0)); np.savez(o+'uv.npz',uv=uv,island=lay)
# how much room each kind of place gets
dens=np.zeros(len(faces))
for k,g in enumerate(faces): dens[k]=np.sqrt(tri(uv[st[k]:st[k+1]])/max(area3(g),1e-12))
c=np.array([P[g].mean(0) for g in faces])
for name,m in (('eyes',(np.abs(np.abs(c[:,0])-.0235)<.02)&(np.abs(c[:,1])<.012)&(c[:,2]<.02)),('nose',np.abs(c[:,0])*0+((np.abs(c[:,0])<.02)&(c[:,1]<-.05)&(c[:,2]<-.05))>0),('cheek',(np.abs(np.abs(c[:,0])-.035)<.01)&(np.abs(c[:,1]+.05)<.02)&(c[:,2]<.02)),('back of head',(c[:,2]>.1)&(c[:,1]>-.05)&(c[:,0]<.5)),('belly',(np.abs(c[:,1]+.45)<.1)&(np.abs(c[:,0])<.2)),('hand',(c[:,0]>1.3)&(c[:,2]<0)),('forearm',(c[:,0]>1.3)&(c[:,2]>.05)&(c[:,2]<.25)),('used',c[:,0]>-9)): print(name,'px per cm at 2048:',np.round(np.median(dens[m])*20.48,1))
print('filled',sum(tri(uv[st[k]:st[k+1]]) for k in range(len(faces))))
