// Starts the tower without a window, keeps it running, and opens it in your browser.
//   node launch.mjs            start it if needed, and open it        (npm run open)
//   node launch.mjs stop       stop it                                (npm run stop)
//   node launch.mjs restart    stop it and start it again           (npm run restart)
//   node launch.mjs check      say what is set up and what is not      (npm run check)
//   node launch.mjs startup    do this every time you sign in; `off` undoes it   (npm run startup)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { randomBytes } from 'node:crypto'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const ME = fileURLToPath(import.meta.url), [what = 'open', extra] = process.argv.slice(2), WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
// At sign-in there is no terminal to take settings from, so the ones used when it was set up are kept.
if (what === 'signin') { if (extra) process.env.OFFICE_DATA = extra; const { PRIVATE } = await import('./private.mjs'); try { Object.assign(process.env, JSON.parse(fs.readFileSync(path.join(PRIVATE, 'startup.json'), 'utf8')).env); } catch { /* the usual settings then */ } }
const { ROOT, PRIVATE, settings, port, problem } = await import('./private.mjs'), { Lock } = await import('./lock.mjs'), { orcaIn } = await import('./orca.mjs');
const PORT = port(), SITE = `http://localhost:${PORT}`, LOG = path.join(PRIVATE, 'tower.log'), lock = new Lock(PRIVATE), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// 'ours', 'other' (something else has the port) or null. The key is only sent once the server has proved it already knows it.
async function here() { const nonce = randomBytes(12).toString('hex'); try { const r = await fetch(`${SITE}/api/hello?nonce=${nonce}`, { signal: AbortSignal.timeout(3000) }); return (await r.json().catch(() => ({}))).proof === lock.prove(nonce) ? 'ours' : 'other'; } catch (e) { return e.name === 'TimeoutError' ? 'other' : null; } }
async function ask(name) { const post = async (p, b, h = {}) => { const r = await fetch(`${SITE}/api/${p}`, { method: 'POST', headers: h, body: JSON.stringify(b) }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; }; return post(name, {}, { 'X-Office-Token': (await post('unlock', { key: lock.key })).token }); }
const until = async (f, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(250)) if (await f()) return true; return false; };

