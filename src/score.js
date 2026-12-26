// The music. Real instruments, recorded note by note (all in assets/music.mp3), and a composer that plays them as the night goes on:
//   menu    a funeral march: a bell tolls, low strings hold dark chords, and horns or an old piano play the "day of wrath", a chant for the dead from the 13th century
//   rest    the pause menu: the same chant, one note at a time on the old piano, over a low hum of strings
//   calm    between two phases: shivering strings that climb, a far drum, something that groans in the dark, and a roll of drums that grows until the next phase begins
//   fight   war drums and digging basses. More worms: faster, louder, more players. For a boss: brass, an organ and the chant again
// Notes are counted in semitones above a low D (36.7 Hz): 12 is the D above it, 13 is E flat, 24 the next D, and so on.
export const CUTS = {bass: [0.4, 9.5, 73.41], bass_b: [10.02, 8.5, 58.3], cello_c: [18.64, 7.4, 65.39], cello_g: [26.16, 6.8, 97.97], cello_d: [33.08, 8.0, 146.92], cello_f: [41.2, 7.2, 174.6], cello_a: [48.52, 7.7, 219.93], cello_h: [56.34, 8.3, 261.63], trem_c: [64.76, 5.6, 65.0], trem_d: [70.48, 4.7, 146.48], shiver: [75.3, 8.2, 439.56], dig: [83.62, 0.981, 65.57], dig2: [84.7213, 0.988, 65.36], dig_d: [85.8292, 0.772, 146.94], dig_d2: [86.7211, 0.782, 146.91], horn_d: [87.6236, 5.4, 146.65], horn_f: [93.1436, 5.4, 174.63], horn_a: [98.6636, 5.4, 219.88], blare: [104.1836, 4.8, 147.0], tuba: [109.1036, 2.9, 77.98], bone_f: [112.1236, 5.3, 87.3], bone_b: [117.5436, 4.6, 116.54], stab: [122.2636, 0.794, 117.36], pedal: [123.1776, 8.5, 65.58], organ: [131.7976, 6.5, 77.8], bell: [138.4176, 8.999, 296.0], gong: [147.5366, 10.965, 70.9], crash: [158.6218, 6.476, 0], swell: [165.2181, 7.0, 0], key_low: [172.3381, 8.991, 34.65], key: [181.4492, 6.994, 69.23], key_f: [188.5633, 4.995, 175.08], bowed: [193.6779, 8.0, 587.14], glass: [201.7979, 7.0, 961.01], wail: [208.9179, 4.6, 0], wail2: [213.6379, 3.8, 422.2], groan: [217.5579, 2.3, 130.1], groan2: [219.9779, 3.1, 104.1], groan3: [223.1979, 5.0, 81.7], boom: [228.3179, 3.4, 0], drum: [231.8379, 1.282, 0], drum2: [233.2395, 1.285, 0], drum3: [234.6441, 1.186, 0], stick: [235.9498, 0.983, 0], timp: [237.0531, 2.8, 70.27], timp_b: [239.9731, 2.8, 59.71], roll: [242.8931, 7.0, 69.8], iron: [250.0131, 0.894, 0]};      // written by tools/music/build.py. [where it starts in the file (s), how long it is (s), how high it sounds (Hz, 0 = no note)]
const CLICK = 0.1, D = 36.708, hz = (n) => D * 2 ** (n / 12), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
const PLAYERS = { bass: ['bass_b', 'bass'], cello: ['cello_c', 'cello_g', 'cello_d', 'cello_f', 'cello_a', 'cello_h'], trem: ['trem_c', 'trem_d'], horn: ['horn_d', 'horn_f', 'horn_a'], brass: ['tuba', 'bone_f', 'bone_b', 'blare'], key: ['key_low', 'key', 'key_f'], dig: ['dig', 'dig_d'], dig2: ['dig2', 'dig_d2'] };
/** Which recording of these players is nearest to the note? */
export const near = (who, n) => !PLAYERS[who] ? who : PLAYERS[who].reduce((a, b) => Math.abs(Math.log2(hz(n) / CUTS[b][2])) < Math.abs(Math.log2(hz(n) / CUTS[a][2])) ? b : a);

