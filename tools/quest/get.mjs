// Fetches what build.mjs needs into one folder, once per computer: Google's Android tools and Meta's packing tool (about 700 MB, and the first build adds 350).
// Every Android download is compared with the checksum in Google's own list.
//
//   node tools/quest/get.mjs <tools folder>
//
// The computer itself needs Java 17 or newer, Gradle 8, npm, curl and unzip.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.resolve(process.argv[2] || '.'), repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
if (!process.argv[2] || (root + path.sep).startsWith(repo + path.sep)) { console.error('usage: node tools/quest/get.mjs <tools folder, outside the repository>'); process.exit(1); }
const GOOGLE = 'https://dl.google.com/android/repository/', PARTS = { 'platforms/android-34': 'platform-34-ext7_r03.zip', 'build-tools/35.0.0': 'build-tools_r35_linux.zip' }, PACKER = '@meta-quest/bubblewrap-core@1.24.1';
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] }), folder = (...p) => { const at = path.join(root, ...p); fs.mkdirSync(at, { recursive: true }); return at; };

const list = run('curl', ['-fsSL', '--retry', '4', GOOGLE + 'repository2-3.xml'], folder());
for (const [place, zip] of Object.entries(PARTS)) {
  const to = path.join(root, 'sdk', place), file = path.join(root, zip); if (fs.existsSync(path.join(to, 'source.properties'))) { console.log('already there', place); continue; }
  const at = list.indexOf(`<url>${zip}</url>`), sum = at < 0 ? null : /<checksum[^>]*>([0-9a-f]+)</.exec(list.slice(list.lastIndexOf('<complete>', at), list.indexOf('</complete>', at)))?.[1]; if (!sum) throw new Error(`${zip} is not in Google's list any more`);
  run('curl', ['-fsSL', '--retry', '4', '-o', file, GOOGLE + zip]); if (createHash(sum.length === 40 ? 'sha1' : 'sha256').update(fs.readFileSync(file)).digest('hex') !== sum) { fs.rmSync(file); throw new Error(`${zip} arrived damaged`); }
  const box = folder('unzip'); run('unzip', ['-q', file, '-d', box]); folder('sdk', path.dirname(place)); fs.rmSync(to, { recursive: true, force: true }); fs.renameSync(path.join(box, fs.readdirSync(box)[0]), to); fs.rmSync(box, { recursive: true }); fs.rmSync(file); console.log('fetched', place);      // the archives hold one folder with a name of their own
}
if (!fs.existsSync(path.join(root, 'bubblewrap/node_modules/@meta-quest/bubblewrap-core'))) { fs.writeFileSync(path.join(folder('bubblewrap'), 'package.json'), '{ "name": "bubblewrap", "private": true }\n'); run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', PACKER], folder('bubblewrap')); } console.log('fetched', PACKER);
// Maven Central, where Gradle gets its parts, sometimes answers "not found" to data centres. Google's official copy of it does not, so that is asked first.
fs.writeFileSync(path.join(folder('gradle', 'init.d'), 'mirror.gradle'), `def copy = { it.maven { url 'https://maven-central.storage-download.googleapis.com/maven2/' } }\nallprojects { buildscript { copy(repositories) }; copy(repositories) }\n`); console.log('ready:', root);
