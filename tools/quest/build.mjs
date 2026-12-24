// Packs Sworm into the app file (APK) that the Meta Horizon Store wants. The app opens the live website straight in VR,
// so changes to the game reach the store app by themselves: only build again when something in twa-manifest.json changes.
//
//   node tools/quest/get.mjs <tools folder>       once per computer
//   node tools/quest/key.mjs <key file>           once, ever: the creator has it
//   node tools/quest/build.mjs <work folder> <tools folder> <key file> [--app <number of the app in Meta's dashboard>] [--code <version number>] [--name <version name>]
//
// Every upload needs a higher version number and the same key, or Meta refuses it. All three places are outside this repository.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), given = k => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1]; };
const places = args.slice(0, 3).filter(a => !a.startsWith('--')).map(a => path.resolve(a)), [work, tools, keyFile] = places, repo = path.resolve(here, '../..') + path.sep;
if (places.length < 3 || places.some(p => (p + path.sep).startsWith(repo))) { console.error('usage: node tools/quest/build.mjs <work folder> <tools folder> <key file> [--app <App ID>] [--code 2] [--name 1.0.1]   (all three outside the repository)'); process.exit(1); }
const ANDROID_HOME = path.join(tools, 'sdk'), BUBBLEWRAP = path.join(tools, 'bubblewrap'), words = fs.readFileSync(keyFile, 'utf8'), SWORM_KEY_PASSWORD = /^Password\s+(\S+)$/m.exec(words)?.[1], sealed = /-----BEGIN KEY-----([^-]+)-----END KEY-----/.exec(words)?.[1]; if (!SWORM_KEY_PASSWORD || !sealed) { console.error('This is not a key file from key.mjs.'); process.exit(1); }
const { TwaGenerator, TwaManifest, ConsoleLog } = createRequire(path.join(path.resolve(BUBBLEWRAP), 'package.json'))('@meta-quest/bubblewrap-core');
const wanted = JSON.parse(fs.readFileSync(path.join(here, 'twa-manifest.json'), 'utf8')), project = path.join(work, 'project');
if (given('--app')) wanted.applicationId = given('--app'); if (given('--code')) wanted.appVersionCode = +given('--code'); if (given('--name')) wanted.appVersion = given('--name');
if (!/^\d+$/.test(wanted.applicationId) || !Number.isInteger(wanted.appVersionCode)) { console.error('The App ID and the version number are plain numbers.'); process.exit(1); }

// 1. Meta's own tool writes the Android project.
fs.rmSync(project, { recursive: true, force: true }); fs.mkdirSync(project, { recursive: true });
const twa = new TwaManifest(wanted); await new TwaGenerator().createTwaProject(project, twa, new ConsoleLog('sworm'));
await new Promise(done => setTimeout(done, 500));   // it does not wait for its last few files

// 2. What the store asks for (developers.meta.com/vr/resources/publish-mobile-manifest) and the tool does not write yet.
const change = (file, ...pairs) => { const at = path.join(project, file); let text = fs.readFileSync(at, 'utf8'); for (const [from, to] of pairs) { if (text.split(from).length !== 2) throw new Error(`${file}: expected exactly one "${from}"`); text = text.replace(from, () => to); } fs.writeFileSync(at, text); };
const cut = what => { const at = path.join(project, 'app/src/main/AndroidManifest.xml'), text = fs.readFileSync(at, 'utf8'); if (!what.test(text)) throw new Error(`AndroidManifest.xml: nothing like ${what}`); fs.writeFileSync(at, text.replace(what, '')); };
change('app/build.gradle', ['compileSdkVersion 32', 'compileSdkVersion 34'], ['targetSdkVersion 32', '//noinspection ExpiredTargetSdkVersion\n            targetSdkVersion 34\n            ndk { abiFilters "arm64-v8a" }']);      // the store takes 64-bit only
fs.writeFileSync(path.join(project, 'build.gradle'), fs.readFileSync(path.join(project, 'build.gradle'), 'utf8').replaceAll('jcenter()', 'mavenCentral()'));   // jcenter was switched off for good
// Hands without controllers do not work in Sworm, and it never sends notifications (the service for them has to be on, because buying goes through it). What an app does not use it may not ask for.
for (const p of ['com.oculus.permission.HAND_TRACKING', 'android.permission.POST_NOTIFICATIONS']) cut(new RegExp(`\\s*<uses-permission android:name="${p.replaceAll('.', '\\.')}"\\s*/>`)); cut(/\s*<uses-feature\s+android:name="oculus\.software\.handtracking"\s+android:required="false"\s*\/>/);
change('app/src/main/AndroidManifest.xml', [`package="${wanted.packageId}">`, `package="${wanted.packageId}"\n    android:installLocation="auto">`],
  ['android:name="android.hardware.vr.headtracking"\n        android:required="false"', 'android:name="android.hardware.vr.headtracking"\n        android:required="true"'],
  ['<activity android:name="LauncherActivity"', '<activity android:name="LauncherActivity"\n            android:excludeFromRecents="true"'],
  ['android:theme="@android:style/Theme.Translucent.NoTitleBar">\n\n        <meta-data\n            android:name="asset_statements"', `android:theme="@android:style/Theme.Translucent.NoTitleBar">\n\n        <meta-data android:name="com.oculus.supportedDevices" android:value="${wanted.devices.join('|')}" />\n\n        <meta-data\n            android:name="asset_statements"`]);

