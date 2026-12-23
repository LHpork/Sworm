// Puts the forest together: ground, timber, stones, leaves, then the air, water, sky and moon.
// Everything is merged per map sector, so a headset draws only what is in view, in few calls.
import * as THREE from 'three';
import { mulberry, noise2, smooth, clamp } from './rng.js';
import { heights, CELLS, STEP, SIZE, heightAt } from './terrain.js';
import { Builder, sector, buildTimber } from './timber.js';
import { buildStones } from './stones.js';
import { buildFoliage, wind } from './foliage.js';
import { groundMaterial } from './surfaces.js';

const col = (h) => new THREE.Color(h), v = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export const SUN = new THREE.Vector3(0.52, 0.66, -0.55).normalize();

export function buildForest(L, T, scene) {
  const rng = mulberry(99), root = new THREE.Group(); scene.add(root);
  const add = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; root.add(m); return m; };

  // ---- ground ----------------------------------------------------------
  {
    const N = CELLS + 1, mat = groundMaterial(T, L), c = new THREE.Color(1, 1, 1), n = new THREE.Vector3(), H = (i, j) => heights[Math.min(CELLS, Math.max(0, j)) * N + Math.min(CELLS, Math.max(0, i))], P = CELLS / 4;
    for (let pj = 0; pj < 4; pj++) for (let pi = 0; pi < 4; pi++) {
      const b = new Builder();
      for (let j = 0; j <= P; j++) for (let i = 0; i <= P; i++) { const I = pi * P + i, J = pj * P + j, x = I * STEP - SIZE / 2, z = J * STEP - SIZE / 2; n.set(H(I - 1, J) - H(I + 1, J), 2 * STEP, H(I, J - 1) - H(I, J + 1)).normalize(); c.setScalar(clamp(0.5 + (noise2(x / 9 + 60, z / 9) - 0.5) * 0.75 + (noise2(x / 3.1, z / 3.1 + 60) - 0.5) * 0.6, 0.1, 0.9)); b.vert(v.set(x, H(I, J), z), n, c, 0, 0); }
      for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) { const a = j * (P + 1) + i, d = a + P + 1; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
      add(b.geometry(), mat).renderOrder = 2;               // after whatever stands on it, for the same reason
    }
  }
  buildTimber(L, T, add); buildStones(L, T, add);
  const { foliage, grass, near, reach } = buildFoliage(L, T, add, root);
  const instanced = (geo, mat, items) => {
    const by = {}; for (const it of items) (by[sector(it.p.x, it.p.z)] ??= []).push(it); const out = [];
    for (const k in by) { const m = new THREE.InstancedMesh(geo, mat, by[k].length); by[k].forEach((it, i) => { M.compose(it.p, it.q ?? Q.setFromAxisAngle(UP, it.rot ?? 0), it.scale); m.setMatrixAt(i, M); }); m.computeBoundingSphere(); m.boundingSphere.radius += 1; m.matrixAutoUpdate = false; root.add(m); out.push(m); }
    return out;
  };

  // ---- air: light shafts, drifting motes, water, birds, butterflies -------
  const shafts = [];
  {
    const g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicMaterial({ map: T.shaft, color: '#7fa2d6', transparent: true, opacity: 0.045, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), items = [];
    const q0 = new THREE.Quaternion().setFromUnitVectors(UP, SUN);
    for (const [x, z, s] of [[-5, 26, 1.1], [6, 22, 0.9], [-3, 8, 1.2], [9, -8, 1.3], [-12, 2, 1], [-34, -26, 1.6], [35, -27, 1.6], [31, 24, 1.3], [3, -38, 1.2], [-28, 18, 1.1], [18, 6, 1]]) for (const r of [0, 1.05, 2.1]) { const q = q0.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, r)); items.push({ p: new THREE.Vector3(x, heightAt(x, z), z).addScaledVector(SUN, 7.5 * s), q, scale: new THREE.Vector3(3.2 * s, 17 * s, 1) }); }
    shafts.push(...instanced(g, m, items)); for (const i of shafts) i.renderOrder = 5;
  }
  const motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: wind, uC: { value: new THREE.Vector3() }, uMap: { value: T.glow } },
    vertexShader: `uniform float uT; uniform vec3 uC; attribute float k; varying float vA; void main(){ vec3 p = position + vec3(sin(uT*.3+k*40.)*.6, uT*(.06+.05*k), cos(uT*.23+k*70.)*.6); p = uC + mod(p - uC + 9., 18.) - 9.; vec4 mv = viewMatrix*vec4(p,1.); float d=-mv.z; vA = smoothstep(9.,4.,d)*smoothstep(.3,1.2,d)*(.35+.65*abs(sin(uT*.8+k*90.))); gl_PointSize = clamp((14.+22.*k)/d*3., 2., 40.); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D uMap; varying float vA; void main(){ gl_FragColor = vec4(vec3(.75,.42,.3), texture2D(uMap, gl_PointCoord).a*vA*.7); }` }));
  { const p = [], k = []; for (let i = 0; i < 260; i++) { p.push(rng() * 18, rng() * 18, rng() * 18); k.push(rng()); } motes.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); motes.geometry.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); motes.frustumCulled = false; root.add(motes); }
  {
    // Dark water. It mirrors the sky and the moon, is thin and clear at the edge, and hides what is deep.
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: wind, uSun: { value: SUN } },
      vertexShader: `attribute float deep; varying vec3 vW; varying float vD;\n#include <fog_pars_vertex>
        void main(){ vD = deep; vec4 w = vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uT; uniform vec3 uSun; varying vec3 vW; varying float vD;\n#include <fog_pars_fragment>
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float wave(vec2 p){ return ns(p*1.3+vec2(uT*.22,uT*.1))*.55 + ns(p*3.1-vec2(uT*.3,-uT*.17))*.3 + ns(p*7.7+uT*.35)*.12; }
        void main(){ vec2 p = vW.xz; float a = wave(p), dx = wave(p+vec2(.06,0.))-a, dz = wave(p+vec2(0.,.06))-a; vec3 e = normalize(cameraPosition-vW), n = normalize(vec3(-dx*.55,1.,-dz*.55)), r = reflect(-e,n); float f = .04+.96*pow(1.-max(dot(n,e),0.),5.);
        float wood = smoothstep(.2,.62,r.y+.22*ns(r.xz*9.)+.08*ns(r.xz*31.)), s = max(dot(r,uSun),0.); vec3 sky = mix(vec3(.006,.008,.01), mix(vec3(.05,.045,.06),vec3(.014,.02,.045),r.y) + vec3(.32,.06,.04)*pow(s,14.), wood);
        vec3 c = mix(vec3(.022,.0025,.002), vec3(.006,.001,.001), smoothstep(.1,1.2,vD)); c = mix(c, sky, f) + vec3(1.,.55,.42)*(pow(s,900.)*5.+pow(s,120.)*.25)*wood; float film = smoothstep(.62,.8,ns(p*.9+uT*.03)+.3*ns(p*4.)); c += vec3(.02,.006,.004)*film*(1.-f);
        gl_FragColor = vec4(c, smoothstep(0.,.1,vD)*mix(.5,.97,smoothstep(.0,.55,vD)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        }` });
    const g = new THREE.CircleGeometry(L.pond.r + 3.5, 72), ring = new THREE.RingGeometry(0.01, L.pond.r + 3.5, 72, 26), p = ring.attributes.position, deep = new Float32Array(p.count); g.dispose();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + L.pond.x, z = -p.getY(i) + L.pond.z; p.setXYZ(i, x, L.pond.y, z); deep[i] = L.pond.y - heightAt(x, z); } ring.setAttribute('deep', new THREE.BufferAttribute(deep, 1)); ring.computeBoundingSphere(); const w = new THREE.Mesh(ring, m); w.renderOrder = 2; root.add(w);
  }
  {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0, 0, 0.4, 1, 0, -0.1, 0, 0, -0.5, -1, 0, -0.1, 0, 0, 0.4], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); const make = (n) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; root.add(i); return i; };
    const birds = make(12 * 1), flies = make(18), hues = ['#8f8a7a', '#6d7480', '#9a8f7c', '#7c6a64'].map(col), spots = L.flowers.filter((_, i) => i % 9 === 0).slice(0, 18);
    for (let i = 0; i < 12; i++) birds.setColorAt(i, col('#050507')); for (let i = 0; i < 18; i++) flies.setColorAt(i, hues[i % 4]);
    const p = new THREE.Vector3(), p2 = new THREE.Vector3(), s = new THREE.Vector3(), o = new THREE.Object3D();
    root.userData.fly = (t) => {
      for (let i = 0; i < 12; i++) { const f = (T) => p2.set(Math.cos(T * 0.12 + i * 0.9) * (28 + (i % 4) * 6), 27 + (i % 5) * 2 + Math.sin(T * 0.3 + i), Math.sin(T * 0.12 + i * 0.9) * (28 + (i % 4) * 6)); p.copy(f(t)); o.position.copy(p); o.lookAt(f(t - 0.5)); const w = Math.sin(t * 9 + i * 2) * smooth(-0.3, 0.4, Math.sin(t * 0.5 + i)); o.scale.set(0.55 - Math.abs(w) * 0.15, 1, 0.5); o.rotation.z += w * 0.35; o.updateMatrix(); birds.setMatrixAt(i, o.matrix); }
      for (let i = 0; i < spots.length; i++) { const c = spots[i].p, f = (T) => p2.set(c.x + Math.sin(T * 0.7 + i) * 1.6 + Math.sin(T * 2.3 + i * 5) * 0.3, c.y + 0.75 + Math.sin(T * 1.9 + i) * 0.3, c.z + Math.cos(T * 0.55 + i * 2) * 1.6); p.copy(f(t)); o.position.copy(p); o.lookAt(f(t - 0.2)); s.set(0.02 + 0.055 * Math.abs(Math.sin(t * 11 + i)), 1, 0.075); o.scale.copy(s); o.updateMatrix(); flies.setMatrixAt(i, o.matrix); }
      birds.instanceMatrix.needsUpdate = flies.instanceMatrix.needsUpdate = true;
    };
  }

  // ---- sky, sun, fog -------------------------------------------------------
  const fogCol = col('#151b21'); scene.fog = new THREE.Fog(fogCol, 3, 52);
  // The clouds are worked out once, into a picture of the whole sky; stars and moon are drawn sharp on top of them.
  const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.; a*=.5; } return s; }\n';
  const clouds = new THREE.WebGLRenderTarget(2048, 2048, { format: THREE.RGFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const bake = (renderer) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 u;' + NOISE + `void main(){ vec2 q=u*1.1; float r=dot(q,q); vec3 v=vec3(2.*q.x,1.-r,2.*q.y)/(1.+r); vec2 p=v.xz/(max(v.y,0.)+.22)*1.5; gl_FragColor=vec4(smoothstep(.42,.78,fbm(p+fbm(p*.7)*.6))*smoothstep(.02,.26,v.y), fbm(p*2.3+4.), 0., 1.); }` }));
    const was = renderer.getRenderTarget(), s = new THREE.Scene(); s.add(q); renderer.setRenderTarget(clouds); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(was); q.geometry.dispose(); q.material.dispose();
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN }, uF: { value: fogCol }, uT: wind, tClouds: { value: clouds.texture } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uSun,uF; uniform float uT; uniform sampler2D tClouds; ${NOISE}
      void main(){ vec3 v=normalize(d); float s=dot(v,uSun), up=max(v.y,0.), glow=exp(-(1.-s)*26.), wide=exp(-(1.-s)*4.5); vec3 c=mix(uF*1.7, vec3(.0045,.0065,.014), smoothstep(.1,.95,v.y)); c+=vec3(.05,.012,.008)*wide+vec3(.03,.006,.004)*exp(-up*8.);
        vec2 sky=texture2D(tClouds, v.xz/(1.+max(v.y,-.1))/2.2+.5).rg; float k=sky.r, disc=0.; vec3 cloud=vec3(.012,.013,.018)+vec3(.42,.12,.075)*glow*(.4+.8*sky.g)+vec3(.075,.022,.016)*wide*(.5+sky.g);
        vec2 sp=v.xz/(abs(v.y)+.6)*90., g=floor(sp); if (v.y>.1 && h(g)>.988) { vec2 sf=fract(sp)-.5; float big=h(g+3.); c+=mix(vec3(1.,.86,.7),vec3(.7,.82,1.),h(g+9.))*smoothstep(.05+.07*big,.0,length(sf+(vec2(h(g+1.),h(g+2.))-.5)*.6))*smoothstep(.1,.5,v.y)*(.15+.85*big*big)*(.8+.2*sin(uT*3.+big*40.)); }
        vec3 moon=vec3(0.); if (s>.99) { vec3 X=normalize(cross(vec3(0.,1.,0.),uSun)), Y=cross(uSun,X); vec2 q=vec2(dot(v,X),dot(v,Y))/.062; float r2=dot(q,q); disc=smoothstep(1.,.95,r2); float z=sqrt(max(0.,1.-r2)), sea=smoothstep(.42,.62,fbm(q*1.15+3.)), pit=n(q*9.)*.5+n(q*21.)*.5; moon=mix(vec3(.95,.42,.27),vec3(.42,.14,.09),sea*.8)*(.72+.4*pit)*(.45+.55*z); }
        c+=vec3(.5,.13,.07)*exp(-(1.-s)*130.)*(1.-disc)*.8; c=mix(c,moon*1.15,disc); c=mix(c,cloud,k*(.9-.45*disc)); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (h(gl_FragCoord.xy)-.5)/160.;
      }` }));
  sky.renderOrder = 3; sky.frustumCulled = false; root.add(sky);     // last, so that only what shows between the trees is worked out
  root.add(new THREE.HemisphereLight('#8d9cb4', '#4a3f38', 2.6));
  const sun = new THREE.DirectionalLight('#c3cde0', 3.4); sun.position.copy(SUN).multiplyScalar(130); const sc = sun.shadow.camera; sc.left = sc.bottom = -74; sc.right = sc.top = 74; sc.near = 20; sc.far = 260; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.05; root.add(sun);

  let level = 2, drop = 0, trouble = 0; const set = () => { const k = [1, 0.8, 0.6, 0.42][drop]; reach.value = [18, 26, 34][level] * k; const density = [0.45, 0.8, 1][level] * k; for (const g of grass) g.count = Math.floor(g.userData.full * density); for (const s of shafts) s.visible = drop < 2; };
  return {
    root, sun, foliage, bake, puffs: L.trees.flatMap((t) => t.puffs),
    quality(q) { sun.castShadow = q > 0; level = q; drop = trouble = 0; set(); },
    /** Draws less undergrowth when the device cannot keep up. slow: seconds a picture takes, on average. rate: how many a second it should manage (72 in a headset, 60 on most screens). Goes back up only after a long calm stretch. Answers how much has been dropped, 0 to 3. */
    ease(slow, dt, rate = 72) { trouble = slow > 1.17 / rate ? Math.max(0, trouble) + dt : slow < 1.06 / rate ? Math.min(0, trouble) - dt : 0; if (trouble > 4 && drop < 3) { drop++; trouble = 0; set(); } else if (trouble < -45 && drop) { drop--; trouble = 0; set(); } return drop; },
    update(t, eye) { wind.value = t; motes.material.uniforms.uC.value.copy(eye); sky.position.copy(eye); root.userData.fly(t); for (const g of grass) g.visible = Math.hypot(g.userData.x - eye.x, g.userData.z - eye.z) < reach.value + 7; for (const g of near) g.visible = Math.hypot(g.userData.x - eye.x, g.userData.z - eye.z) < reach.value + 12; },
  };
}
