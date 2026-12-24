# A proper picture of the painted monkey: look.py out.png size views...   (Blender's python)
import bpy, sys, json, numpy as np, os, tempfile
from mathutils import Vector, Matrix
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; o=OUT; out,size=sys.argv[1],int(sys.argv[2]); want=sys.argv[3:]; EXTRA=os.environ.get('CARDS')
d=np.load(o+'shape.npz',allow_pickle=True); U=np.load(o+'uv.npz')['uv']; G=np.load(o+'posed.npz',allow_pickle=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def image(n,data): i=bpy.data.images.load(o+n); i.colorspace_settings.name='Non-Color' if data else 'sRGB'; return i
mat=bpy.data.materials.new('skin'); mat.use_nodes=True; nt=mat.node_tree; bs=nt.nodes['Principled BSDF']
def tex(n,data): t=nt.nodes.new('ShaderNodeTexImage'); t.image=image(n,data); return t
c=tex('t_col.png',False); r=tex('t_rgh.png',True); nn=tex('t_nrm.png',True); nm=nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map='uv'; nt.links.new(nn.outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],bs.inputs['Normal']); nt.links.new(c.outputs[0],bs.inputs['Base Color']); nt.links.new(r.outputs[0],bs.inputs['Roughness'])
if os.environ.get('SSS','1')=='1': bs.inputs['Subsurface Weight'].default_value=.12; bs.inputs['Subsurface Radius'].default_value=(.004,.0015,.0008); bs.inputs['Subsurface Scale'].default_value=1
def add(name,P,FL,FI,uv,m,flip=False,normals=None):
    st=np.r_[0,np.cumsum(FL)]; F=[FI[st[i]:st[i+1]].tolist() for i in range(len(FL))]; me=bpy.data.meshes.new(name); me.from_pydata([(x,-z,y) for x,y,z in P.tolist()],[],F); l=me.uv_layers.new(name='uv'); l.data.foreach_set('uv',uv.astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.materials.append(m)
    if flip: me.flip_normals()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); return ob
