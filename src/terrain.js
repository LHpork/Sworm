// Ground heightfield. The same triangles are drawn and collided with, so hands
// land exactly on what the player sees.
import { noise2, smooth, lerp } from './rng.js';

export const WALL_RADIUS = 68.5;   // invisible, infinitely tall cylinder
export const CLIFF_START = 62.5;   // foot of the visible cliff that hides it
export const SIZE = 192, CELLS = 144, STEP = SIZE / CELLS;

export const PLACES = {
  spawn: { x: 0, z: 34, r: 8 },
  elder: { x: 0, z: -4, r: 8 },
  stones: { x: -34, z: -26, r: 11 },
  mushrooms: { x: 35, z: -27, r: 11 },
  pond: { x: 33, z: 24, r: 10 },
  knuckle: { x: 4, z: -44, r: 9 },
  walk: { x: -33, z: 17, r: 12 },
  log: { x: 15, z: 13, r: 7 },
};
export const PATHS = [
  [[0, 34], [2, 24], [-2, 14], [0, 5]],
  [[0, 5], [-12, 4], [-22, 10], [-31, 15]],
  [[-5, -8], [-16, -14], [-25, -20], [-34, -26]],
  [[4, -10], [6, -22], [2, -33], [4, -40]],
  [[5, -7], [18, -14], [28, -21], [35, -27]],
  [[2, 24], [12, 20], [22, 23], [27, 23]],
  [[-34, -26], [-20, -38], [-6, -42]],
  [[35, -27], [40, -6], [36, 12]],
];
export function pathDistance(x, z) {
  let best = 1e9;
  for (const p of PATHS) for (let i = 0; i + 1 < p.length; i++) {
    const [ax, az] = p[i], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best + (noise2(x * 0.5, z * 0.5) - 0.5) * 1.2;
}
const near = (x, z, p, r) => 1 - smooth(0, r, Math.hypot(x - p.x, z - p.z));

function rawHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = (noise2(x / 24 + 40, z / 24 + 7) - 0.5) * 6.5 + (noise2(x / 9 + 3, z / 9 + 90) - 0.5) * 1.8;
  h = lerp(h, (noise2(x / 24 + 40, z / 24 + 7) - 0.5) * 4, 1 - smooth(0.8, 3, pathDistance(x, z)));
  h += (noise2(x / 2.6, z / 2.6) - 0.5) * 0.22;
  h = lerp(h, 0, 1 - smooth(5, 13, Math.hypot(x, z - 34)));
  h = lerp(h, 0.4, 1 - smooth(4, 11, Math.hypot(x, z + 4)));
  h += 5 * near(x, z, PLACES.stones, 19);
  h -= 2.6 * near(x, z, PLACES.mushrooms, 17);
  h = lerp(h, -2.4, near(x, z, PLACES.pond, 13));
  h += 1.8 * near(x, z, PLACES.knuckle, 14);
  const edge = r + (noise2(x / 7, z / 7) - 0.5) * 2.4 + (noise2(x / 2.4 + 5, z / 2.4) - 0.5) * 1.5;   // crags
  h += smooth(CLIFF_START, CLIFF_START + 7, edge) * (15 + 5 * noise2(x / 11 + 9, z / 11));
  return h;
}

const N = CELLS + 1;
export const heights = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
  heights[j * N + i] = rawHeight(i * STEP - SIZE / 2, j * STEP - SIZE / 2);

/** Height, slopes and up-component of the normal of the triangle under (x, z). */
export function ground(x, z, out = {}) {
  const fx = Math.min(CELLS - 1e-4, Math.max(0, (x + SIZE / 2) / STEP));
  const fz = Math.min(CELLS - 1e-4, Math.max(0, (z + SIZE / 2) / STEP));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
  const a = heights[k], b = heights[k + 1], c = heights[k + N], d = heights[k + N + 1];
  let sx, sz;
  if (u + v <= 1) { sx = b - a; sz = c - a; out.h = a + sx * u + sz * v; }
  else { sx = d - c; sz = d - b; out.h = d - sx * (1 - u) - sz * (1 - v); }
  sx /= STEP; sz /= STEP;
  out.sx = sx; out.sz = sz; out.ny = 1 / Math.sqrt(1 + sx * sx + sz * sz);
  return out;
}
const tmp = {};
export const heightAt = (x, z) => ground(x, z, tmp).h;
