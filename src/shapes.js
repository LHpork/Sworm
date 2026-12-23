// Small helpers for building coloured, mergeable character parts.
import * as THREE from 'three';
export const C = (h) => new THREE.Color(h);
/** Bakes a colour (darker towards the bottom) and a transform into a geometry. */
export function part(geo, color, { at, rot, quat, scale, shade = 0.25, indexed = false } = {}) {
  geo = geo.index && !indexed ? geo.toNonIndexed() : geo; geo.deleteAttribute('uv');
  if (scale) geo.scale(...scale); geo.computeBoundingBox();
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), k = C(color), { min, max } = geo.boundingBox;
  for (let i = 0; i < p.count; i++) { const f = 1 - shade + shade * (p.getY(i) - min.y) / (max.y - min.y || 1); c.set([k.r * f, k.g * f, k.b * f], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (rot) geo.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))); if (quat) geo.applyQuaternion(quat); if (at) geo.translate(...at);
  return geo;
}
export const ball = (r, d = 14) => new THREE.SphereGeometry(r, d, Math.round(d * 0.7));
export const leafGeo = (l, w) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w, l * 0.4, 0, l); s.quadraticCurveTo(-w, l * 0.4, 0, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 5 }); };
