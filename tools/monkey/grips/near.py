# near.py <out> ids... : the middle of each thing near the hand, seen from its right (forward is left), 1 cm grid, 0 in red
import sys, numpy as np; import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; from here import *; from field import *; from PIL import Image, ImageDraw
src=arsenal.load(); ids=sys.argv[2:]; tiles=[]
for id in ids:
    name,*r=id.split('@'); z0=float(r[0]) if r else -.02; name,*big=name.split('*'); p,t=merge(name.split('+'),src); p=p*(float(big[0]) if big else 1); lo=np.array((-.06,-.10,z0-.10)); hi=np.array((.06,.10,z0+.10)); f=Field(p,t,lo,hi,.001); m=f.solid; X=60; side=(m[X].astype(int)*110+(m.sum(0)*3).clip(0,140)).clip(0,255).astype(np.uint8)[::-1]
    k=3; I=Image.fromarray(side).resize((side.shape[1]*k,side.shape[0]*k),Image.NEAREST).convert('RGB'); d=ImageDraw.Draw(I); h=side.shape[0]
    for c in range(-40,41):
        u=(c*.01-lo[2])/.001*k; v=(h-1-(c*.01-lo[1])/.001)*k; col=(255,80,50) if c==0 else ((60,90,150) if c%5 else (90,170,220))
        if 0<=u<I.width: d.line([(u,0),(u,I.height)],fill=col)
        if 0<=v<I.height: d.line([(0,v),(I.width,v)],fill=col)
    d.text((4,4),id,fill=(255,255,0)); tiles.append(I)
c=4; W,H=tiles[0].size; I=Image.new('RGB',(W*c+(c-1)*6,(H+6)*-(-len(tiles)//c)),(30,30,30))
for k,i in enumerate(tiles): I.paste(i,(k%c*(W+6),k//c*(H+6)))
I.save(sys.argv[1]); print(I.size)
