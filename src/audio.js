// The night, worms, weapons and wet things are made here, out of noise and tones. The music is recordings of real instruments: see score.js.
import { onSetting } from './settings.js';
import { Score } from './score.js';
const rnd = (a, b) => a + Math.random() * (b - a);
const VOICES = { pistol: [5200, 0.16, 1.1, 210, 1], uzi: [6800, 0.09, 0.75, 270, 0.6], shotgun: [5000, 0.25, 1.6, 140, 0.8], smg: [5800, 0.1, 0.8, 230, 0.7], ak47: [4600, 0.17, 1.15, 165, 1.1], turret: [7600, 0.07, 0.5, 330, 0] };

export class Audio {
  constructor() { this.ctx = null; this.mode = 'menu'; this.nextCry = 4; this.heat = 0; this.boss = false; this.soon = 99; this.levels = { volume: 0.8, music: 0.5, voices: 0.8 }; onSetting((k, v) => { if (k in this.levels) { this.levels[k] = v; this.#mix(); } }); this.#fetch(); }
  /** The recordings the music is played with. Without them (no connection, say) there is only the night to hear, and the next click asks again. */
  #fetch() {
    const Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; if (this.tape || this.asked || !Off) return; this.asked = true; const room = () => { try { return new Off(1, 1, 32000); } catch { return new Off(1, 1, 44100); } };      // 32000 is what the file has, and saves a third of the memory
    this.ready = fetch('assets/music.mp3', { priority: 'low' }).then((r) => { if (!r.ok) throw new Error('music.mp3 is missing'); return r.arrayBuffer(); }).then((b) => room().decodeAudioData(b)).then((tape) => { this.tape = tape; this.score?.load(tape); }).catch(() => { this.asked = false; });
  }
  /** Browsers only allow sound after a click, so this runs from the first one. */
  start() {
    this.#fetch(); if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.musicBus = c.createGain(); const comp = c.createDynamicsCompressor(); this.master.connect(comp); this.musicBus.connect(comp); const out = c.createGain(); out.gain.value = 0.85; comp.connect(out); out.connect(c.destination);      // a little room, so that a massacre does not crackle
    this.voices = c.createGain(); const even = c.createDynamicsCompressor(); even.threshold.value = -20; even.ratio.value = 5; this.voices.connect(even); even.connect(c.destination);      // players’ voices have a way out of their own, so that no explosion pushes them down
    const n = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.2, c.sampleRate); for (let k = 0; k < 2; k++) { const x = ir.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.5; this.verb.connect(vg); vg.connect(this.master);
    const r = c.sampleRate, hall = c.createBuffer(2, Math.round(r * 3.6), r); for (let k = 0; k < 2; k++) { const x = hall.getChannelData(k); let a = 0, b = 0, w = 0, g = 0; for (let i = Math.round(r * 0.02); i < x.length; i++) { if (!w || i % 64 === 0) { const s = i / r; w = 1 - Math.exp(-6.28 * (300 + 4200 * Math.exp(-s * 1.7)) / r); g = 10 ** (-0.85 * s) * Math.min(1, (3.6 - s) * 3) / Math.sqrt(w); } a += (Math.random() * 2 - 1 - a) * w; b += (a - b) * w; x[i] = b * g; } }      // a hall as big as the night: the later the echo, the darker
    this.hall = c.createConvolver(); this.hall.buffer = hall; this.hall.connect(this.musicBus); this.score = new Score(c, { dry: this.musicBus, wet: this.hall }, { dry: this.master, wet: this.verb }); if (this.tape) this.score.load(this.tape);
    this.wind = this.#bed(280, 0.7, 'lowpass', 0.1); this.leaves = this.#bed(3800, 0.5, 'bandpass', 0.02); this.rush = this.#bed(700, 0.8, 'bandpass', 0); this.fire = this.#bed(650, 0.6, 'lowpass', 0);
    this.#mix();
  }
  /** Not a sound while nobody can hear it: the headset is off, or the page is out of sight. */
  still(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  #bed(freq, q, type, gain) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rnd(0.8, 1.1); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain; s.connect(f).connect(g).connect(this.master); s.start(0, Math.random() * 2); return { f, g }; }
  #mix() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.levels.volume, t, 0.05); this.musicBus.gain.setTargetAtTime(this.levels.music * (this.mode === 'menu' ? 0.9 : 0.7), t, 0.8); this.voices.gain.setTargetAtTime(this.levels.voices * 2.2, t, 0.05); }
  /** 'fight' while you play, 'menu' for the main menu, 'pause' for a menu in the middle of the game. No wings and no flames on any menu: nothing would switch them off there. */
  setMode(m) { if (m === this.mode) return; this.mode = m; if (m !== 'fight') { this.buzz(0); this.flame(false); } this.#mix(); }
  /** Somebody's voice, heard from where their monkey is. own: our own microphone, which we only look at. level(): how loud it is right now, 0 to 1. Null until sound may play. */
  ear(track, own = false) {
    const c = this.ctx; if (!c) return null; const stream = new MediaStream([track]), src = c.createMediaStreamSource(stream), look = c.createAnalyser(), wave = new Uint8Array(look.fftSize = 512); src.connect(look); let tap, g, p;
    if (!own) {
      tap = document.createElement('audio'); tap.muted = true; tap.srcObject = stream; tap.play().catch(() => {});      // Chrome only fetches a voice from the net if an audio element listens too, even a silent one
      g = c.createGain(); g.gain.value = 0; p = c.createPanner(); p.panningModel = 'HRTF'; p.rolloffFactor = 0; src.connect(g).connect(p).connect(this.voices);
    }
    return {
      level() { look.getByteTimeDomainData(wave); let n = 0; for (let i = 0; i < wave.length; i += 2) n += (wave[i] - 128) ** 2; return Math.min(1, Math.sqrt(Math.sqrt(n * 2 / wave.length) / 128) * 2); },
      at(pos, loud) { const t = c.currentTime; g.gain.setTargetAtTime(loud, t, 0.06); if (pos) for (const k of 'XYZ') p['position' + k].setTargetAtTime(pos[k.toLowerCase()], t, 0.03); },
      stop() { src.disconnect(); if (own) return; tap.srcObject = null; g.disconnect(); p.disconnect(); },
    };
  }
  #at(pos) { const c = this.ctx, p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 0.9; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; p.connect(this.master); return p; }
  #burst(out, { f = 800, q = 1, dur = 0.12, gain = 0.4, type = 'bandpass', to = f, delay = 0 }) { const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 2, dur + 0.05); }
  #tone(out, { f, to = f, dur = 0.2, gain = 0.3, type = 'sine', delay = 0, attack = 0.004 }) { const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02); }

  surface(name, pos, strength) {
    if (!this.ctx) return; const o = this.#at(pos), k = Math.min(1, 0.15 + strength * 0.16), p = rnd(0.9, 1.12);
    if (name === 'wood') { this.#tone(o, { f: 210 * p, to: 120, dur: 0.09, gain: k * 0.8, type: 'triangle' }); this.#burst(o, { f: 1500 * p, dur: 0.06, gain: k * 0.5 }); }
    else if (name === 'stone') { this.#burst(o, { f: 2600 * p, q: 1.6, dur: 0.05, gain: k * 0.8 }); this.#tone(o, { f: 330 * p, to: 200, dur: 0.05, gain: k * 0.35 }); }
    else if (name === 'fungus') this.#tone(o, { f: 150 * p, to: 80, dur: 0.16, gain: k * 0.8 });
    else { this.#burst(o, { f: 420 * p, q: 0.7, dur: 0.13, gain: k, to: 160 }); this.#burst(o, { f: 3300, dur: 0.09, gain: k * 0.16 }); }
  }
  grab(pos) { if (this.ctx) this.#burst(this.#at(pos), { f: 1100, to: 500, dur: 0.09, gain: 0.45, q: 0.8 }); }
  rustle(pos, k) { if (this.ctx) this.#burst(this.#at(pos), { f: rnd(3200, 5200), dur: rnd(0.12, 0.3), gain: 0.25 * k, q: 0.6 }); }
  bounce(pos) { if (this.ctx) this.#tone(this.#at(pos), { f: 110, to: 420, dur: 0.32, gain: 0.8, type: 'triangle' }); }
  hover() { if (this.ctx) this.#tone(this.master, { f: 660, dur: 0.05, gain: 0.07, type: 'triangle' }); }
  click() { if (!this.ctx) return; this.#tone(this.master, { f: 260, to: 170, dur: 0.09, gain: 0.45, type: 'triangle' }); this.#burst(this.master, { f: 1900, dur: 0.05, gain: 0.25 }); this.#tone(this.verb, { f: 784, dur: 0.35, gain: 0.12, delay: 0.03 }); }
  chime(n = 0) { if (!this.ctx) return; const s = [523, 587, 659, 784, 880]; for (let i = 0; i < 4; i++) this.#tone(this.verb, { f: s[(n + i * 2) % 5] * (i > 1 ? 2 : 1), dur: 0.9, gain: 0.2, delay: i * 0.08 }); this.#tone(this.master, { f: s[n % 5] * 2, dur: 0.4, gain: 0.12 }); }
  coin() { if (!this.ctx) return; this.#tone(this.master, { f: 988, dur: 0.09, gain: 0.16, type: 'triangle' }); this.#tone(this.master, { f: 1319, dur: 0.28, gain: 0.16, type: 'triangle', delay: 0.07 }); }
  deny() { if (this.ctx) this.#tone(this.master, { f: 190, to: 140, dur: 0.2, gain: 0.3, type: 'triangle' }); }
  fanfare() { for (let i = 0; i < 3; i++) setTimeout(() => this.chime(i * 2), i * 220); }

  // ---- worms and what is inside them ----------------------------------------------
  squelch(pos, k = 1) { if (!this.ctx) return; const o = this.#at(pos), p = rnd(0.8, 1.25); this.#burst(o, { f: 1100 * p, to: 180, q: 3.5, dur: 0.14 + k * 0.06, gain: 0.55 * k }); this.#burst(o, { f: 420 * p, to: 900, q: 5, dur: 0.09, gain: 0.4 * k, delay: 0.05 }); this.#tone(o, { f: 170 * p, to: 60, dur: 0.12, gain: 0.35 * k }); }
  rip(pos, r) { if (!this.ctx) return; const o = this.#at(pos), p = 1.25 - r; this.#burst(o, { f: 3200 * p, to: 500, q: 0.9, dur: 0.34, gain: 1 }); this.#tone(o, { f: 130 * p, to: 42, dur: 0.3, gain: 0.4, type: 'sawtooth' }); for (let i = 0; i < 4; i++) { this.#burst(o, { f: rnd(700, 1500), to: 160, q: 4, dur: 0.16, gain: 0.7, delay: 0.08 + i * rnd(0.07, 0.12) }); } this.#screech(o, r, 0.02, 0.7); }
  strain(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: rnd(1400, 2600), q: 9, dur: 0.07, gain: 0.7 }); this.#tone(o, { f: rnd(90, 140), dur: 0.06, gain: 0.2, type: 'sawtooth' }); }
  pop(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#tone(o, { f: 380, to: 60, dur: 0.1, gain: 0.7 }); this.#burst(o, { f: 4200, to: 1500, dur: 0.5, gain: 0.25 }); }
  #screech(o, r, delay = 0, k = 1) { const f = 1500 / (0.75 + r * 5) * rnd(0.85, 1.2); for (const d of [1, 1.07]) { this.#tone(o, { f: f * d, to: f * 2.1 * d, dur: 0.16, gain: 0.1 * k, type: 'sawtooth', delay }); this.#tone(o, { f: f * 2.1 * d, to: f * 0.6 * d, dur: 0.38, gain: 0.12 * k, type: 'sawtooth', delay: delay + 0.13 }); } this.#burst(o, { f: f * 3, to: f * 1.4, q: 2, dur: 0.45, gain: 0.35 * k, delay }); }
  screech(pos, r) { if (this.ctx) this.#screech(this.#at(pos), r); }
  roar(pos) { if (!this.ctx) return; const o = this.#at(pos), g = this.ctx.createGain(); g.gain.value = 1.6; g.connect(o); g.connect(this.verb); for (const f of [64, 67.5, 96]) this.#tone(g, { f: f * 1.5, to: f * 0.55, dur: 1.8, gain: 0.3, type: 'sawtooth', attack: 0.12 }); this.#burst(g, { f: 900, to: 90, q: 0.7, dur: 1.7, gain: 0.8 }); this.#burst(g, { f: 2600, to: 700, q: 3, dur: 0.9, gain: 0.25, delay: 0.1 }); }
  burrow(pos) { if (this.ctx) this.#burst(this.#at(pos), { f: 500, to: 160, dur: 0.4, gain: 0.7, q: 0.6 }); }
  rumble(pos, size) { if (!this.ctx) return; const o = this.#at(pos), k = Math.min(1.3, 0.3 + size * 0.25); this.#burst(o, { f: 160, to: 45, type: 'lowpass', dur: 0.5 + size * 0.15, gain: k }); this.#tone(o, { f: 52, to: 32, dur: 0.6, gain: k * 0.6 }); }
  spit(pos) { if (this.ctx) this.#burst(this.#at(pos), { f: 500, to: 1900, q: 2, dur: 0.16, gain: 0.8 }); }
  bite(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 2400, to: 300, q: 1.5, dur: 0.12, gain: 0.9 }); this.#tone(this.master, { f: 150, to: 55, dur: 0.18, gain: 0.6, type: 'triangle' }); }
  /** The player's own voice: a proboscis monkey's honk. */
  honk() { if (!this.ctx || this.ctx.currentTime < (this.honkAt || 0)) return; this.honkAt = this.ctx.currentTime + 0.7; const c = this.ctx, f = c.createBiquadFilter(), p = rnd(0.9, 1.1); f.type = 'bandpass'; f.frequency.value = 760; f.Q.value = 2.4; f.connect(this.master); for (const [d, l] of [[0, 0.13], [0.15, 0.26]]) for (const m of [1, 1.01]) this.#tone(f, { f: 235 * p * m, to: 160 * p, dur: l, gain: 0.55, type: 'sawtooth', delay: d, attack: 0.02 }); }
  heart() { if (!this.ctx) return; this.#tone(this.master, { f: 62, to: 40, dur: 0.13, gain: 0.8 }); this.#tone(this.master, { f: 54, to: 36, dur: 0.16, gain: 0.6, delay: 0.19 }); }
  death() { if (!this.ctx) return; this.heat = 0; if (!this.score.death()) for (const f of [110, 116.5, 55]) this.#tone(this.verb, { f, to: f * 0.4, dur: 3, gain: 0.5, type: 'triangle', attack: 0.02 }); this.#burst(this.master, { f: 1500, to: 70, dur: 1.6, gain: 0.7, q: 0.6 }); }
  // ---- weapons ----------------------------------------------------------------------
  draw(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 2600, to: 5200, q: 3, dur: 0.12, gain: 0.35 }); this.#tone(o, { f: 1700, to: 2300, dur: 0.12, gain: 0.05, type: 'triangle', delay: 0.04 }); }
  /** Every gun has a crack (how bright, how long, how loud), a thump underneath (how low) and an echo off the trees. */
  shot(id, pos) {
    if (!this.ctx) return; const o = this.#at(pos), [bright, len, loud, low, echo] = VOICES[id] || VOICES.pistol, p = rnd(0.94, 1.06); this.#burst(o, { f: bright * p, to: 260, type: 'lowpass', dur: len, gain: loud }); this.#tone(o, { f: low * p, to: 42, dur: len * 0.88, gain: 0.85 * loud });
    this.#burst(o, { f: 2800 * p, q: 5, dur: 0.018, gain: 0.35, delay: 0.02 + len * 0.2 }); if (echo) this.#burst(this.verb, { f: 1500 * echo, to: 200, dur: len * 1.4, gain: 0.55 * loud * echo });
  }
  /** A rocket leaving: a thump, then a roar that goes away from you. */
  launch(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#tone(o, { f: 160, to: 38, dur: 0.3, gain: 1.4 }); this.#burst(o, { f: 6500, to: 700, type: 'lowpass', dur: 0.28, gain: 1.5 }); this.#burst(o, { f: 1500, to: 380, q: 0.6, dur: 1.1, gain: 0.8, delay: 0.05 }); this.#burst(this.verb, { f: 900, to: 160, dur: 0.6, gain: 0.8 }); }
  /** An empty case hitting the ground. */
  tink(pos, big) { if (!this.ctx) return; const o = this.#at(pos), p = rnd(0.9, 1.15) * (big ? 0.42 : 1); this.#tone(o, { f: 4300 * p, dur: 0.07, gain: 0.06 }); this.#tone(o, { f: 6900 * p, dur: 0.05, gain: 0.035 }); }
  pump(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 1500, to: 900, q: 2.5, dur: 0.07, gain: 0.8, delay: 0.12 }); this.#burst(o, { f: 2100, to: 1300, q: 3, dur: 0.06, gain: 0.8, delay: 0.27 }); }
  /** Something hard meets something soft. heavy: 0 to 1 */
  smash(pos, heavy = 0.4) { if (!this.ctx) return; const o = this.#at(pos), p = 1.2 - heavy * 0.5; this.#tone(o, { f: 190 * p, to: 44, dur: 0.16 + heavy * 0.14, gain: 1 + heavy * 0.5 }); this.#burst(o, { f: 1900 * p, to: 240, q: 1.2, dur: 0.1, gain: 0.8 }); this.squelch(pos, 0.7 + heavy * 0.6); }
  ring(pos) { if (!this.ctx) return; const o = this.#at(pos), p = rnd(0.95, 1.06); for (const [f, g] of [[620, 0.16], [1710, 0.12], [3120, 0.07]]) this.#tone(o, { f: f * p, to: f * p * 0.995, dur: 0.5, gain: g }); }
  quake(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#tone(o, { f: 82, to: 24, dur: 0.7, gain: 1.7 }); this.#burst(o, { f: 900, to: 60, type: 'lowpass', dur: 0.6, gain: 1.6 }); this.ring(pos); }
  freeze(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 2500, to: 9000, q: 0.8, dur: 0.5, gain: 0.8 }); for (let i = 0; i < 12; i++) this.#tone(o, { f: rnd(2400, 6800), dur: rnd(0.05, 0.16), gain: 0.07, delay: 0.05 + i * rnd(0.03, 0.06), type: 'triangle' }); }
  shatter(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 6400, to: 2600, q: 0.8, dur: 0.16, gain: 1 }); for (let i = 0; i < 9; i++) this.#tone(o, { f: rnd(1900, 5600), dur: rnd(0.06, 0.2), gain: 0.09, delay: i * rnd(0.01, 0.04), type: 'triangle' }); }
  chip(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 5200, q: 2, dur: 0.05, gain: 0.5 }); this.#tone(o, { f: rnd(2600, 4200), dur: 0.09, gain: 0.08, type: 'triangle' }); }
  zap(pos) { if (!this.ctx) return; const o = this.#at(pos); for (let i = 0; i < 3; i++) this.#burst(o, { f: rnd(3000, 7500), q: 1.2, dur: 0.035, gain: 0.9, delay: i * rnd(0.02, 0.05) }); this.#tone(o, { f: 118, to: 96, dur: 0.22, gain: 0.3, type: 'sawtooth' }); }
  /** The hook flies out, bites, and the rope is let go. */
  hook(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 900, to: 3600, q: 1.4, dur: 0.2, gain: 0.7 }); this.#tone(o, { f: 240, to: 70, dur: 0.12, gain: 0.8 }); }
  clank(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 2600, q: 3, dur: 0.05, gain: 0.9 }); this.#tone(o, { f: 940, dur: 0.18, gain: 0.14, type: 'triangle' }); this.#tone(o, { f: 170, to: 90, dur: 0.1, gain: 0.7 }); }
  tick(pos) { if (this.ctx) this.#burst(this.#at(pos), { f: 3100, q: 7, dur: 0.02, gain: 0.3 }); }
  munch(pos) { if (this.ctx) for (let i = 0; i < 4; i++) { const o = i ? this.master : this.#at(pos); this.#burst(o, { f: rnd(700, 1300), to: 300, q: 1.4, dur: 0.11, gain: 1.5, delay: i * 0.17 }); } }
  beep(pos, n = 1) { if (!this.ctx) return; const o = this.#at(pos); for (let i = 0; i < n; i++) this.#tone(o, { f: 1900 + i * 420, dur: 0.07, gain: 0.16, type: 'square', delay: i * 0.1 }); }
  dome(pos, up) { if (!this.ctx) return; const o = this.#at(pos); for (const m of [1, 1.5, 2.01]) this.#tone(o, { f: (up ? 90 : 330) * m, to: (up ? 330 : 60) * m, dur: 0.7, gain: 0.22, type: 'triangle', attack: 0.05 }); this.#burst(o, { f: up ? 600 : 3000, to: up ? 3000 : 300, q: 1.2, dur: 0.6, gain: 0.3 }); }
  press(pos) { if (this.ctx) this.#tone(this.#at(pos), { f: rnd(250, 380), to: 170, dur: 0.16, gain: 0.12, type: 'triangle' }); }
  dry(pos) { if (this.ctx) this.#burst(this.#at(pos), { f: 3400, q: 5, dur: 0.03, gain: 0.6 }); }
  reload(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 2200, q: 4, dur: 0.05, gain: 0.7 }); this.#burst(o, { f: 1500, q: 4, dur: 0.06, gain: 0.7, delay: 0.55 }); }
  cock(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 2900, q: 5, dur: 0.04, gain: 0.8 }); this.#burst(o, { f: 1900, q: 5, dur: 0.05, gain: 0.8, delay: 0.09 }); }
  /** Wings: k is how loud (0 to 1), rush how hard they beat. The sound is only there while wings are. */
  buzz(k, rush = 0) {
    const c = this.ctx; if (!c) return; const t = c.currentTime; if (this.mode !== 'fight' || !(k >= 0.004)) { if (this.wings) { this.wings.g.gain.setTargetAtTime(0, t, 0.04); for (const [o] of this.wings.hum) o.stop(t + 0.4); this.wings = null; } return; }
    if (!this.wings) { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; f.connect(g).connect(this.master); this.wings = { g, hum: [92, 97.5, 187].map((hz) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz; o.connect(f); o.start(); return [o, hz]; }) }; }
    this.wings.g.gain.setTargetAtTime(k * 0.16, t, 0.05); for (const [o, hz] of this.wings.hum) o.frequency.setTargetAtTime(hz * (1 + rush * 0.45 + 0.03 * Math.sin(t * 9 + hz)), t, 0.06);
  }
  flame(on) { on &&= this.mode === 'fight'; if (this.ctx && on !== !!this.burning) { this.burning = on; this.fire.g.gain.setTargetAtTime(on ? 0.75 : 0, this.ctx.currentTime, on ? 0.04 : 0.09); } }
  whoosh(pos) { if (this.ctx) this.#burst(this.#at(pos), { f: 600, to: 1700, q: 1.6, dur: 0.17, gain: 0.45 }); }
  slash(pos) { if (!this.ctx) return; this.#burst(this.#at(pos), { f: 5600, to: 1500, q: 1.4, dur: 0.09, gain: 0.7 }); this.squelch(pos, 0.9); }
  thud(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#tone(o, { f: 130, to: 48, dur: 0.15, gain: 0.9 }); this.#burst(o, { f: 500, to: 140, dur: 0.1, gain: 0.6 }); }
  fuse(pos) { if (this.ctx) this.#burst(this.#at(pos), { f: 6000, q: 1.5, dur: 0.7, gain: 0.35 }); }
  explode(pos) { if (!this.ctx) return; const o = this.#at(pos); this.#burst(o, { f: 4000, to: 50, type: 'lowpass', dur: 1.3, gain: 2.2 }); this.#tone(o, { f: 95, to: 24, dur: 0.9, gain: 1.6 }); this.#burst(this.verb, { f: 700, to: 90, dur: 0.6, gain: 1 }); }
  // ---- the night ----------------------------------------------------------------------
  /** A phase begins, a boss comes up. Without the recordings, something plain has to do. */
  horn() { if (this.ctx && !this.score.horn()) for (const [f, d] of [[65.4, 0], [98, 0.02], [69.3, 0.9], [103.8, 0.92]]) this.#tone(this.verb, { f, to: f * 0.985, dur: 2.1, gain: 0.5, type: 'triangle', attack: 0.25, delay: d }); }
  sting() { if (!this.ctx) return; if (!this.score.sting()) for (const [i, f] of [110, 116.5, 164.8, 174.6, 233].entries()) this.#tone(this.verb, { f, to: f * 1.06, dur: 3, gain: 0.3, type: 'triangle', attack: 0.03 + i * 0.05 }); this.#tone(this.master, { f: 48, to: 30, dur: 2, gain: 0.9 }); }
  #cry(eye) {
    const a = rnd(0, 6.28), r = rnd(14, 34), out = this.#at({ x: eye.x + Math.cos(a) * r, y: eye.y + rnd(1, 9), z: eye.z + Math.sin(a) * r }), g = this.ctx.createGain(), kind = Math.floor(rnd(0, this.mode === 'fight' ? 4 : 3)); g.gain.value = 2.2; g.connect(out); g.connect(this.verb);
    if (kind === 0) for (let i = 0; i < 3; i++) this.#tone(g, { f: 410 - (i === 1 ? 40 : 0), to: 380, dur: i === 1 ? 0.2 : 0.42, gain: 0.12, delay: i * 0.45, attack: 0.06 });                       // owl
    else if (kind === 1) { this.#tone(g, { f: 210, to: 520, dur: 1.1, gain: 0.08, attack: 0.4 }); this.#tone(g, { f: 520, to: 240, dur: 1.9, gain: 0.09, delay: 0.95, attack: 0.1 }); }                 // howl
    else if (kind === 2) for (let i = 0; i < 2; i++) this.#burst(g, { f: rnd(1500, 3000), q: 3, dur: 0.05, gain: 0.35, delay: i * rnd(0.1, 0.3) });                                                       // twig snapping
    else for (let i = 0; i < 9; i++) this.#burst(g, { f: rnd(500, 1200), to: 250, q: 5, dur: 0.1, gain: 0.16, delay: i * 0.09 });                                                                       // something slithering, only while you play
  }
  update(eye, forward, up, speed, t) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const now = c.currentTime, l = c.listener;
    if (l.positionX) { l.positionX.value = eye.x; l.positionY.value = eye.y; l.positionZ.value = eye.z; l.forwardX.value = forward.x; l.forwardY.value = forward.y; l.forwardZ.value = forward.z; l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z; }
    else { l.setPosition(eye.x, eye.y, eye.z); l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z); }
    const gust = 0.5 + 0.5 * Math.sin(t * 0.21) * Math.sin(t * 0.13 + 1), high = Math.min(1, Math.max(0, eye.y / 18));
    this.wind.g.gain.setTargetAtTime(0.05 + 0.1 * gust + high * 0.12, now, 0.4); this.wind.f.frequency.setTargetAtTime(220 + 260 * gust, now, 0.5); this.leaves.g.gain.setTargetAtTime(0.006 + 0.028 * gust * gust, now, 0.5);
    this.rush.g.gain.setTargetAtTime(Math.min(0.28, Math.max(0, speed - 2.5) * 0.045), now, 0.08); this.rush.f.frequency.setTargetAtTime(450 + speed * 90, now, 0.1);
    if (t > this.nextCry) { this.#cry(eye); this.nextCry = t + rnd(4, 13); }
    if (this.levels.music > 0) this.score.tick(this.mode === 'menu' ? 'menu' : this.mode === 'pause' ? 'rest' : this.heat > 0 ? 'fight' : 'calm', this);
  }
}
