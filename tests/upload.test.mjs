// tools/quest/upload.mjs with a pretend Meta: one app, never two, the right version number, and a plain reason when a person has to do something first.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const TOOL = fileURLToPath(new URL('../tools/quest/upload.mjs', import.meta.url)), APP = '777000111', LINK = 'https://www.meta.com/s/pretend', OWN = JSON.parse(fs.readFileSync(new URL('../tools/quest/twa-manifest.json', import.meta.url))).applicationId;

// What Meta knows sits in one file. The pretend tool reads it, answers in the shapes the real one gave on 24 December 2026 (apps and channels are bare lists) and writes down what it was asked.
const META = `#!/usr/bin/env node
const fs = require('fs'), file = __dirname + '/world.json', w = JSON.parse(fs.readFileSync(file)), a = process.argv.slice(2).filter(x => x !== '--json'), get = k => a.includes(k) ? a[a.indexOf(k) + 1] : null, cmd = a.slice(0, 3).join(' ');
const say = (o, exit = 0) => { w.asked.push(a.join(' ')); fs.writeFileSync(file, JSON.stringify(w)); console.log(JSON.stringify(Array.isArray(o) ? o : { schema_version: 1, ...o }, null, 2)); process.exit(exit); }, no = (code, more = {}, extra = {}) => say({ command: 'share', status: 'failed', error: { code, message: 'pretend ' + code, action_url: null, details: [], ...more }, ...extra }, 1);
if (cmd === 'auth status') say({ authenticated: w.signedIn });
if (cmd === 'store share orgs') say({ command: 'orgs', organizations: w.teams });
if (cmd === 'store dist apps') say(w.apps.map(p => ({ id: p.id, display_name: p.name, platform: 'ANDROID_6DOF', channels: [{ id: '1', channel_name: 'LIVE' }] })));
if (cmd === 'store dist channels') { const late = w.later > 0 && w.later--; say([{ id: '1', channel_name: 'LIVE', builds: [] }, { id: '5', channel_name: 'shared-link', builds: w.builds.slice(late ? 1 : 0, 1 + !!late).map(c => ({ id: '9' + c, version: '1.0.0', version_code: c })) }]); }
if (cmd === 'store share url') say({ command: 'url', share_url: '${LINK}' });
if (a[1] === 'share') { const id = get('--app-id'), code = +/-(\\d+)\\.apk$/.exec(a[2])[1];
  if (!id) { w.apps.push({ id: '${APP}', name: get('--app-name') }); if (w.late) no('APP_CREATE_INDETERMINATE'); w.builds.push(code); say({ command: 'share', status: 'ready', app_id: '${APP}', share_url: '${LINK}' }); }
  if (w.builds.concat(w.old || []).includes(code)) no('PREVALIDATION_FAILED', { details: ['version code used before'] }); if (w.lost) no('UPLOAD_TOOL_TERMINATED', {}, { app_id: id }); w.builds.unshift(code); if (w.unclear) { w.later = w.unclear; no('UPLOAD_TOOL_TERMINATED', {}, { app_id: id }); } if (w.scan) no('SCAN_PENDING', {}, { app_id: id }); say({ command: 'share', status: 'ready', app_id: id, share_url: '${LINK}' }); }
console.log('what?'); process.exit(2);`;
const BUILD = `const a = process.argv.slice(2), get = k => a.includes(k) ? a[a.indexOf(k) + 1] : null; console.log('\\n' + a[0] + '/sworm-' + (get('--app') || 'no-shop') + '-' + get('--code') + '.apk\\n6.0 MB');`;
const READY = [{ id: '42', name: 'Worm makers', usable: true, unusable_reasons: [], is_test: false }];

