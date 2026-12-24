// Makes the app's signing key: the proof that an app file really comes from the maker of Sworm. ONCE, EVER. Meta takes a new app file only if it has the same signature as the first one.
//
//   node tools/quest/key.mjs <key file>
//
// The key file is plain text, holds the password too, and belongs to the creator alone: never in this repository, never online.
// Next to it comes assetlinks.json, which is public: it belongs at https://<website>/.well-known/assetlinks.json and lets the app open the website in VR.
import fs from 'node:fs'; import path from 'node:path'; import { randomBytes } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), file = path.resolve(process.argv[2] || '.'), app = JSON.parse(fs.readFileSync(path.join(here, 'twa-manifest.json'), 'utf8')).packageId;
if (!process.argv[2] || file.startsWith(path.resolve(here, '../..') + path.sep)) { console.error('usage: node tools/quest/key.mjs <key file, outside the repository>'); process.exit(1); }
if (fs.existsSync(file)) { console.error(`${file} exists already. There must only ever be one key.`); process.exit(1); }
const PW = randomBytes(24).toString('base64url'), store = `${file}.tmp`, keytool = (...a) => execFileSync('keytool', [...a, '-keystore', store, '-alias', 'android', '-storepass:env', 'PW'], { env: { ...process.env, PW }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
try {
  keytool('-genkeypair', '-storetype', 'PKCS12', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '18250', '-dname', 'CN=Sworm, O=lhpork'); const mark = /SHA256: ([0-9A-F:]{95})/.exec(keytool('-list', '-v'))[1];
  fs.writeFileSync(file, `THE KEY TO THE SWORM APP

This file proves that an app file for the Meta Horizon Store really comes from you.

- Keep it for as long as Sworm is in the store. A copy in a second place is a good idea.
- Do not post it, do not put it on GitHub, and give it to nobody you do not trust.
- If it is lost, the store app can never get a new app file again. The game inside goes on
  getting its updates, because those come from the website.

App          ${app}
Fingerprint  ${mark}
Password     ${PW}

-----BEGIN KEY-----
${fs.readFileSync(store).toString('base64').match(/.{1,76}/g).join('\n')}
-----END KEY-----
`, { mode: 0o600 });
  fs.writeFileSync(path.join(path.dirname(file), 'assetlinks.json'), JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: app, sha256_cert_fingerprints: [mark] } }], null, 2) + '\n'); console.log(`${file}\nfingerprint ${mark}`);
} finally { fs.rmSync(store, { force: true }); }
