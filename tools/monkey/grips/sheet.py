# sheet.py out ids... : the saved holds, small, three views each
import sys; import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; from here import *; from specs import *; from draw import draw; from PIL import Image, ImageDraw
T=np.concatenate([F1[:,[0,1,2]],F1[:,[0,2,3]]]); tiles=[]; C=230; left='left' in sys.argv
for id in [a for a in sys.argv[2:] if a!='left']:
    s=np.load(GRIPS+f'{id}.npz'); own=left and 'root2' in s.files; root,ang=(s['root2'],s['ang2']) if own else (s['root'],s['ang']); ids,scale,_=SPEC[id]; p,t=merge(ids); p=p*scale
    if left: p=p*np.array([-1,1,1]); t=t[:,::-1]
    q=skin(fk(ang[None],root[None]),P0,Wh)[0]; parts=[(q,T,(.45,.36,.31)),(p,t,(.10,.115,.14))]; at=root[:3,:3]@np.array([0,-.03,-.075])+root[:3,3]; I=Image.fromarray(np.concatenate([draw(parts,at+np.array(e),at,(C,C),25,u) for e,u in (((-.55,.10,-.02),(0,1,0)),((-.18,.32,.42),(0,1,0)),((.45,.12,.30),(0,1,0)))],1)); ImageDraw.Draw(I).text((4,4),id,fill=(255,255,0)); tiles.append(I)
cols=3; W,H=tiles[0].size; I=Image.new('RGB',(W*cols,H*-(-len(tiles)//cols)))
for k,i in enumerate(tiles): I.paste(i,(k%cols*W,k//cols*H))
I.save(sys.argv[1]); print(I.size)