async function start() {
  const now = await here(); if (now === 'ours') return false; if (now === 'other') throw new Error(`Something else is using port ${PORT}. If that is a tower of yours, use that one. Otherwise choose another port: put "port": ${PORT + 1} in private/settings.json.`);
  if (fs.existsSync(LOG) && fs.statSync(LOG).size > 1e6) fs.renameSync(LOG, `${LOG}.old`); const log = fs.openSync(LOG, 'a', 0o600);
  spawn(process.execPath, [ME, 'keep'], { cwd: ROOT, detached: true, windowsHide: true, stdio: ['ignore', log, log] }).unref();
  if (!await until(async () => await here() === 'ours', 20000)) throw new Error(`The tower did not start. ${LOG} says why.`); return true;
}
// Runs the server, and runs it again if it falls over: at once the first time, then slower each time.
async function keep() {
  for (let wait = 500; ;) {
    const t = Date.now(), p = spawn(process.execPath, [path.join(ROOT, 'server.mjs')], { cwd: ROOT, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.resume(); // what it prints holds your private link, so that stays out of the log
    const code = await new Promise((ok) => { p.on('exit', (c) => ok(c)); p.on('error', () => ok(1)); }); if (code === 0 || code === 98) return;
    console.log(`${new Date().toISOString()} the server stopped (${code}). Starting it again.`); wait = Date.now() - t > 60000 ? 500 : Math.min(wait * 2, 60000); await sleep(wait);
  }
}
async function stop() { if (await here() !== 'ours') return false; await ask('quit'); if (!await until(async () => !await here(), 10000)) throw new Error('The tower did not stop'); return true; }
// Your default browser, with a code that works once, so the key never shows in a list of running programs.
async function open() { const url = `${SITE}/#code=${(await ask('code')).code}`, [cmd, ...args] = WIN ? ['rundll32.exe', 'url.dll,FileProtocolHandler', url] : MAC ? ['open', url] : ['xdg-open', url]; await new Promise((ok, fail) => { const p = spawn(cmd, args, { detached: true, stdio: 'ignore' }); p.on('error', () => fail(new Error(`No browser could be opened. Run npm start to see your private link.`))); p.on('spawn', () => { p.unref(); ok(); }); }); }
// The tower is empty without Orca, so open that too, unless "openOrca" is false in your settings.
async function orca() { if (settings().openOrca === false) return; const run = orcaIn(30000); try { if ((await run('status')).app?.running) return; } catch { /* not running */ } try { await run('open'); } catch (e) { console.log(`Orca could not be opened: ${e.message}`); } }
// For someone, or their agent, who can't see the page. It changes nothing, and never shows the key.
async function check() {
  let bad = 0; const say = (t) => console.log(`ok    ${t}`), look = (t) => { bad++; console.log(`LOOK  ${t}`); }, run = orcaIn(15000), mine = settings(), at = await here(); let repos = null;
  const { Rooms } = await import('./rooms.mjs'), { THEMES } = await import('./public/themes.js'), { LOGOS } = await import('./public/logos.js');
  if (Number(process.versions.node.split('.')[0]) >= 20) say(`Node ${process.versions.node}`); else look(`Node ${process.versions.node} is too old. The tower needs 20 or newer`);
  if (at === 'ours') say(`The tower is running at ${SITE}`); else look(at ? `Something else is using port ${PORT}, so the tower can't start there. If that is not a tower of yours, put "port": ${PORT + 1} in private/settings.json` : `The tower is not running at ${SITE}. Start it with: node launch.mjs`);
  try { repos = (await run('repo', 'list')).repos; say(`Orca answers, and knows ${repos.length} project${repos.length === 1 ? '' : 's'}`); } catch (e) { look(`Can't reach Orca: ${e.message}`); }
  if (repos) { const types = await run('agent', 'installed').then((r) => r.agents.map((a) => a.name), () => null); if (types?.length) say(`Orca can start ${types.join(', ')}`); else look('Orca found no agent it can start. Install one, such as Claude Code'); }
  say(fs.existsSync(file) ? 'A tower starts when you sign in' : 'The tower does not start when you sign in (node launch.mjs startup turns that on)');
  if (problem()) look(problem()); say(mine.askClaude === false ? 'Nothing is sent to Claude for sorting' : 'Finished threads are sorted by Claude, if Claude Code is installed ("askClaude": false turns that off)');
  const { Ideas } = await import('./ideas.mjs'), all = new Rooms(PRIVATE).merge(mine), idea = repos && new Ideas(run).name(repos, mine), names = repos?.map((r) => r.displayName), aside = new Set(all.kitchen.projects);
  for (const [name, r] of Object.entries(mine.rooms)) {
    if (names && !names.includes(name)) look(`Your settings have a room "${name}", but Orca knows no project with exactly that name`);
    if (r.theme && !Object.hasOwn(THEMES, r.theme)) look(`${name}: there is no furniture called ${r.theme}. Choose from ${Object.keys(THEMES).join(', ')}`);
    if (r.logo && !Object.hasOwn(LOGOS, r.logo) && !Object.hasOwn(mine.logos, r.logo)) look(`${name}: there is no logo called ${r.logo}. Choose from ${Object.keys(LOGOS).join(', ')}`);
    if (r.color && !/^#[0-9a-f]{6}$/i.test(r.color)) look(`${name}: "${r.color}" is not a color the tower knows. Write it like #8b2e2a`);
  }
  if (names?.length) console.log('\nProjects, by the name Orca has for them, and the sign, color and furniture ("theme") they get:');
  for (const n of names ?? []) { const r = Object.hasOwn(all.rooms, n) ? all.rooms[n] : null; console.log(`  ${n}: ${n === idea ? 'the folder for ideas, which are in the kitchen' : aside.has(n) ? 'no floor of its own' : !r ? (at === 'ours' ? 'the tower is choosing its look. Look again in a few seconds' : 'gets its look when the tower first runs') : [`"${r.label ?? n}"`, r.color, r.theme, r.star && 'goes first'].filter(Boolean).join(', ')}`); }
  if (bad) process.exitCode = 1;
}
async function signin() { await start(); await orca(); await sleep(4000); if (!(await ask('code')).pages) await open(); } // a browser that brought its tabs back may have the tower open already

const home = os.homedir(), file = WIN ? path.join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/Startup/The Tower.lnk') : MAC ? path.join(home, 'Library/LaunchAgents/the-tower.plist') : path.join(process.env.XDG_CONFIG_HOME ?? path.join(home, '.config'), 'autostart/the-tower.desktop');
function startup(off) {
  const args = [ME, 'signin', ...(process.env.OFFICE_DATA ? [PRIVATE] : [])];
  if (off) { fs.rmSync(file, { force: true }); return 'The tower no longer starts when you sign in.'; }
  const keepEnv = ['PORT', 'ORCA_BIN', 'CLAUDE_BIN', 'VOICE_MODEL', 'VOICE_DEVICE', ...(WIN ? [] : ['PATH'])]; fs.writeFileSync(path.join(PRIVATE, 'startup.json'), JSON.stringify({ env: Object.fromEntries(keepEnv.filter((k) => process.env[k]).map((k) => [k, process.env[k]])) }, null, 1), { mode: 0o600 }); fs.mkdirSync(path.dirname(file), { recursive: true });
  if (WIN) {
    const make = "$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:T_FILE); $s.TargetPath = \"$env:SystemRoot\\System32\\conhost.exe\"; $s.Arguments = $env:T_ARGS; $s.WorkingDirectory = $env:T_DIR; $s.WindowStyle = 7; $s.Description = 'Starts The Tower and opens it in your browser'; $s.Save()";
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', make], { env: { ...process.env, T_FILE: file, T_DIR: ROOT, T_ARGS: ['--headless', ...[process.execPath, ...args].map((a) => `"${a}"`)].join(' ') }, windowsHide: true }); if (r.status !== 0 || !fs.existsSync(file)) throw new Error(`Windows did not save the shortcut. ${r.stderr ?? ''}`);
  } else if (MAC) {
    const x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); fs.writeFileSync(file, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>Label</key><string>the-tower</string><key>ProgramArguments</key><array>${[process.execPath, ...args].map((a) => `<string>${x(a)}</string>`).join('')}</array><key>RunAtLoad</key><true/><key>AbandonProcessGroup</key><true/></dict></plist>\n`);
  } else fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=The Tower\nComment=Starts The Tower and opens it in your browser\nExec=${[process.execPath, ...args].map((a) => `"${a.replace(/([\\"`$])/g, '\\\\$1').replace(/%/g, '%%')}"`).join(' ')}\n`);
  return `The tower will start and open each time you sign in.\nTo undo that: node launch.mjs startup off\nSaved as ${file}`;
}
try {
  if (what === 'keep') await keep(); else if (what === 'signin') await signin(); else if (what === 'stop') console.log(await stop() ? 'The tower has stopped.' : 'The tower was not running.');
  else if (what === 'restart') { await stop(); await start(); console.log('The tower has started again. Open pages carry on by themselves.'); } else if (what === 'check') await check(); else if (what === 'startup') console.log(startup(extra === 'off'));
  else if (what === 'open') { await start(); await open(); console.log(`The tower is open at ${SITE}`); } else { console.error('Use: open, stop, restart, check, startup, or startup off'); process.exitCode = 1; }
} catch (e) { console.error(e.message); process.exitCode = 1; }