/** The march, eight parts of 9.6 seconds. low: basses. pad: cellos. tune: four long notes. */
export const MARCH = [
  { low: 12, pad: [19, 24, 27], bell: true, knock: true },
  { low: 12, pad: [19], tune: [27, 26, 27, 24] },
  { low: 12, pad: [20, 25, 29], bell: true },
  { low: 12, pad: [20, 23, 26, 29], groan: true },
  { low: 8, pad: [15, 20], tune: [23, 22, 23, 20] },
  { low: 12, pad: [19, 24, 27], bell: true, tune: [31, 30, 31, 27], on: 'key' },
  { low: 13, pad: [20, 25], tune: [28, 27, 28, 25] },
  { low: 7, pad: [19, 23, 29, 32], gather: true },
];
const TUNES = ['horn', 'key', 'bowed', 'cello'], BEAT = 1.2;
/** The fight, eight bars of twelve. ROOTS: how far each bar moves away from D. DIG: what the basses do in a bar. DRUM: [step, how hard, from which heat on]. */
const ROOTS = [0, 0, 1, 0, -4, -4, -5, -1], DIG = [[0, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0, 0], [0, 0, 1, 0, 0, 0, 6, 0, 5, 1, 0, 0]], DRUM = [[0, 1, 0], [3, 0.5, 0.5], [5, 0.4, 0.65], [6, 0.85, 0], [8, 0.4, 0], [9, 0.55, 0], [10, 0.35, 0.75], [11, 0.5, 0.45]], WRATH = [27, 26, 27, 24, 26, 22, 24, 24];

export class Score {
  /** music and cues: { dry, wet }, two ways out each: straight, and through an echo. */
  constructor(ctx, music, cues) { this.c = ctx; this.music = music; this.cues = cues; this.tape = null; this.shift = 0; this.scene = ''; this.bus = null; this.next = this.bar = this.quiet = 0; this.ghost = ''; this.rising = false; this.todo = []; }
  /** The recordings are here. Some browsers put a little silence in front, so look where the click at the beginning is. */
  load(tape) { const x = tape.getChannelData(0), n = Math.min(x.length, Math.floor(tape.sampleRate * 0.35)); let at = 0; for (let i = 0; i < n; i++) if (Math.abs(x[i]) > Math.abs(x[at])) at = i; this.shift = Math.abs(x[at]) > 0.2 ? at / tape.sampleRate - CLICK : 0; this.tape = tape; }

