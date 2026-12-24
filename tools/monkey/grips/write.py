# Writes src/grips.js from the solved holds.
import os, sys; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; from here import *
import sys, json, numpy as np; from scipy.spatial.transform import Rotation as Rot
d=GRIPS; ORDER='pistol uzi shotgun smg ak47 flamer rpg hook machete crowbar bat katana axe hammer bombs mines frost bait coil banana turret dome shotgun+ smg+ ak47+ flamer+ rpg+'.split()
def row(root,ang,pull): q=Rot.from_matrix(root[:3,:3]).as_quat(); q=q*np.sign(q[3] or 1); f=lambda a,n: [float(np.round(v,n))+0. for v in a]; g=lambda v: ('%g'%v).replace('0.','.') if abs(v)<1 else '%g'%v; return '['+', '.join('['+', '.join(g(v) for v in x)+']' for x in (f(root[:3,3],4),f(q,4),np.round(ang).astype(int).tolist(),np.round(pull).astype(int).tolist()) if len(x))+']'
out=[]
for id in ORDER:
    s=np.load(d+id+'.npz'); k=f"'{id}'" if '+' in id else id; out.append(f"  {k}: {row(s['root'],s['ang'],s['pull'])},")
    if 'root2' in s.files: out.append(f"  '{id}-': {row(s['root2'],s['ang2'],s['pull2'])},")
js='''// How a hand holds each thing: where the wrist is, how it is turned, how far every finger is bent, and what the index
// finger adds when it pulls the trigger. Worked out by tools/monkey/grips, which closes a hand round the real shape until
// the skin touches it and nothing goes through. '+' is the other hand at the far end, '-' a left hand where it is not
// simply the right one in a mirror. Lengths in metres, seen from the thing itself; angles in degrees as in limbs.js.
import * as THREE from 'three';

const HOLDS = {
'''+'\n'.join(out)+'''
};
const made = new Map();
/** The hold of hand i (0 left, 1 right) on a thing; fore: at its far end. Null for things nobody has a hold for. */
export function gripOf(id, i, fore = false) {
  const key = id + (fore ? '+' : ''), name = key + i; if (made.has(name)) return made.get(name); const h = !i && HOLDS[key + '-'] || HOLDS[key]; let g = null;
  if (h) { const s = i ? 1 : -1, [p, q, pose, pull] = h; g = { p: new THREE.Vector3(p[0] * s, p[1], p[2]), q: new THREE.Quaternion(q[0], q[1] * s, q[2] * s, q[3]).normalize(), pose: Float32Array.from(pose), pull: pull || null }; } made.set(name, g); return g;
}
'''
open(sys.argv[1],'w').write(js); print(len(js),'bytes')
