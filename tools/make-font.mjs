// Turns the Lilita One web font (SIL OFL) into the outline JSON the 3D title uses.
import fs from 'node:fs'; import opentype from 'opentype.js';
const dir = 'node_modules/@fontsource/lilita-one/', f = opentype.parse(new Uint8Array(fs.readFileSync(dir + 'files/lilita-one-latin-400-normal.woff')).buffer);
const glyphs = {};
for (const c of 'SWORM') { const g = f.charToGlyph(c); let o = '';
  for (const k of g.path.commands) o += k.type === 'M' ? `m ${k.x} ${k.y} ` : k.type === 'L' ? `l ${k.x} ${k.y} ` : k.type === 'Q' ? `q ${k.x} ${k.y} ${k.x1} ${k.y1} ` : k.type === 'C' ? `b ${k.x} ${k.y} ${k.x1} ${k.y1} ${k.x2} ${k.y2} ` : '';
  glyphs[c] = { ha: g.advanceWidth, x_min: 0, x_max: g.advanceWidth, o: o.trim() }; }
fs.writeFileSync('assets/title-font.json', JSON.stringify({ glyphs, familyName: 'Lilita One', ascender: f.ascender, descender: f.descender, underlinePosition: 0, underlineThickness: 0, boundingBox: { yMin: f.descender, yMax: f.ascender, xMin: 0, xMax: 1000 }, resolution: f.unitsPerEm }));
fs.copyFileSync(dir + 'files/lilita-one-latin-400-normal.woff2', 'assets/lilita-one.woff2'); fs.copyFileSync(dir + 'LICENSE', 'assets/lilita-one-LICENSE.txt');