function run(world, ...more) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sworm-upload-')), put = (n, t) => { fs.writeFileSync(path.join(dir, n), t, { mode: 0o755 }); return path.join(dir, n); };
  try {
    put('world.json', JSON.stringify({ signedIn: true, teams: READY, apps: [], builds: [], asked: [], ...world })); const r = spawnSync(process.execPath, [TOOL, dir, dir, path.join(dir, 'key.txt'), put('metavr', META), ...more], { encoding: 'utf8', env: { ...process.env, SWORM_BUILD: put('build.cjs', BUILD), SWORM_PAUSE: '5' } });
    const w = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'))), kept = path.join(dir, 'meta.json'); return { ok: r.status === 0, text: r.stdout + r.stderr, ...w, made: w.asked.filter(q => q.includes('--app-name')).length, sent: w.asked.filter(q => q.includes('.apk') && q.includes('--app-id')).map(q => q.split('/').pop()), kept: fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept)) : null };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('the first time: makes the app, puts its number into the app file, uploads that and shows the link', () => {
  const r = run({}, '--app', 'new'); assert.ok(r.ok, r.text); assert.equal(r.made, 1); assert.deepEqual(r.apps, [{ id: APP, name: 'Sworm' }]); assert.deepEqual(r.builds, [2, 1]);
  assert.match(r.sent[0], new RegExp(`^sworm-${APP}-2\\.apk --org-id 42 --app-id ${APP}$`)); assert.ok(r.text.includes(LINK) && r.text.includes(APP)); assert.deepEqual([r.kept.app, r.kept.team, r.kept.code, r.kept.link], [APP, '42', 2, LINK]);
});
test('an update: goes to the app this game has at Meta, never makes a second one, and takes the next version number by itself', () => {
  assert.match(OWN, /^\d{12,}$/); const r = run({ apps: [{ id: OWN, name: 'SWORM' }], builds: [7, 6, 2] }); assert.ok(r.ok, r.text); assert.equal(r.made, 0); assert.equal(r.apps.length, 1); assert.equal(r.builds[0], 8); assert.deepEqual(r.sent, [`sworm-${OWN}-8.apk --org-id 42 --app-id ${OWN}`]);
});
test('Meta makes the app but answers too late: finds it by its name', () => { const r = run({ late: true }, '--app', 'new'); assert.ok(r.ok, r.text); assert.equal(r.made, 1); assert.equal(r.apps.length, 1); assert.deepEqual(r.builds, [2]); });
test('an app of that name is there already, however it is written: stops and asks, instead of making another or writing over it', () => { const r = run({ apps: [{ id: APP, name: 'SWORM' }] }, '--app', 'new'); assert.ok(!r.ok); assert.equal(r.made + r.sent.length, 0); assert.ok(r.text.includes(`--app ${APP}`)); });
test('the uploader ends without a word, but the file is there, at once or a little later: counts as uploaded', () => { for (const unclear of [1, 4]) { const r = run({ unclear, builds: [1] }); assert.ok(r.ok, r.text); assert.ok(r.text.includes(LINK)); assert.equal(r.kept.code, 2); } });
test('the uploader ends without a word and the file never shows up: says so', () => { const r = run({ lost: true, builds: [1] }); assert.ok(!r.ok); assert.ok(r.text.includes('version 2 did not arrive'), r.text); });
test('Meta still checks the file for viruses: the link counts', () => { const r = run({ scan: true }); assert.ok(r.ok, r.text); assert.ok(r.text.includes('still checking') && r.text.includes(LINK)); });
test('a version number that was used before: says so, and does not even build when Meta shows it', () => {
  const seen = run({ builds: [3] }, '--code', '3'); assert.ok(!seen.ok); assert.ok(seen.text.includes('Meta has version 3 already'), seen.text); assert.equal(seen.sent.length, 0);
  const hidden = run({ builds: [3], old: [5] }, '--code', '5'); assert.ok(!hidden.ok); assert.ok(hidden.text.includes('version code used before'), hidden.text);
});
test('things only a person can do: names them, with the page, and makes nothing', () => {
  const page = 'https://developers.meta.com/vr/manage/organizations/42/legal-documents/';
  for (const [world, word] of [[{ signedIn: false }, 'nobody is signed in'], [{ teams: [] }, 'no team can own the app yet'], [{ teams: [{ ...READY[0], usable: false, unusable_reasons: [{ code: 'DDA_UNSIGNED', action_url: page }] }] }, page], [{ teams: [...READY, { ...READY[0], id: '43', name: 'Second' }] }, 'more than one team']]) {
    const r = run(world, '--app', 'new'); assert.ok(!r.ok); assert.ok(r.text.includes(word), r.text); assert.equal(r.made + r.sent.length, 0); }
  assert.ok(run({ teams: [...READY, { ...READY[0], id: '43' }] }, '--team', '43').ok);
});
