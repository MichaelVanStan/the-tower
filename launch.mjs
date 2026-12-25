// Starts the tower without a window, keeps it running, and opens it in your browser.
//   node launch.mjs            start it if needed, and open it        (npm run open)
//   node launch.mjs stop       stop it                                (npm run stop)
//   node launch.mjs restart    stop it and start it again           (npm run restart)
//   node launch.mjs startup    do this every time you sign in; `off` undoes it   (npm run startup)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { randomBytes } from 'node:crypto'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const ME = fileURLToPath(import.meta.url), [what = 'open', extra] = process.argv.slice(2), WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
// At sign-in there is no terminal to take settings from, so the ones used when it was set up are kept.
if (what === 'signin') { if (extra) process.env.OFFICE_DATA = extra; const { PRIVATE } = await import('./private.mjs'); try { Object.assign(process.env, JSON.parse(fs.readFileSync(path.join(PRIVATE, 'startup.json'), 'utf8')).env); } catch { /* the usual settings then */ } }
const { ROOT, PRIVATE, settings } = await import('./private.mjs'), { Lock } = await import('./lock.mjs'), { orcaIn } = await import('./orca.mjs');
const PORT = Number(process.env.PORT ?? 4317), SITE = `http://localhost:${PORT}`, LOG = path.join(PRIVATE, 'tower.log'), lock = new Lock(PRIVATE), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// 'ours', 'other' (something else has the port) or null. The key is only sent once the server has proved it already knows it.
async function here() { const nonce = randomBytes(12).toString('hex'); try { const r = await fetch(`${SITE}/api/hello?nonce=${nonce}`, { signal: AbortSignal.timeout(3000) }); return (await r.json().catch(() => ({}))).proof === lock.prove(nonce) ? 'ours' : 'other'; } catch (e) { return e.name === 'TimeoutError' ? 'other' : null; } }
async function ask(name) { const post = async (p, b, h = {}) => { const r = await fetch(`${SITE}/api/${p}`, { method: 'POST', headers: h, body: JSON.stringify(b) }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; }; return post(name, {}, { 'X-Office-Token': (await post('unlock', { key: lock.key })).token }); }
const until = async (f, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(250)) if (await f()) return true; return false; };

async function start() {
  const now = await here(); if (now === 'ours') return false; if (now === 'other') throw new Error(`Something else is using port ${PORT}. If it is an older tower, stop that one first. Or choose another port with PORT.`);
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
async function signin() { await start(); await orca(); await sleep(4000); if (!(await ask('code')).pages) await open(); } // a browser that brought its tabs back may have the tower open already

function startup(off) {
  const args = [ME, 'signin', ...(process.env.OFFICE_DATA ? [PRIVATE] : [])], home = os.homedir();
  const file = WIN ? path.join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs/Startup/The Tower.lnk') : MAC ? path.join(home, 'Library/LaunchAgents/the-tower.plist') : path.join(process.env.XDG_CONFIG_HOME ?? path.join(home, '.config'), 'autostart/the-tower.desktop');
  if (off) { fs.rmSync(file, { force: true }); return 'The tower no longer starts when you sign in.'; }
  const keepEnv = ['PORT', 'ORCA_BIN', 'CLAUDE_BIN', 'VOICE_MODEL', 'VOICE_DEVICE', ...(WIN ? [] : ['PATH'])]; fs.writeFileSync(path.join(PRIVATE, 'startup.json'), JSON.stringify({ env: Object.fromEntries(keepEnv.filter((k) => process.env[k]).map((k) => [k, process.env[k]])) }, null, 1), { mode: 0o600 }); fs.mkdirSync(path.dirname(file), { recursive: true });
  if (WIN) {
    const make = "$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:T_FILE); $s.TargetPath = \"$env:SystemRoot\\System32\\conhost.exe\"; $s.Arguments = $env:T_ARGS; $s.WorkingDirectory = $env:T_DIR; $s.WindowStyle = 7; $s.Description = 'Starts The Tower and opens it in your browser'; $s.Save()";
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', make], { env: { ...process.env, T_FILE: file, T_DIR: ROOT, T_ARGS: ['--headless', ...[process.execPath, ...args].map((a) => `"${a}"`)].join(' ') }, windowsHide: true }); if (r.status !== 0 || !fs.existsSync(file)) throw new Error(`Windows did not save the shortcut. ${r.stderr ?? ''}`);
  } else if (MAC) {
    const x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); fs.writeFileSync(file, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>Label</key><string>the-tower</string><key>ProgramArguments</key><array>${[process.execPath, ...args].map((a) => `<string>${x(a)}</string>`).join('')}</array><key>RunAtLoad</key><true/><key>AbandonProcessGroup</key><true/></dict></plist>\n`);
  } else fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=The Tower\nComment=Starts The Tower and opens it in your browser\nExec=${[process.execPath, ...args].map((a) => `"${a.replace(/([\\"`$])/g, '\\\\$1').replace(/%/g, '%%')}"`).join(' ')}\n`);
  return `The tower will start and open each time you sign in.\nTo undo that: npm run startup -- off\nSaved as ${file}`;
}
try {
  if (what === 'keep') await keep(); else if (what === 'signin') await signin(); else if (what === 'stop') console.log(await stop() ? 'The tower has stopped.' : 'The tower was not running.');
  else if (what === 'restart') { await stop(); await start(); console.log('The tower has started again. Open pages carry on by themselves.'); } else if (what === 'startup') console.log(startup(extra === 'off'));
  else if (what === 'open') { await start(); await open(); console.log(`The tower is open at ${SITE}`); } else { console.error('Use: open, stop, restart, startup, or startup off'); process.exitCode = 1; }
} catch (e) { console.error(e.message); process.exitCode = 1; }
