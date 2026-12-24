// How worms find their way to you: round trees, over logs, up trunks and out along branches. The forest is cut into
// half metre cubes, the ones touching a surface can be crawled through, and a map of "how far to the player from here"
// spreads out from the player over them. A worm just goes downhill on that map, so it can never end up in a dead end.
import { Vector3 } from 'three';
const C = 0.5, HALF = 70, NX = HALF * 2 / C, Y0 = -8, NY = 72, W = 84, H = 40, FAR = 65535, MOST = 300, RINGS = 16;          // MOST: longest way it looks for, in tenths of a metre
const STEPS = []; for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) if (Math.abs(x) + Math.abs(y) + Math.abs(z)) STEPS.push([x, y, z, Math.round(5 * Math.hypot(x, y, z)), x + W * (z + W * y), x + NX * (z + NX * y)]);
const COUNT = STEPS.length, COST = Int32Array.from(STEPS, (s) => s[3]), HERE = Int32Array.from(STEPS, (s) => s[4]), THERE = Int32Array.from(STEPS, (s) => s[5]);
const cell = (v, o) => Math.floor((v - o) / C), t = new Vector3(), t2 = new Vector3();

export class Nav {
  constructor(world) { this.world = world; this.kind = new Uint8Array(NX * NX * NY); this.fields = new Map(); this.turn = 0; }
  /** Can a worm crawl through this cube? Worked out the first time anyone asks. */
  open(x, y, z) {
    if (x < 0 || z < 0 || y < 0 || x >= NX || z >= NX || y >= NY) return false; const i = x + NX * (z + NX * y); let k = this.kind[i]; if (k) return k === 1;
    const px = (x + 0.5) * C - HALF, py = (y + 0.5) * C + Y0, pz = (z + 0.5) * C - HALF, d = Math.hypot(px, pz) > 61 ? 9 : this.world.dist(px, py, pz); this.kind[i] = k = d > -0.16 && d < 0.4 ? 1 : 2; return k === 1;
  }
  /** Keeps a fresh map for everybody the worms are after, a little at a time. budget: how many cubes to look at now. */
  update(players, budget = 420) {
    for (const [p] of this.fields) if (!players.includes(p)) this.fields.delete(p); if (!players.length) return;
    for (let n = 0; n < players.length && budget > 0; n++) { const p = players[this.turn % players.length]; let f = this.fields.get(p); if (!f) this.fields.set(p, f = { now: new Uint16Array(W * W * H).fill(FAR), next: new Uint16Array(W * W * H), at: null, org: [0, 0, 0], ready: false, busy: false }); budget = this.#spread(f, p, budget); if (!f.busy) this.turn++; }
  }
  #spread(f, p, budget) {
    if (!f.busy) {            // start again from where the player is now
      const h = p.head; if (f.ready && f.at.distanceTo(h) < 0.2) { return budget - 1; } f.busy = true; f.from = h.clone(); f.next.fill(FAR); f.o2 = [cell(h.x, -HALF) - (W >> 1), cell(h.y, Y0) - 22, cell(h.z, -HALF) - (W >> 1)]; f.rings = Array.from({ length: RINGS }, () => []); f.cost = 0; f.left = 0;
      const [ox, oy, oz] = f.o2, put = (x, y, z, c) => { const i = x - ox + W * (z - oz + W * (y - oy)); if (c < f.next[i]) { f.next[i] = c; f.rings[c % RINGS].push(i); f.left++; } }, cx = cell(h.x, -HALF), cy = cell(h.y - 0.5, Y0), cz = cell(h.z, -HALF); let best = null, bd = 1e9;
      for (let y = -6; y <= 3; y++) for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) { if (!this.open(cx + x, cy + y, cz + z)) continue; const d = Math.hypot(t.x = (cx + x + 0.5) * C - HALF - h.x, (cy + y + 0.5) * C + Y0 - (h.y - 0.45), (cz + z + 0.5) * C - HALF - h.z); if (d < 0.75) put(cx + x, cy + y, cz + z, Math.round(d * 10)); else if (d < bd) { bd = d; best = [cx + x, cy + y, cz + z]; } }
      if (!f.left && best) { for (let y = -6; y <= 3; y++) for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) if (this.open(cx + x, cy + y, cz + z)) { const d = Math.hypot((cx + x + 0.5) * C - HALF - h.x, (cy + y + 0.5) * C + Y0 - (h.y - 0.45), (cz + z + 0.5) * C - HALF - h.z); if (d < bd + 0.35) put(cx + x, cy + y, cz + z, Math.min(RINGS - 1, Math.round((d - bd) * 10))); } }
      if (!f.left) for (let y = cy; y > cy - 18; y--) if (this.open(cx, y, cz)) { put(cx, y, cz, 0); break; }      // high in the air: the ground below
    }
    const D = f.next, [ox, oy, oz] = f.o2;
    while (f.left > 0 && f.cost < MOST && budget > 0) {
      const ring = f.rings[f.cost % RINGS]; if (!ring.length) { f.cost++; continue; } const i = ring.pop(); f.left--; if (D[i] !== f.cost) continue; budget--;
      const x = i % W, z = Math.floor(i / W) % W, y = Math.floor(i / (W * W)); if (x < 1 || z < 1 || y < 1 || x > W - 2 || z > W - 2 || y > H - 2) continue;
      const gx = ox + x, gy = oy + y, gz = oz + z; if (gx < 1 || gy < 1 || gz < 1 || gx > NX - 2 || gy > NY - 2 || gz > NX - 2) continue; const g = gx + NX * (gz + NX * gy), K = this.kind;
      for (let s = 0; s < COUNT; s++) { const n = f.cost + COST[s], j = i + HERE[s]; if (n >= D[j]) continue; const k = K[g + THERE[s]]; if (k === 2 || k === 0 && !this.open(gx + STEPS[s][0], gy + STEPS[s][1], gz + STEPS[s][2])) continue; D[j] = n; f.rings[n % RINGS].push(j); f.left++; }
    }
    if (f.left <= 0 || f.cost >= MOST) { [f.now, f.next] = [f.next, f.now]; f.org = f.o2; f.at = f.from; f.ready = true; f.busy = false; }
    return budget;
  }
  #index(f, p) { const x = cell(p.x, -HALF) - f.org[0], y = cell(p.y, Y0) - f.org[1], z = cell(p.z, -HALF) - f.org[2]; return x < 1 || y < 1 || z < 1 || x > W - 2 || y > H - 2 || z > W - 2 ? -1 : x + W * (z + W * y); }
  /** Is there wood between here and there? */
  #blocked(p, q) { for (let k = 0.2; k < 0.9; k += 0.2) if (this.world.dist(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k, p.z + (q.z - p.z) * k) < -0.05) return true; return false; }
  /** The way to a player from `p`: writes a point a little further along it, and returns how many metres are left, or null if there is no way known. foot: where the way first leads upwards. */
  way(player, p, out, foot = t2) {
    const f = this.fields.get(player); if (!f?.ready) return null; let i = this.#index(f, p); if (i < 0) return null; const D = f.now; let d = D[i];
    if (d === FAR) { let b = i; for (const s of STEPS) if (D[i + s[4]] < d) { d = D[i + s[4]]; b = i + s[4]; } if (d === FAR) return null; i = b; } const left = d / 10, low = Math.floor(i / (W * W)); out.copy(p); foot.copy(p); let n = 0, up = false;
    for (; n < 5 && d > 0; n++) {
      let b = i, best = d; for (const s of STEPS) { const k = i + s[4]; if (k < 0 || k >= D.length) continue; const q = D[k] + (D[k] === FAR ? 0 : s[3] * 0.02); if (q < best) { best = q; b = k; } } if (b === i) break; i = b; d = D[i];
      const x = i % W, z = Math.floor(i / W) % W, y = Math.floor(i / (W * W)); if (x < 1 || z < 1 || y < 1 || x > W - 2 || z > W - 2 || y > H - 2) break; t.set((x + f.org[0] + 0.5) * C - HALF, (y + f.org[1] + 0.5) * C + Y0, (z + f.org[2] + 0.5) * C - HALF); if (!up) { foot.copy(t); up = y > low; } if (n > 0 && this.#blocked(p, t)) break; out.copy(t);
    }
    return left;
  }
}
