// What the store pictures show. Each scene sets the stage, takes one photo and answers a canvas. See stage.js.
import { clear, monkey, worm, boss, lamp, moonAt, title, shoot, grade, lay, heightAt, V, Q } from './stage.js';

const F = [0.581, -0.814], at = (d, s, y) => [F[0] * d - F[1] * s, y, 40 + F[1] * d + F[0] * s], up = ([x, y, z]) => [x, y + heightAt(x, z), z], YAW = 2.52;      // d metres into the clearing and s to the right, seen from the south edge

/** The monkey's face before a red moon, worms closing in from every side. */
export function icon({ size, fov = 13.6, moon = 0.072 }) {
  clear(); const D = 1.5, Y = 1.6, g0 = heightAt(at(D, 0, 0)[0], at(D, 0, 0)[2]), abs = (d, s, y) => { const p = at(d, s, 0); return [p[0], g0 + y, p[2]]; }, eye = abs(0, 0, Y - 0.42), head = abs(D, 0, Y), W = (type, big, wob, pts) => worm(type, pts.map(([d, s, y]) => abs(D + d, s, Y + y)), { low: false, open: 0, big, wob });
  const m = V(...abs(D, 0, Y + 0.03)).sub(V(...eye)); moonAt(m.x, m.y, m.z, moon, 0.3, [1.25, 0.62, 0.45]);
  monkey({ at: at(D, 0, Y), yaw: YAW, nod: -0.26, hands: [[-0.46, -0.72, 0.10], [0.46, -0.72, 0.10]], turn: [[0, 0, 0], [0, 0, 0]], eye, wide: 0.6 });
  W('crawler', 0.40, 1, [[-0.14, -0.142, -0.085], [-0.16, -0.185, -0.058], [-0.18, -0.232, -0.10], [-0.18, -0.24, -0.20], [-0.15, -0.20, -0.36], [-0.1, -0.2, -0.9]]); W('crawler', 0.40, 2, [[-0.14, 0.138, -0.060], [-0.16, 0.18, -0.045], [-0.18, 0.226, -0.09], [-0.18, 0.236, -0.20], [-0.15, 0.20, -0.36], [-0.1, 0.2, -0.9]]);
  W('brute', 0.33, 3, [[0.18, -0.135, 0.090], [0.2, -0.195, 0.135], [0.25, -0.30, 0.115], [0.3, -0.42, -0.05], [0.4, -0.42, -0.4], [0.4, -0.4, -1.2]]); W('brute', 0.33, 4, [[0.18, 0.138, 0.080], [0.2, 0.195, 0.135], [0.25, 0.30, 0.115], [0.3, 0.42, -0.05], [0.4, 0.42, -0.4], [0.4, 0.4, -1.2]]);
  W('brute', 0.36, 5, [[0.4, 0.05, 0.200], [0.42, 0.03, 0.275], [0.5, -0.06, 0.335], [0.7, -0.22, 0.42], [1.0, -0.40, 0.3], [1.3, -0.5, -0.2]]);
  for (const [colour, power, p, wide] of [['#ffd2a8', 2.7, abs(0.5, -0.9, Y + 0.25), 0.6], ['#ff3a1c', 6.5, abs(D + 0.7, 0.7, Y + 0.45), 0.8], ['#ff3a1c', 6.5, abs(D + 0.7, -0.7, Y + 0.45), 0.8], ['#6f8fff', 1.6, abs(0.4, 1.0, Y - 0.2), 0.7]]) lamp(colour, power, p, head, wide);
  return grade(shoot({ at: eye, to: abs(D, 0, Y - 0.028), fov, size, fine: 2, bright: 0.98 }), { dark: 0.5, glow: 0.16 });
}