k=int(d['FL'].sum()); add('body',G['body'],d['FL'],d['FI'],U[:k],mat); add('armR',G['right'],d['AFL'],d['AFI'],U[k:],mat); add('armL',G['left'],d['AFL'],d['AFI'],U[k:],mat,True)
# eyes
em=bpy.data.materials.new('eye'); em.use_nodes=True; b=em.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.06; b.inputs['Coat Weight'].default_value=1; t=em.node_tree.nodes.new('ShaderNodeVertexColor'); t.layer_name='c'; em.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
for s in (1,-1):
    n=64; a=np.linspace(0,np.pi,n//2+1); th=np.linspace(0,2*np.pi,n,endpoint=False); q=np.array([[np.sin(i)*np.cos(j),np.sin(i)*np.sin(j),-np.cos(i)] for i in a for j in th]); f=[[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j] for i in range(n//2) for j in range(n)]; an=np.arccos(np.clip(-q[:,2],-1,1)); streak=.8+.2*np.sin(np.tile(th,n//2+1)*37)*np.sin(np.tile(th,n//2+1)*11); co=np.where(an[:,None]<.23,[[.003,.002,.002]],np.where(an[:,None]<.60,np.array([[.30,.115,.028]])*streak[:,None]*(.55+.45*np.clip((.60-an)/.15,0,1))[:,None],[[.045,.02,.012]]))
    p=q*.0122+np.array([s*.0235,-.0003,.0122]); H=G['headM']; p=p@H[:3,:3].T+H[:3,3]; me=bpy.data.meshes.new('e'); me.from_pydata([(x,-z,y) for x,y,z in p.tolist()],[],f); v=me.color_attributes.new('c','FLOAT_COLOR','POINT'); v.data.foreach_set('color',np.c_[co,np.ones(len(co))].astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth',[True]*len(f)); me.materials.append(em); e=bpy.data.objects.new('e',me); bpy.context.collection.objects.link(e)
if EXTRA:                                 # hair cards
    H=np.load(o+EXTRA); hm=bpy.data.materials.new('hair'); hm.use_nodes=True; nt=hm.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.6; t=nt.nodes.new('ShaderNodeTexImage'); t.image=image('hair.png',False); vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='c'; mu=nt.nodes.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; nt.links.new(vc.outputs[0],mu.inputs[6]); nt.links.new(t.outputs[0],mu.inputs[7]); nt.links.new(mu.outputs[2],b.inputs['Base Color']); nt.links.new(t.outputs[1],b.inputs['Alpha']); at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='nn'; nt.links.new(at.outputs['Vector'],b.inputs['Normal'])
    for side in H['sides']:
        P,F,uv,C,N=(H[f'{side}_{x}'] for x in ('P','F','uv','c','N')); me=bpy.data.meshes.new('h'); me.from_pydata([(x,-z,y) for x,y,z in P.tolist()],[],F.tolist()); l=me.uv_layers.new(name='uv'); l.data.foreach_set('uv',uv[F.ravel()].astype(np.float32).ravel()); v=me.color_attributes.new('c','FLOAT_COLOR','POINT'); v.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth',[True]*len(F)); na=me.attributes.new('nn','FLOAT_VECTOR','POINT'); na.data.foreach_set('vector',np.stack([N[:,0],-N[:,2],N[:,1]],1).astype(np.float32).ravel()); me.materials.append(hm); e=bpy.data.objects.new('h',me); bpy.context.collection.objects.link(e)
sc.render.engine='CYCLES'; sc.cycles.samples=int(os.environ.get('SAMPLES','24')); sc.cycles.use_denoising=False; sc.cycles.max_bounces=4; sc.cycles.transparent_max_bounces=24; sc.render.resolution_x=sc.render.resolution_y=size; sc.view_settings.view_transform='AgX'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.36,.42,.50,1); w.node_tree.nodes['Background'].inputs[1].default_value=.9
cam=bpy.data.cameras.new('c'); cam.clip_start=.001; co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); sc.camera=co
def sun(e,a): l=bpy.data.lights.new('s','SUN'); l.energy=e; l.angle=a; q=bpy.data.objects.new('s',l); bpy.context.collection.objects.link(q); return q
key,rim=sun(3.4,.06),sun(1.6,.2); V=json.load(open(o+'views.json')); tmp=tempfile.mkdtemp(dir=o); px=[]
for i,k in enumerate(want):
    v=V[k]; e=Vector((v['eye'][0],-v['eye'][2],v['eye'][1])); t=Vector((v['to'][0],-v['to'][2],v['to'][1])); co.location=e; q=(t-e).to_track_quat('-Z','Y'); co.rotation_euler=q.to_euler(); cam.lens=v.get('lens',70); cam.clip_start=v.get('near',.001); key.rotation_euler=(q.to_matrix()@Matrix.Rotation(-.75,3,'X')@Matrix.Rotation(-.75,3,'Y')).to_euler(); rim.rotation_euler=(q.to_matrix()@Matrix.Rotation(-2.4,3,'X')@Matrix.Rotation(.6,3,'Z')).to_euler()
    sc.render.filepath=f'{tmp}/{i}.png'; bpy.ops.render.render(write_still=True); im=bpy.data.images.load(sc.render.filepath); a=np.empty(size*size*4,np.float32); im.pixels.foreach_get(a); px.append(a.reshape(size,size,4)[::-1])
cols=int(os.environ.get('COLS','3')); cols=min(cols,len(px)); rows=-(-len(px)//cols); S=np.zeros((rows*size,cols*size,4),np.float32); S[...,3]=1
for i,a in enumerate(px): S[i//cols*size:(i//cols+1)*size,i%cols*size:(i%cols+1)*size]=a
im=bpy.data.images.new('s',cols*size,rows*size); im.pixels.foreach_set(S[::-1].ravel()); im.filepath_raw=out; im.file_format='PNG'; im.save(); __import__('shutil').rmtree(tmp)