// 3. Build, line up, sign, check.
const tool = name => path.join(ANDROID_HOME, 'build-tools/35.0.0', name), env = { ...process.env, ANDROID_HOME, ANDROID_SDK_ROOT: ANDROID_HOME, GRADLE_USER_HOME: path.join(tools, 'gradle'), SWORM_KEY_PASSWORD }, say = (cmd, a, o = {}) => execFileSync(cmd, a, { cwd: project, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28, ...o });
say('gradle', ['--no-daemon', '--console=plain', '-q', 'assembleRelease'], { stdio: ['ignore', 'inherit', 'inherit'] });
const raw = path.join(project, 'app/build/outputs/apk/release/app-release-unsigned.apk'), lined = path.join(work, 'lined.apk'), apk = path.join(work, `sworm-${wanted.appVersion}-${wanted.appVersionCode}${wanted.applicationId === '0' ? '-no-shop' : ''}.apk`);
say(tool('zipalign'), ['-f', '-p', '4', raw, lined]); const key = path.join(work, 'key.tmp'); fs.writeFileSync(key, Buffer.from(sealed, 'base64'), { mode: 0o600 });
try { say(tool('apksigner'), ['sign', '--ks', key, '--ks-key-alias', 'android', '--ks-pass', 'env:SWORM_KEY_PASSWORD', '--key-pass', 'env:SWORM_KEY_PASSWORD', '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false', '--out', apk, lined]); } finally { fs.rmSync(key); fs.rmSync(lined); }
const seal = say(tool('apksigner'), ['verify', '--verbose', '--print-certs', '--min-sdk-version', '24', '--max-sdk-version', '27', apk]), sha = /SHA-256 digest: ([0-9a-f]{64})/.exec(seal)?.[1].toUpperCase().match(/../g).join(':');
const card = say(tool('aapt2'), ['dump', 'badging', apk]), tree = say(tool('aapt2'), ['dump', 'xmltree', '--file', 'AndroidManifest.xml', apk]);

// 4. The file that proves that app and website belong together. Without it an app that starts in VR does not open.
fs.writeFileSync(path.join(work, 'assetlinks.json'), JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: wanted.packageId, sha256_cert_fingerprints: [sha] } }], null, 2) + '\n');
const asks = [...card.matchAll(/uses-permission: name='([^']+)'/g)].map(m => m[1].split('.').pop()).filter(p => p !== 'DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'), files = say('unzip', ['-l', apk]);
const must = { 'signed the way the store wants (v2)': /Verified using v2 scheme[^\n]*true/.test(seal), 'made for Android 14 (34)': /targetSdkVersion:'34'/.test(card), 'runs from Android 12L (32)': /(sdkVersion|minSdkVersion):'32'/.test(card), 'not a test build': !/application-debuggable/.test(card),
  'can be put on any storage': /install-location:'auto'/.test(card), 'needs a headset': /headtracking/.test(tree) && !/headtracking[^]{0,200}required[^\n]*=false/.test(tree), 'starts in VR': /com\.oculus\.intent\.category\.VR/.test(tree), 'not in the list of recent apps': /excludeFromRecents[^\n]*=true/.test(tree), 'names its headsets': tree.includes(wanted.devices.join('|')),
  'asks for nothing but the network': asks.every(p => ['INTERNET', 'ACCESS_NETWORK_STATE', 'ACCESS_WIFI_STATE'].includes(p)), '64-bit only': !/lib\/(armeabi|x86)/.test(files), 'can sell packs': /org\.chromium\.intent\.action\.PAY/.test(tree), 'under 1 GB': fs.statSync(apk).size < 1e9 };
console.log(`\n${apk}\n${(fs.statSync(apk).size / 1e6).toFixed(1)} MB, version ${wanted.appVersion} (${wanted.appVersionCode}), App ID ${wanted.applicationId === '0' ? 'missing: this one cannot sell anything' : wanted.applicationId}\nfingerprint ${sha}\n`);
for (const [what, ok] of Object.entries(must)) console.log(`${ok ? 'ok ' : 'NO '} ${what}`); if (Object.values(must).some(ok => !ok)) process.exit(1);
