// Turns the table of packs in texts.md into the list that Meta's dashboard takes in one go (Monetization, Add-ons, the arrow beside Create Add-on, Upload TSV).
// node tools/store/packs.mjs <file.tsv>
import fs from 'node:fs'; import { PACKS } from '../../src/packs.js';
const text = fs.readFileSync(new URL('texts.md', import.meta.url), 'utf8');
/** Every pack as the dashboard wants it. Complains if texts.md and the game do not say the same. */
export const list = text.split('## Things to sell')[1].split('\n## ')[0].split('\n').filter((l) => /^\| [a-z]+_/.test(l)).map((l) => { const [sku, name, kind, price, about] = l.split('|').slice(1, 6).map((c) => c.trim()); return { sku, name, kind: kind === 'Stays' ? 'durable' : 'consumable', price: price.replace('$', ''), about }; });
for (const [sku, p] of Object.entries(PACKS)) { const t = list.find((i) => i.sku === sku), amount = p.money || p.hearts; if (!t || t.name !== p.name || +t.price !== p.price || (t.kind === 'durable') !== !!p.wear || amount && !t.about.startsWith(amount.toLocaleString('en-US') + ' ')) throw new Error(`texts.md and src/packs.js do not agree about ${sku}`); }
if (list.length !== Object.keys(PACKS).length) throw new Error('texts.md lists a pack the game does not have');
export const tsv = ['SKU\tNAME\tDescription\tCurrency\tAmount\tItem Type', ...list.map((i) => [i.sku, i.name, i.about, 'USD', i.price, i.kind].join('\t'))].join('\n') + '\n';
if (process.argv[1]?.endsWith('packs.mjs') && process.argv[2]) { fs.writeFileSync(process.argv[2], tsv); console.log(tsv); }