  /** One recording. n: which note, or speed for things without one. long, rise, fall, skip: seconds. loud: 0 to 1. side: -1 left to 1 right. far: 0 is right here, 1 is only the echo. dark: nothing above this (Hz). to: bends until it is this many times as high. late: most of the rise comes at the end. */
  play(who, at, o = {}) { if (o.bus) this.#sound(who, at, o); else this.todo.push({ who, at, o }); }
  #sound(who, at, { n = null, speed = 1, long = 99, rise = 0, fall = 0.2, skip = 0, loud = 0.5, side = 0, far = 0.35, dark = 0, to = 1, late = false, bus = this.bus }) {
    const c = this.c, id = near(who, n), [start, length, tone] = CUTS[id], rate = n === null ? speed : hz(n) / tone, t = Math.max(at, c.currentTime), dur = Math.min(long, (length - skip) / (rate * (1 + to) / 2)), k = Math.min(1, dur / (rise + fall + 0.001)), s = c.createBufferSource(), g = c.createGain(), v = g.gain; let end = s;
    s.buffer = this.tape; s.playbackRate.setValueAtTime(rate, t); if (to !== 1) s.playbackRate.linearRampToValueAtTime(rate * to, t + dur);
    if (dark) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dark; f.Q.value = 0.5; end.connect(f); end = f; }
    if (rise) { v.setValueAtTime(0, t); if (late) for (const [x, y] of [[0.35, 0.12], [0.7, 0.42]]) v.linearRampToValueAtTime(loud * y, t + rise * k * x); v.linearRampToValueAtTime(loud, t + rise * k); } else v.setValueAtTime(loud, t); v.setValueAtTime(loud, t + dur - fall * k); v.linearRampToValueAtTime(0, t + dur); end.connect(g); end = g;
    if (side && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = side; end.connect(p); end = p; }
    for (const [way, much] of [[bus.dry, 1 - far * 0.85], [bus.wet, far]]) if (much > 0) { const w = c.createGain(); w.gain.value = much; end.connect(w).connect(way); }
    s.start(t, Math.max(0, start + this.shift + skip)); s.stop(t + dur + 0.02);
  }
  /** Hands the browser the notes that are due soon, a few in every frame. Whatever a hiccup made too late is left out, not played in a heap. */
  #write(now) { const l = this.todo; let n = 0; for (let i = l.length - 1; i >= 0; i--) { const e = l[i]; if (e.at > now + 0.3 || n > 3 && e.at > now + 0.12) continue; l[i] = l[l.length - 1]; l.pop(); if (now - e.at > (e.o.rise ? 1 : 0.12)) continue; this.#sound(e.who, e.at, e.o); n++; } }
  #turn(scene) {
    const c = this.c, t = c.currentTime, old = this.bus, way = (to) => { const g = c.createGain(); g.connect(to); return g; };
    if (old) { for (const g of [old.dry, old.wet]) g.gain.setTargetAtTime(0, t, scene === 'fight' ? 0.35 : 0.6); setTimeout(() => { old.dry.disconnect(); old.wet.disconnect(); }, 6000); }
    this.bus = { dry: way(this.music.dry), wet: way(this.music.wet) }; this.scene = scene; this.bar = 0; this.todo.length = 0; this.rising = false; this.next = Math.max(t + 0.06, this.quiet);
  }
  /** Every frame. heat: 0 to 1, how bad the fight is. soon: seconds until the next phase. Always composes a little ahead, so that no slow frame ever shakes the beat. */
  tick(scene, { heat = 0, boss = false, soon = 99 } = {}) {
    if (!this.tape) return; const now = this.c.currentTime; if (scene !== this.scene) this.#turn(scene); if (this.next < now) this.next = now + 0.05;
    while (this.next < now + 0.35) { this.next += this[scene](this.next, this.bar, heat, boss); this.bar++; }
    if (scene === 'calm' && soon < 7.4 && soon > 1.5 && !this.rising) { this.rising = true; this.#gather(now + 0.05, soon - 0.05); } this.#write(now);
  }

  /** On the two menus nothing may be rough for long: no trembling bows, no rolls, and no overtones of the deepest strings. Through the small speakers of a headset all of that is a buzz. */
  menu(t, bar) {
    const M = MARCH[bar % 8], round = Math.floor(bar / 8), long = BEAT * 8;
    this.play('bass', t, { n: M.low, rise: 2.4, fall: 2.8, long: long + 1, loud: 0.85, side: 0.15, far: 0.3, dark: 260 }); this.play('pedal', t + 3.4, { n: M.low, rise: 2.6, fall: 2.2, long: long - 3, loud: 0.55, side: -0.1, far: 0.4, dark: 260 });
    M.pad.forEach((n, i) => this.play('cello', t + 0.3 + i * 0.7 + rnd(0, 0.3), { n: n + rnd(-0.04, 0.04), rise: 2.8, fall: 3.2, long, loud: M.pad.length > 2 ? 0.46 : 0.58, side: [0.45, -0.3, 0.1, -0.55][i], far: 0.45, dark: n < 22 ? 900 : 1300 }));
    if (M.bell) { this.play('bell', t + 0.02, { n: 24, loud: 0.85, far: 0.55, side: -0.12, dark: 2600 }); if (M.knock) { this.play('gong', t, { n: 12, loud: 0.34, far: 0.5, dark: 1400 }); this.play('boom', t, { loud: 0.6, far: 0.4 }); for (const n of [12, 24]) this.play('key', t + 0.01, { n, loud: 0.34, far: 0.45, side: 0.2, dark: 1500 }); } }
    const on = M.on || TUNES[(round + (bar % 8 === 4 ? 1 : 0)) % 4]; if (M.tune && (round < 1 || Math.random() < 0.8)) M.tune.forEach((n, i) => this.#tune(on, t + BEAT * 2 * i, n, i));
    if (!M.gather) for (const [b, k] of [[M.knock ? 4 : 0, 0.75], [6.5, 0.42], [7, 0.68]]) this.play('drum3', t + b * BEAT, { speed: 0.8, loud: k, far: 0.75, dark: 900, side: -0.3 });      // a drum, far away
    else { [0, 2, 3.5, 4.75, 5.75, 6.5, 7.1, 7.55].forEach((b, i) => { this.play('drum3', t + b * BEAT, { speed: 0.8, loud: 0.5 + i * 0.14, far: 0.85 - i * 0.07, dark: 800 + i * 150, side: -0.3 + i * 0.05 }); if (i > 3) this.play('boom', t + b * BEAT, { loud: 0.12 * (i - 3), far: 0.5 }); }); this.play('swell', t + long - 3.7, { speed: 0.78, loud: 0.46, far: 0.5, dark: 2600 }); }
    if (M.groan) this.#ghost(t + 1.5, 1, 'groan2'); else if (Math.random() < 0.6) this.#ghost(t + rnd(1.5, 6.5), 1);
    return long;
  }
  #tune(on, t, n, i) {
    const long = BEAT * 2 * (i === 3 ? 1.5 : 1.12);
    if (on === 'key') this.play('key', t, { n, long: 5, fall: 1.5, loud: 0.5, far: 0.5, side: 0.25, dark: 2200 });
    else if (on === 'bowed') for (const [m, k] of [[24, 0.42], [12, 0.6]]) this.play('bowed', t - 0.1, { n: n + m, skip: 1.4, long: long + 0.9, rise: 0.45, fall: 1.3, loud: k, far: 0.6, side: m > 12 ? 0.3 : 0 });
    else if (on === 'cello') for (const [m, k] of [[0, 0.78], [-12, 0.62]]) this.play('cello', t, { n: n + m, long, rise: 0.3, fall: 0.5, loud: k, far: 0.35, side: 0.2, dark: 1800 });
    else for (const [d, side] of [[0, -0.35], [0.05, -0.05]]) this.play('horn', t + (side ? rnd(0, 0.04) : 0), { n: n + d, long, rise: 0.2, fall: 0.5, loud: 0.5, far: 0.45, side });
  }
  /** Something out there. Never the same thing twice in a row. */
  #ghost(t, k = 1, what = pick(['groan', 'groan2', 'groan3', 'glass', 'bowed', ...(this.scene === 'calm' ? ['wail', 'wail2', 'shiver'] : [])].filter((w) => w !== this.ghost))) {
    this.ghost = what; const side = rnd(-0.8, 0.8), o = { side, far: 0.85 };
    if (what.startsWith('groan')) this.play(what, t, { ...o, speed: what === 'groan3' ? rnd(0.8, 1.1) : rnd(0.5, 0.8), rise: 0.2, fall: 0.6, loud: 0.75 * k, to: rnd(0.8, 1.05) });
    else if (what.startsWith('wail')) this.play(what, t, { ...o, speed: rnd(0.3, 0.42), rise: 1.5, fall: 2.5, loud: 0.5 * k, dark: 1400 });
    else if (what === 'glass') this.play('glass', t, { ...o, n: pick([44, 48, 42]), rise: 2, fall: 2.5, loud: 0.2 * k, to: 0.985 });
    else if (what === 'bowed') this.play('bowed', t, { ...o, n: pick([42, 49, 37]), rise: 1, fall: 3, loud: 0.4 * k, to: 0.944 });
    else for (const [i, d] of [0, 1].entries()) this.play('shiver', t + i * 0.8, { ...o, n: 43 + d, rise: 3, fall: 3, long: 6.5, loud: 0.26 * k, side: i ? -0.5 : 0.5, dark: 2600 });
  }

  rest(t, bar) {
    const long = BEAT * 5, n = [27, 26, 27, 24, 26, 22, 24, 12][bar % 8];
    this.play('bass', t, { n: 12, rise: 2, fall: 2.2, long: long + 1.8, loud: 0.85, side: 0.15, far: 0.3, dark: 260 }); for (const [i, m] of [[0, 19], [1, bar % 4 === 2 ? 25 : 24]]) this.play('cello', t + 0.4 + i * 1.2, { n: m, rise: 2.4, fall: 2.6, long: long + 0.6, loud: 0.55, side: i ? 0.45 : -0.45, far: 0.5, dark: i ? 1200 : 900 });
    this.play('key', t + BEAT, { n, loud: 0.6, long: 6, fall: 2, far: 0.55, side: -0.15, dark: 2000 }); if (bar % 8 === 0) this.play('bell', t, { n: 24, loud: 0.5, far: 0.7, dark: 2200 });
    for (const [b, k] of [[3.5, 0.5], [4, 0.85]]) this.play('drum3', t + b * BEAT, { speed: 0.8, loud: k, far: 0.75, dark: 900, side: -0.3 }); if (Math.random() < 0.4) this.#ghost(t + rnd(0.5, 4), 0.8); return long;
  }
  /** The last seconds before a phase: drums and gongs grow, strings slide up, and all of it breaks off as the horn calls. */
  #gather(t, secs) {
    // slowly at first, then faster and faster. Whatever has a shorter recording joins later, so that everything ends together
    const grow = (who, o, most = secs) => { const [, length, tone] = CUTS[near(who, o.n)], long = Math.min(most, secs, length / (hz(o.n) / tone * (1 + (o.to || 1)) / 2)); this.play(who, t + secs - long, { ...o, long, rise: long, fall: 0.12, late: true }); };
    for (const [n, side] of [[7, 0.25], [12, -0.25]]) { grow('roll', { n, loud: 1.5, far: 0.35, side, dark: 2600 }); grow('roll', { n, loud: 1.7, far: 0.3, side: -side, dark: 3200 }, 3.2); }
    for (const [n, side] of [[36, 0.5], [37, -0.5]]) grow('shiver', { n, to: 1.5, loud: 1, far: 0.45, side, dark: 3600 }); grow('trem', { n: 12, to: 1.2, loud: 1.1, far: 0.35, dark: 1500 });
    if (secs > 3.7) this.play('swell', t + secs - 3.7, { speed: 0.78, long: 3.85, fall: 0.15, loud: 1, far: 0.4, dark: 4200 });
  }

  calm(t, bar) {
    const beat = 0.8, long = beat * 6, up = Math.min(7, bar >> 1), wide = Math.min(1, 0.45 + bar * 0.07);
    for (const [n, side] of [[12, 0.2], [bar % 4 === 3 ? 13 : 24, -0.3]]) this.play('trem', t, { n, rise: 1.4, fall: 1.4, long: long + 0.9, loud: 0.5 * wide, far: 0.4, side, dark: 900 });
    if (bar % 2 === 0) { this.play('bass', t, { n: 12, rise: 2, fall: 3, long: long * 2, loud: 0.7, far: 0.3, dark: 600 }); for (const [i, n] of [24, 25].entries()) this.play('cello', t + i * 1.6, { n, rise: 3, fall: 3, long: long * 1.7, loud: 0.42, far: 0.5, side: i ? 0.4 : -0.4, dark: 1100 }); }
    for (const [i, side] of [[0, 0.55], [1, -0.55]]) this.play('shiver', t + i * 0.3, { n: 38 + up + i, skip: rnd(0, 1.5), rise: 1.6, fall: 1.6, long: long + 1.2, loud: 0.34 * wide, far: 0.6, side, dark: 2400 });
    for (const [b, k] of [[0, 0.7], [2.5, 0.35], [3, 0.6]]) this.play('drum3', t + b * beat, { speed: 0.78, loud: k * 0.8, far: 0.65, dark: 1000 });
    if (Math.random() < 0.45) this.#ghost(t + rnd(0.5, 3), 0.9); return long;
  }

  fight(t, bar, heat, boss) {
    const step = 60 / ((boss ? 76 : 82) + 24 * heat) / 3, long = step * 12, root = boss ? 0 : ROOTS[bar % 8], at = (i) => t + i * step + rnd(0, 0.006), last = bar % 4 === 3;
    for (const [i, k, from] of DRUM) if (heat >= from) { this.play(i % 6 ? 'drum2' : 'drum', at(i), { speed: rnd(0.95, 1.03) * (i % 6 ? 1.08 : 0.94), loud: 1.35 * k, far: 0.22, side: i % 6 ? 0.25 : -0.1 }); if (heat > 0.7 && k > 0.45) this.play('stick', at(i), { speed: rnd(0.9, 1), loud: 0.42 * k, far: 0.3, side: -0.35 }); }
    if (bar % 2 === 0) this.play('boom', t, { loud: 0.6, far: 0.25 }); if (last) for (const [i, k] of [[9, 0.5], [10, 0.65], [11, 0.85]]) this.play(i % 2 ? 'timp' : 'timp_b', at(i), { n: 7 + root + (i === 11 ? 0 : 5), loud: k, far: 0.3, side: 0.3, long: 1.2 }); else if (bar % 2) this.play('timp', at(6), { n: 12 + root, loud: 0.6, far: 0.3, side: 0.3 });
    DIG[bar % 2].forEach((d, i) => { const hard = i % 3 === 0; if (heat < 0.5 && (i === 1 || i === 4 || i === 7 || i === 10)) return; const n = 12 + root + d; for (const [m, k] of [[0, 0.42], [12, 0.2]]) this.play(i % 2 ? 'dig2' : 'dig', at(i), { n: n + m, long: step * (hard ? 2 : 1.4), fall: 0.09, loud: k * (hard ? 1 : 0.62), far: 0.18, side: m ? 0.35 : 0.1, dark: 3200 }); });
    this.play('bass', t, { n: 12 + root, rise: 0.5, fall: 0.6, long: long + 0.4, loud: 0.34, far: 0.2, dark: 700 });
    if (heat > 0.45 || boss) for (const [i, side] of [[0, 0.6], [1, -0.6]]) this.play('shiver', t, { n: 43 + (boss ? bar % 4 : bar % 8) + i, skip: rnd(0, 1.5), rise: 0.6, fall: 0.6, long: long + 0.5, loud: 0.1 + 0.24 * heat, far: 0.4, side, dark: 3600 });
    if (boss) {
      for (const i of [0, 1]) { const n = WRATH[(bar % 4) * 2 + i]; for (const [m, k, side] of [[0, 0.62, -0.3], [-12, 0.8, 0.3]]) this.play('brass', at(i * 6), { n: n + m, long: step * 6.2, rise: 0.05, fall: 0.18, loud: k, far: 0.3, side, dark: 3000 }); }
      this.play('organ', t, { n: 12, rise: 0.15, fall: 0.3, long: long + 0.25, loud: 0.34, far: 0.35, dark: 2200 }); if (bar % 4 === 0) this.play('bell', t, { n: 24, loud: 0.55, far: 0.4 }); if (bar % 2) this.play('iron', at(6), { speed: 0.7, loud: 0.42, far: 0.5, side: 0.5 });
    } else if (heat > 0.5) {
      if (bar % 4 === 0) for (const [m, side] of [[0, 0.3], [7, -0.3]]) this.play('brass', t, { n: 12 + root + m, long: step * 9, rise: 0.25, fall: 0.7, loud: 0.2 + 0.4 * heat, far: 0.35, side, dark: 2400 });
      if (bar % 2 && heat > 0.65) for (const m of [7, 8]) this.play('stab', at(0), { n: 12 + root + m, loud: 0.42, far: 0.35, side: m === 7 ? -0.4 : 0.1, dark: 3600 });
    }
    return long;
  }

  // ---- single calls, over everything else -------------------------------------
  /** A phase begins: a war horn calls twice, the second time higher. The drums wait for it. */
  horn() {
    if (!this.tape) return false; const t = this.c.currentTime + 0.02, bus = this.cues; this.quiet = t + 2.5;
    for (const [d, up, long, k] of [[0, 0, 1.15, 0.85], [1.05, 1, 2.6, 1.05]]) { for (const [who, n, side] of [['tuba', 12, 0], ['bone_f', 12, 0.35], ['bone_b', 19, -0.35], ['blare', 24, 0.1]]) this.play(who, t + d + rnd(0, 0.02), { n: n + up, long, rise: 0.07, fall: long * 0.3, loud: k * (who === 'blare' ? 0.8 : 1), far: 0.45, side, dark: 3400, bus }); this.play('boom', t + d, { loud: 0.8, far: 0.4, bus }); this.play('drum', t + d, { speed: 0.85, loud: 0.6, far: 0.4, bus }); }
    this.play('gong', t + 1.05, { n: 13, loud: 0.45, fall: 2, long: 6, far: 0.5, dark: 2600, bus }); return true;
  }
  /** A boss comes up. */
  sting() {
    if (!this.tape) return false; const t = this.c.currentTime + 0.02, bus = this.cues; this.quiet = t + 2.8;
    this.play('crash', t, { speed: 0.8, loud: 0.7, far: 0.45, bus }); this.play('boom', t, { loud: 1, far: 0.4, bus }); this.play('drum', t, { speed: 0.7, loud: 0.9, far: 0.4, bus });
    for (const [who, n, side] of [['tuba', 11, 0], ['bone_f', 12, 0.4], ['bone_b', 18, -0.4], ['blare', 25, 0.2], ['blare', 30, -0.2]]) this.play(who, t, { n, long: 2.8, rise: 0.03, fall: 1.4, loud: 0.42, far: 0.45, side, dark: 4200, bus });
    for (const [n, side] of [[48, 0.6], [49, -0.6], [54, 0]]) this.play('shiver', t, { n, long: 4, rise: 0.05, fall: 2.4, loud: 0.3, to: 1.06, far: 0.5, side, bus }); this.play('wail', t + 0.4, { speed: 0.75, loud: 0.5, far: 0.6, side: -0.5, bus }); return true;
  }
  /** You die: a fist on the piano, the bell, and everything sinks. The menu waits until it is over. */
  death() {
    if (!this.tape) return false; const t = this.c.currentTime + 0.02, bus = this.cues; this.quiet = t + 4;
    for (const n of [0, 1, 12, 18]) this.play('key', t, { n, loud: 0.5, long: 6, fall: 2.5, far: 0.45, bus }); this.play('gong', t, { speed: 0.75, loud: 0.65, long: 7, fall: 3, far: 0.5, bus }); this.play('bell', t + 0.9, { n: 20, loud: 0.75, long: 8, fall: 4, far: 0.6, dark: 2400, bus });
    for (const [n, side] of [[24, 0.4], [25, -0.4], [30, 0]]) this.play('cello', t, { n, rise: 0.04, fall: 2.4, long: 4.6, loud: 0.62, to: 0.5, far: 0.45, side, dark: 2200, bus }); return true;
  }
}
