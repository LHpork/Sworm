# Rougher copies for monkeys further away (Blender's python): shape.npz, uv.npz -> lod.npz
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *
import bpy, numpy as np
o=OUT; d=np.load(o+'shape.npz',allow_pickle=True); U=np.load(o+'uv.npz')['uv']; k=int(d['FL'].sum()); out={}
def make(P,FL,FI,uv,w=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); st=np.r_[0,np.cumsum(FL)]; me=bpy.data.meshes.new('m'); me.from_pydata(P.tolist(),[],[FI[st[i]:st[i+1]].tolist() for i in range(len(FL))]); me.uv_layers.new(name='uv').data.foreach_set('uv',uv.astype(np.float32).ravel()); ob=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    if w is not None:
        g=ob.vertex_groups.new(name='keep')
        for i,x in enumerate(w): g.add([i],float(x),'REPLACE')
    return ob
def cut(name,P,FL,FI,uv,goal,w,f):
    ob=make(P,FL,FI,uv,w); t=ob.modifiers.new('t','TRIANGULATE'); t.quad_method='SHORTEST_DIAGONAL'; bpy.ops.object.modifier_apply(modifier='t'); n=len(ob.data.polygons); m=ob.modifiers.new('d','DECIMATE'); m.ratio=goal/n; m.vertex_group='keep'; m.vertex_group_factor=f; m.invert_vertex_group=True; bpy.ops.object.modifier_apply(modifier='d'); me=ob.data
    p=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',p); l=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',l); q=np.empty(len(me.loops)*2); me.uv_layers['uv'].data.foreach_get('uv',q); assert len(l)==3*len(me.polygons); out[name+'_P']=p.reshape(-1,3); out[name+'_T']=l.reshape(-1,3); out[name+'_uv']=q.reshape(-1,3,2); print(name,len(p)//3,'points',len(l)//3,'triangles')
X=d['P']; face=np.exp(-((np.maximum(np.abs(X[:,0])-.03,0)/.02)**2+(np.maximum(np.abs(X[:,1]+.045)-.055,0)/.022)**2))*(X[:,2]<.03)*(d['part']==0)
B=(X,d['FL'],d['FI'],U[:k]); A=(d['AP'],d['AFL'],d['AFI'],U[k:]); fw=d['AW'][:,6:].sum(1)
cut('body1',*B,3300,.10+.72*face,1.); cut('body2',*B,900,.10+.50*face,1.); cut('arm1',*A,1500,.10+.45*fw,1.); cut('arm2',*A,360,.10+.30*fw,1.)
np.savez(o+'lod.npz',**out)
