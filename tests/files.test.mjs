// The start page and the offline copy both need a list of the code files. Forgetting a new file in one of them is easy, and hard to notice.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname, page = fs.readFileSync(ROOT + 'index.html', 'utf8'), names = JSON.parse(page.match(/<script type="importmap">(.*?)<\/script>/)[1]).imports;
const find = (name, from) => { const k = Object.keys(names).filter((k) => k === name || k.endsWith('/') && name.startsWith(k)).sort((a, b) => b.length - a.length)[0]; return path.posix.normalize(k ? names[k] + name.slice(k.length) : path.posix.join(path.posix.dirname(from), name)); };
/** Every file the game loads at the start, by following its imports. */
const needed = () => { const all = new Set(['src/main.js']); for (const f of all) for (const m of fs.readFileSync(ROOT + f, 'utf8').matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?from\s*)?['"]([^'"\n]+)['"]/g)) { const g = find(m[1], f); assert.ok(fs.existsSync(ROOT + g), `${f} imports ${m[1]}, which is not there`); all.add(g); } return [...all].sort(); };
test('the start page asks for exactly the code files the game needs', () => {
  const script = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('modulepreload')), asked = []; new Function('document', script)({ createElement: () => ({}), head: { append: (l) => { assert.equal(l.rel, 'modulepreload'); asked.push(l.href); } } });
  assert.ok(needed().length > 40); assert.deepEqual([...asked].sort(), needed()); assert.equal(new Set(asked).size, asked.length, 'none twice'); assert.ok(page.indexOf('modulepreload') > page.indexOf('importmap'), 'after the import map, or some browsers ignore that map');
});
test('the offline copy holds every code file and every picture and sound', () => {
  let kept; new Function('self', 'caches', fs.readFileSync(ROOT + 'sw.js', 'utf8') + ';self.keep(FILES)')({ addEventListener() {}, keep: (f) => { kept = f; } }, {}); for (const f of needed()) assert.ok(kept.includes(f), `${f} is missing in sw.js`); for (const f of kept) assert.ok(f === './' || fs.existsSync(ROOT + f), `sw.js names ${f}, which is not there`);
});
