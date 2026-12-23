// The forest's textures are painted at start-up. The blood, flesh, worm skin and fire come from
// pictures in assets/, made by the scripts in tools/vfx.
import { CanvasTexture, DataTexture, TextureLoader, RepeatWrapping, SRGBColorSpace } from 'three';
import { mulberry } from './rng.js';

function canvas(w, h, draw, { repeat = false, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); if (srgb) t.colorSpace = SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return t;
}
// Draws at every wrapped position so repeats have no seam.
const wrap = (w, h, x, y, f) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) f(x + dx, y + dy); };

/** Slopes and shades, not colours: the shaders do the colouring. A picture that will not load is replaced by a plain one. */
export async function loadPictures(T) {
  await Promise.all(Object.entries({ skin: 8, flesh: 4, stains: 4, blood: 1, fireball: 1 }).map(async ([k, sharp]) => {
    try { T[k] = await new TextureLoader().loadAsync(`assets/${k}.webp`); T[k].anisotropy = sharp; } catch { T[k] = new DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); }
    if (k === 'skin' || k === 'flesh') T[k].wrapS = T[k].wrapT = RepeatWrapping; T[k].needsUpdate = true;
  })); return T;
}
export function makeTextures() {
  const r = mulberry(11), T = {};
  T.bark = canvas(256, 512, (g, w, h) => {
    g.fillStyle = '#b9aea2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      const x = r() * w, y = r() * h, l = 60 + r() * 200, d = r() < 0.55;
      g.strokeStyle = d ? `rgba(52,38,30,${0.25 + r() * 0.4})` : `rgba(255,246,226,${0.15 + r() * 0.3})`; g.lineWidth = 2 + r() * 7; g.lineCap = 'round';
      const a = r() * 16 - 8, b = r() * 16 - 8;
      wrap(w, h, x, y, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.bezierCurveTo(X + a, Y + l * 0.3, X + b, Y + l * 0.7, X, Y + l); g.stroke(); });
    }
  }, { repeat: true });
  T.birch = canvas(256, 512, (g, w, h) => {
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, l = 10 + r() * 70, t = 1 + r() * 5; g.fillStyle = `rgba(48,42,40,${0.2 + r() * 0.65})`; wrap(w, h, x, y, (X, Y) => { g.beginPath(); g.ellipse(X, Y, l / 2, t, 0, 0, 7); g.fill(); }); }
  }, { repeat: true });
  T.stone = canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#c4c2bc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) { const x = r() * w, y = r() * h, s = 3 + r() * 26; g.fillStyle = r() < 0.5 ? `rgba(70,72,78,${r() * 0.13})` : `rgba(255,252,240,${r() * 0.16})`; wrap(w, h, x, y, (X, Y) => { g.beginPath(); g.ellipse(X, Y, s, s * 0.6, x, 0, 7); g.fill(); }); }
    g.strokeStyle = 'rgba(50,48,52,.35)'; g.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += r() * 40 - 20, y += r() * 34 - 8); g.stroke(); }
  }, { repeat: true });
  T.ground = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#c9c9c0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, s = 2 + r() * 9, a = r() * 6.3; g.fillStyle = r() < 0.5 ? `rgba(40,48,30,${r() * 0.2})` : `rgba(255,255,235,${r() * 0.25})`; wrap(w, h, x, y, (X, Y) => { g.beginPath(); g.ellipse(X, Y, s, s * 0.35, a, 0, 7); g.fill(); }); }
  }, { repeat: true });
  const leaf = (g, x, y, a, l, w, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -w, l, 0); g.quadraticCurveTo(l * 0.45, w, 0, 0); g.fill(); g.strokeStyle = 'rgba(40,60,20,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore(); };
  T.leaves = canvas(256, 256, (g, w) => {
    for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 78, v = 165 + r() * 90; leaf(g, w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, a + r() - 0.5, 34 + r() * 16, 10 + r() * 6, `rgb(${v},${v},${v * 0.92})`); }
  });
  T.needles = canvas(256, 256, (g, w, h) => {
    g.lineCap = 'round';
    for (let s = -3; s <= 3; s++) { const bx = w / 2, tx = w / 2 + s * 36, ty = h - 14 - Math.abs(s) * 12; for (let k = 0; k < 24; k++) { const t = k / 23, x = bx + (tx - bx) * t, y = 8 + (ty - 8) * t, v = 135 + r() * 110, l = 26 * (1 - t * 0.45); g.strokeStyle = `rgb(${v},${v},${v * 0.95})`; g.lineWidth = 5; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + q * l * 0.8, y + l * 0.75); g.stroke(); } } }
  });
  T.fern = canvas(128, 256, (g, w, h) => {
    for (let i = 0; i < 17; i++) { const t = i / 16, y = h - 10 - t * (h - 22), l = 58 * Math.sin(Math.PI * (0.14 + 0.84 * (1 - t))), v = 170 + r() * 70; for (const s of [0, 1]) leaf(g, w / 2, y, s ? -0.45 : Math.PI + 0.45, l, 7, `rgb(${v},${v},${v * 0.9})`); }
    g.strokeStyle = '#99a07a'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 10); g.stroke();
  });
  T.flower = canvas(128, 128, (g, w) => { for (let i = 0; i < 6; i++) leaf(g, w / 2, w / 2, i * 1.047, 58, 24, i % 2 ? '#fff' : '#ececec'); g.fillStyle = '#ffd257'; g.beginPath(); g.arc(w / 2, w / 2, 14, 0, 7); g.fill(); });
  // An insect's wing: thin skin between dark veins, clear enough to see the night through.
  T.wing = canvas(512, 256, (g, w, h) => {
    const top = (x) => h * (0.47 - 0.4 * Math.sin(Math.PI * Math.min(1, x * 0.92 + 0.06)) ** 0.6), low = (x) => h * (0.53 + 0.42 * Math.sin(Math.PI * Math.min(1, x ** 0.8 * 0.95 + 0.04)) ** 0.8), at = (x, k) => [x * w * 0.98 + 4, top(x) + (low(x) - top(x)) * k];
    g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(...at(i / 40, 0)); for (let i = 40; i >= 0; i--) g.lineTo(...at(i / 40, 1)); g.closePath(); const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, 'rgba(232,196,164,.6)'); q.addColorStop(0.5, 'rgba(214,210,204,.34)'); q.addColorStop(1, 'rgba(206,176,160,.5)'); g.fillStyle = q; g.fill(); g.save(); g.clip();
    g.strokeStyle = 'rgba(52,26,20,.92)'; g.lineCap = 'round'; for (const [k, l] of [[0.02, 9], [0.14, 5], [0.3, 4], [0.48, 4], [0.66, 3], [0.84, 3], [0.98, 5]]) { g.lineWidth = l; g.beginPath(); for (let i = 0; i <= 40; i++) { const x = i / 40; g.lineTo(...at(x, k + (0.5 - k) * Math.max(0, 1 - x * 5) + 0.02 * Math.sin(x * 9 + k * 20))); } g.stroke(); }
    g.lineWidth = 1.6; for (let i = 3; i < 46; i++) for (let k = 0; k < 6; k++) { const x = i / 46 + r() * 0.012, a = [0.02, 0.14, 0.3, 0.48, 0.66, 0.84, 0.98]; if (r() < 0.2) continue; g.beginPath(); g.moveTo(...at(x, a[k])); g.lineTo(...at(x + 0.012 * (r() - 0.3), a[k + 1])); g.stroke(); }
    g.fillStyle = 'rgba(46,20,16,.85)'; g.beginPath(); g.ellipse(w * 0.8, top(0.8) + 9, 24, 8, 0.1, 0, 7); g.fill(); g.restore();
  });
  T.glow = canvas(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
  T.shaft = canvas(128, 256, (g, w, h) => { const img = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.sin(x / (w - 1) * Math.PI), s = 0.65 + 0.35 * Math.sin(x * 0.31) * Math.sin(x * 0.13 + 2), v = Math.min(1, y / h * 5) * Math.min(1, (1 - y / h) * 1.6), i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = 255 * u * u * s * v; } g.putImageData(img, 0, 0); });
  T.wood = canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#c9a77c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const y = r() * h, a = r() * 5; g.strokeStyle = r() < 0.6 ? `rgba(92,54,26,${0.1 + r() * 0.25})` : `rgba(255,232,190,${r() * 0.3})`; g.lineWidth = 1 + r() * 3.5; g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / w * 6.283 + a) * 5); g.stroke(); }
    for (let i = 0; i < 3; i++) { const x = r() * w, y = r() * h; for (let k = 4; k > 0; k--) { g.strokeStyle = 'rgba(84,48,24,.45)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, k * 7, k * 4, 0, 0, 7); g.stroke(); } }
  }, { repeat: true });
  return T;
}

/** A canvas label that can be redrawn; used for buttons, signs, wrist and name tags. */
export function label(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  t.redraw = (...a) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, w, h, ...a); t.needsUpdate = true; };
  return t;
}
export const FONT = (px) => `${px}px "Lilita One", "Arial Rounded MT Bold", sans-serif`;
/** The worm money coin. */
export function drawCoin(g, x, y, r) { g.save(); g.translate(x, y); g.fillStyle = '#8a5a12'; g.beginPath(); g.arc(0, r * 0.08, r, 0, 7); g.fill(); g.fillStyle = '#ffc23a'; g.beginPath(); g.arc(0, 0, r * 0.92, 0, 7); g.fill(); g.strokeStyle = '#a3322a'; g.lineCap = 'round'; g.lineWidth = r * 0.34; g.beginPath(); g.moveTo(-r * 0.42, r * 0.34); g.bezierCurveTo(-r * 0.5, -r * 0.5, 0, -r * 0.4, 0, 0); g.bezierCurveTo(0, r * 0.4, r * 0.5, r * 0.4, r * 0.4, -r * 0.36); g.stroke(); g.restore(); }
