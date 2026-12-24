// Brings the app file to Meta with Meta's own tool (metavr) and answers with the private invite link. Nothing here puts Sworm into the public store.
//
//   metavr auth login        first: it shows an address and a code, and the creator signs in there on their own phone
//   node tools/quest/upload.mjs <work folder> <tools folder> <key file> <metavr> [--app <App ID>] [--team <team ID>] [--code <version number>] [--name <version name>]
//
// Without --app it makes the app "Sworm" in Meta's dashboard, once. After that always pass the App ID, or Meta would get a second app. The other places are the ones build.mjs asks for.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), given = k => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1]; }, [work, tools, key, METAVR] = args.slice(0, 4), NAME = JSON.parse(fs.readFileSync(path.join(here, 'twa-manifest.json'), 'utf8')).name;
if (!METAVR || args.slice(0, 4).some(a => a.startsWith('--'))) { console.error('usage: node tools/quest/upload.mjs <work folder> <tools folder> <key file> <metavr> [--app <App ID>] [--team <team ID>] [--code 2] [--name 1.0.1]'); process.exit(1); }
const stop = (why, more = '') => { console.error(`\nSTOP: ${why}${more && `\n${more}`}`); process.exit(1); }, step = t => console.log(`- ${t}`);
const meta = (...a) => { const r = spawnSync(METAVR, ['--json', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 }); let says = null; try { says = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { /* no answer */ } return { says, code: says?.error?.code, loud: r.stderr || String(r.error || '') }; };
const why = r => r.says?.error ? [r.code, r.says.error.message, r.says.error.action_url && `the page for it: ${r.says.error.action_url}`, ...(r.says.error.details || []).map(d => typeof d === 'string' ? d : JSON.stringify(d)), ...r.loud.split('\n').filter(l => l.startsWith('Uploader:'))].filter(Boolean).join('\n') : r.loud.trim().slice(-900) || 'no answer';
const all = (o, want, out = []) => { if (o && typeof o === 'object') { if (!Array.isArray(o) && want(o)) out.push(o); for (const v of Object.values(o)) all(v, want, out); } return out; };   // every matching thing, wherever it stands in the answer
const build = (...more) => { const r = spawnSync(process.execPath, [process.env.SWORM_BUILD || path.join(here, 'build.mjs'), work, tools, key, ...more, ...(given('--name') ? ['--name', given('--name')] : [])], { encoding: 'utf8', maxBuffer: 1e8 }), file = /^(\/.*\.apk)$/m.exec(r.stdout)?.[1]; if (r.status || !file) stop('the app file did not pass its checks', (r.stdout + r.stderr).slice(-1500)); return file; };

if (!meta('auth', 'status').says?.authenticated) stop('nobody is signed in', 'metavr auth login');

// 1. The team that owns the app. With one there is nothing to choose; with several only the creator can say which.
const teams = meta('store', 'share', 'orgs'), able = (teams.says?.organizations || []).filter(t => t.usable && !t.is_test), team = given('--team') || (able.length === 1 ? able[0].id : null);
if (!team) stop(able.length ? 'more than one team could own the app: choose one with --team' : 'no team can own the app yet', (teams.says?.organizations || []).map(t => `${t.name} (${t.id}): ${t.usable ? 'ready' : t.unusable_reasons.map(u => [u.code, u.action_url].filter(Boolean).join(' ')).join(', ')}`).join('\n') || why(teams));
step('signed in, the team is ready');

// 2. The app itself, once ever. The very first upload is only there to get its number. Meta often makes the app and then answers too late, so look for it before giving up.
const named = () => all(meta('store', 'dist', 'apps', '--org', team).says, o => (o.name ?? o.display_name ?? o.app_name) === NAME && /^\d+$/.test(o.id ?? o.app_id)).map(o => String(o.id ?? o.app_id)); let app = given('--app');
if (!app) {
  const there = named(); if (there.length) stop(`the team has an app called ${NAME} already`, `If it is this game, run again with --app ${there.join(' or ')}`);
  const made = meta('store', 'share', build('--code', '1'), '--org-id', team, '--app-name', NAME); app = made.says?.app_id || (made.code === 'APP_CREATE_INDETERMINATE' ? named()[0] : null);
  if (!app || made.code === 'APP_NAME_CONFLICT') stop('Meta did not make the app', why(made)); step(`made the app: ${app}`);
}
fs.writeFileSync(path.join(work, 'meta.json'), JSON.stringify({ app, team }, null, 2) + '\n');

// 3. The real one, with the App ID inside (buying needs it) and a version number higher than every one before.
const codes = () => all(meta('store', 'dist', 'channels', '--app-id', app).says, o => o.version_code != null).map(o => +o.version_code), code = +given('--code') || Math.max(1, ...codes()) + 1, file = build('--app', app, '--code', String(code));
const up = meta('store', 'share', file, '--org-id', team, '--app-id', app), waiting = ['SCAN_PENDING', 'SCAN_INDETERMINATE'].includes(up.code);
if (up.says?.status !== 'ready' && !waiting && !(up.code === 'UPLOAD_TOOL_TERMINATED' && (up.says.binary_id || codes().includes(code)))) stop(`version ${code} did not arrive`, `${why(up)}\nthe app is there: next time use --app ${app}`);
const link = up.says?.share_url || meta('store', 'share', 'url', '--app-id', app).says?.share_url;
fs.writeFileSync(path.join(work, 'meta.json'), JSON.stringify({ app, team, code, file, link }, null, 2) + '\n');
console.log(`\nApp ID   ${app}\nteam     ${team}\nversion  ${code}${waiting ? ', Meta is still checking it for viruses' : ''}\nlink     ${link || 'not there yet: metavr store share url --app-id ' + app}\n\nThe link is private: whoever has it can join. Never put it on GitHub.`);