/** A monkey with a sword in one fist and a worm in the other, a giant behind it, the swarm all round. */
export function cover({ size, fov = 52, aim = 0.90, side = 0, name = null, moon = [0.15, 0.27, 0.16], foot = 0.45, seed = 7, tall = 0 }) {
  clear(); let n = seed; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, me = at(1.45, 0.05, 1.02), yaw = YAW + 0.10, P = V(...up(me)), L = [-0.31, 0.06, 0.36], R = [0.37, 0.15, 0.05], fist = V(L[0], L[1], -L[2]).applyQuaternion(Q(0, yaw, 0)).add(P), by = (d, s, y) => fist.clone().add(V(F[0] * d - F[1] * s, y, F[1] * d + F[0] * s)).toArray();
  moonAt(F[0] * 0.95 - F[1] * moon[0], moon[1], F[1] * 0.95 + F[0] * moon[0], moon[2], 0.55, [1.15, 0.78, 0.62]);
  worm('crawler', [by(-0.16, -0.10, 0.34), by(-0.10, 0.02, 0.36), by(-0.02, 0.07, 0.24), by(0, 0.015, 0.09), by(0, 0, 0), by(0.02, 0.02, -0.12), by(0.06, 0.11, -0.28), by(0.04, 0.24, -0.33), by(-0.03, 0.31, -0.22)], { low: false, open: 0, big: 0.56 });
  monkey({ at: me, yaw, nod: -0.12, tilt: 0.08, hands: [L, R], turn: [[1.35, 0.1, 0.3], [0.95, -0.55, -0.35]], fingers: [[1, 1, 1], [1, 1, 1]], hold: [null, 'katana'], grip: [true, false], eye: up(at(0, 0, 0.75)), wide: 0.45, tail: false });
  const W = (type, big, pts) => worm(type, pts.map((p) => at(...p)), { open: 0, big });
  W('crawler', 1, [[1.38, -0.80, 1.16], [1.30, -0.96, 1.08], [1.32, -1.16, 0.70], [1.6, -1.28, 0.24], [2.0, -1.45, 0.08], [2.7, -1.6, 0.08]]); W('crawler', 1, [[1.16, 0.80, 0.62], [1.12, 0.94, 0.58], [1.3, 1.10, 0.32], [1.62, 1.16, 0.09], [2.2, 1.35, 0.08], [2.8, 1.35, 0.08]]);
  W('brute', 1, [[3.3, -1.55, 1.95], [3.5, -1.95, 1.75], [3.7, -2.15, 1.0], [4.1, -2.35, 0.3], [5.2, -2.6, 0.17], [6.4, -2.4, 0.17]]); W('brute', 1, [[3.7, 1.55, 1.75], [3.9, 1.95, 1.62], [4.1, 2.25, 0.95], [4.6, 2.5, 0.3], [5.6, 2.8, 0.17], [7.0, 2.7, 0.17]]);
  boss(0, [[6.4, 1.3, 3.9], [6.4, 0.7, 4.75], [6.9, -0.4, 5.2], [7.6, -1.2, 4.4], [8.1, -1.4, 2.6], [8.2, -1.2, 0.6], [8.2, -1.0, -3]].map(([d, s, y]) => at(d, s, y + tall * Math.min(1, Math.max(0, y / 4)))), { open: 0 });
  for (let i = 0; i < 16; i++) { const small = i % 3 === 0, d = 2.9 + rnd() * 4.5, s = (rnd() - 0.5) * (d * 0.95 + 1.2), long = small ? 0.8 : 1.65, a = Math.atan2(-s, -d) + (rnd() - 0.5) * 0.7, rear = rnd() < 0.4 ? 0.34 : 0; W(small ? 'grub' : 'crawler', 1, [0, 1, 2, 3, 4, 5].map((j) => { const t = j / 5 * long, b = Math.sin(j * 1.5 + i) * 0.13; return [d - Math.cos(a) * t * -1 - Math.sin(a) * b, s - Math.sin(a) * t + Math.cos(a) * b, (small ? 0.05 : 0.08) + (j === 0 ? rear : j === 1 ? rear * 0.6 : 0)]; })); }
  for (const [d, s, y, k] of [[3.2, -1.15, 2.5, 1], [4.6, 1.7, 2.85, -1], [6.5, 3.6, 3.9, -1]]) worm('flyer', [[0, 0, 0], [0.1, 0.25, 0.07], [0.2, 0.5, -0.03], [0.3, 0.78, 0.08], [0.4, 1.0, -0.05]].map(([a, b, c]) => at(d + a, s + b * k, y + c)), { state: 'fly', open: 0 });
  for (const [colour, power, a, b, wide] of [['#ffd9b0', 4.4, [0.3, -0.9, 1.6], [1.5, 0, 0.9], 0.55], ['#ff5a38', 46, [3.2, 1.4, 1.9], [1.5, 0, 0.95], 0.6], ['#7fa8ff', 30, [2.8, -1.4, 2.0], [1.5, 0, 0.9], 0.6], ['#ffb090', 28, [4.5, 2.2, 1.0], [8, -0.6, 3.5], 0.7], ['#9db6ff', 9, [2.5, 0, 3.2], [5, 0, 0], 0.9]]) lamp(colour, power, up(at(...a)), up(at(...b)), wide);
  const lens = { at: up(at(0, side, 0.66)), to: up(at(1.5, side, aim)), fov, size }, photo = grade(shoot({ ...lens, fine: size[0] > 2000 ? 1.5 : 2 }), { foot }); return name ? lay(photo, logo({ size, ...name })) : photo;
}

/** Only the name, on nothing. */
export function logo({ size, x = 0, y = 0, wide = 0.9 }) {
  clear(); const lens = { at: [0, 50, 0], to: [0, 50, -1], fov: 30, size }; title({ ...lens, x, y, wide }); for (const [colour, power, a] of [['#fff4ea', 7, [1, 51.4, 0.6]], ['#ffb9a0', 3, [-1.6, 50.4, 0.4]], ['#8fa8ff', 2.4, [0.2, 48.6, 0.2]]]) lamp(colour, power, a, [0, 50, -1], 1); return shoot({ ...lens, fine: 2, clear: true, bright: 1.15 });
}

/** name: [scene, what is special about it] */
export const PICTURES = {
  icon: [icon, { size: [1024, 1024] }], 'icon-maskable': [icon, { size: [512, 512], fov: 16.8 }],
  hero: [cover, { size: [2560, 1440], fov: 57, aim: 0.80, name: { y: -0.32, wide: 0.52 } }],      // the store may cut off or cover the top and bottom fifth and the outer tenth at the sides: the letters stay out of there
  square: [cover, { size: [1440, 1440], fov: 58, aim: 0.82, name: { y: -0.35, wide: 0.78 } }],
  portrait: [cover, { size: [1008, 1440], fov: 59, aim: 0.84, name: { y: -0.41, wide: 0.78 } }],
  mini: [cover, { size: [1080, 360], fov: 38, aim: 1.0, side: 1.08, foot: 0, name: { x: 0.02, y: 0.03, wide: 0.45 } }],
  wide: [cover, { size: [3000, 900], fov: 36, aim: 1.02, side: 1.12, foot: 0, name: { x: 0.0, y: 0.03, wide: 0.42 } }],      // Meta wants the name in the middle here
  logo: [logo, { size: [2400, 1000] }],
};
