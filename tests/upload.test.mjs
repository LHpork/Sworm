// tools/quest/upload.mjs with a pretend Meta: one app, never two, the right version number, and a plain reason when a person has to do something first.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const TOOL = fileURLToPath(new URL('../tools/quest/upload.mjs', import.meta.url)), APP = '777000111', LINK = 'https://www.meta.com/s/pretend';

// What Meta knows sits in one file. The pretend tool reads it, answers in the shape Meta documents (agentic-tools, hz-store-share) and writes down what it was asked.
const META = `#!/usr/bin/env node
const fs = require('fs'), file = __dirname + '/world.json', w = JSON.parse(fs.readFileSync(file)), a = process.argv.slice(2).filter(x => x !== '--json'), get = k => a.includes(k) ? a[a.indexOf(k) + 1] : null, cmd = a.slice(0, 3).join(' ');
const say = (o, exit = 0) => { w.asked.push(a.join(' ')); fs.writeFileSync(file, JSON.stringify(w)); console.log(JSON.stringify({ schema_version: 1, ...o })); process.exit(exit); }, no = (code, more = {}, extra = {}) => say({ command: 'share', status: 'failed', error: { code, message: 'pretend ' + code, action_url: null, details: [], ...more }, ...extra }, 1);
if (cmd === 'auth status') say({ authenticated: w.signedIn });
if (cmd === 'store share orgs') say({ command: 'orgs', organizations: w.teams });
if (cmd === 'store dist apps') say({ apps: w.apps });
if (cmd === 'store dist channels') say({ channels: [{ id: '5', name: 'shared-link', builds: w.builds.map((c, i) => ({ id: '9' + i, version: '1.0.0', version_code: c })) }] });
if (cmd === 'store share url') say({ command: 'url', share_url: '${LINK}' });
if (a[1] === 'share') { const id = get('--app-id'), code = +/-(\\d+)\\.apk$/.exec(a[2])[1];
  if (!id) { w.apps.push({ id: '${APP}', name: get('--app-name') }); if (w.late) no('APP_CREATE_INDETERMINATE'); w.builds.push(code); say({ command: 'share', status: 'ready', app_id: '${APP}', share_url: '${LINK}' }); }
  if (w.builds.includes(code)) no('PREVALIDATION_FAILED', { details: ['version code used before'] }); w.builds.unshift(code); if (w.unclear) no('UPLOAD_TOOL_TERMINATED', {}, { app_id: id }); if (w.scan) no('SCAN_PENDING', {}, { app_id: id }); say({ command: 'share', status: 'ready', app_id: id, share_url: '${LINK}' }); }
console.log('what?'); process.exit(2);`;
const BUILD = `const a = process.argv.slice(2), get = k => a.includes(k) ? a[a.indexOf(k) + 1] : null; console.log('\\n' + a[0] + '/sworm-' + (get('--app') || 'no-shop') + '-' + get('--code') + '.apk\\n6.0 MB');`;
const READY = [{ id: '42', name: 'Worm makers', usable: true, unusable_reasons: [], is_test: false }];

function run(world, ...more) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sworm-upload-')), put = (n, t) => { fs.writeFileSync(path.join(dir, n), t, { mode: 0o755 }); return path.join(dir, n); };
  try {
    put('world.json', JSON.stringify({ signedIn: true, teams: READY, apps: [], builds: [], asked: [], ...world })); const r = spawnSync(process.execPath, [TOOL, dir, dir, path.join(dir, 'key.txt'), put('metavr', META), ...more], { encoding: 'utf8', env: { ...process.env, SWORM_BUILD: put('build.cjs', BUILD) } });
    const w = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'))), kept = path.join(dir, 'meta.json'); return { ok: r.status === 0, text: r.stdout + r.stderr, ...w, made: w.asked.filter(q => q.includes('--app-name')).length, sent: w.asked.filter(q => q.includes('.apk') && q.includes('--app-id')).map(q => q.split('/').pop()), kept: fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept)) : null };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('the first time: makes the app, puts its number into the app file, uploads that and shows the link', () => {
  const r = run({}); assert.ok(r.ok, r.text); assert.equal(r.made, 1); assert.deepEqual(r.apps, [{ id: APP, name: 'Sworm' }]); assert.deepEqual(r.builds, [2, 1]);
  assert.match(r.sent[0], new RegExp(`^sworm-${APP}-2\\.apk --org-id 42 --app-id ${APP}$`)); assert.ok(r.text.includes(LINK) && r.text.includes(APP)); assert.deepEqual([r.kept.app, r.kept.team, r.kept.code, r.kept.link], [APP, '42', 2, LINK]);
});
test('an update: never a second app, and a higher version number by itself', () => {
  const r = run({ apps: [{ id: APP, name: 'Sworm' }], builds: [7, 6, 2] }, '--app', APP); assert.ok(r.ok, r.text); assert.equal(r.made, 0); assert.equal(r.apps.length, 1); assert.equal(r.builds[0], 8);
});
test('Meta makes the app but answers too late: finds it by its name', () => { const r = run({ late: true }); assert.ok(r.ok, r.text); assert.equal(r.made, 1); assert.equal(r.apps.length, 1); assert.deepEqual(r.builds, [2]); });
test('an app of that name is there already: stops and asks, instead of making another or writing over it', () => { const r = run({ apps: [{ id: APP, name: 'Sworm' }] }); assert.ok(!r.ok); assert.equal(r.made + r.sent.length, 0); assert.ok(r.text.includes(`--app ${APP}`)); });
test('the uploader ends without a word, but the file is there: counts as uploaded', () => { const r = run({ unclear: true }); assert.ok(r.ok, r.text); assert.ok(r.text.includes(LINK)); });
test('Meta still checks the file for viruses: the link counts', () => { const r = run({ scan: true }); assert.ok(r.ok, r.text); assert.ok(r.text.includes('still checking') && r.text.includes(LINK)); });
test('a version number that was used before: says so and keeps the number of the app', () => { const r = run({ builds: [3] }, '--app', APP, '--code', '3'); assert.ok(!r.ok); assert.ok(r.text.includes('version code used before') && r.text.includes(`--app ${APP}`)); });
test('things only a person can do: names them, with the page, and makes nothing', () => {
  const page = 'https://developers.meta.com/vr/manage/organizations/42/legal-documents/';
  for (const [world, word] of [[{ signedIn: false }, 'nobody is signed in'], [{ teams: [] }, 'no team can own the app yet'], [{ teams: [{ ...READY[0], usable: false, unusable_reasons: [{ code: 'DDA_UNSIGNED', action_url: page }] }] }, page], [{ teams: [...READY, { ...READY[0], id: '43', name: 'Second' }] }, 'more than one team']]) {
    const r = run(world); assert.ok(!r.ok); assert.ok(r.text.includes(word), r.text); assert.equal(r.made + r.sent.length, 0); }
  assert.ok(run({ teams: [...READY, { ...READY[0], id: '43' }] }, '--team', '43').ok);
});
