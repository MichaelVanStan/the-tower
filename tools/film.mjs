// Films the demo for the README: node tools/film.mjs [scene ...]. Needs Chrome (or CHROME=its path) and ffmpeg.
// The page gets a clock of our own that moves one frame at a time, so every film is smooth however slow the computer is.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { ROOT } from '../private.mjs';

const FRAME = 80, PORT = 4399, OUT = path.join(ROOT, 'docs/pictures'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tower film ')), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((f) => f && fs.existsSync(f)); if (!CHROME) throw new Error('Chrome was not found. Set CHROME to where it is.');

// Runs in the page before anything else: time, timers, chance and movement all follow __step. The pointer is drawn, because a picture of a page has none.
const clock = () => {
  const from = Date.now(), Old = Date, jobs = new Map(); let now = 0, id = 0, seed = 7, frames = []; const add = (f, ms, args, every) => { jobs.set(++id, { f, at: now + Math.max(0, +ms || 0), every: every ? Math.max(10, +ms || 0) : 0, args }); return id; };
  globalThis.Date = class extends Old { constructor(...a) { a.length ? super(...a) : super(from + now); } static now() { return from + now; } }; performance.now = () => now; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  globalThis.setTimeout = (f, ms, ...a) => add(f, ms, a); globalThis.setInterval = (f, ms, ...a) => add(f, ms, a, true); globalThis.clearTimeout = globalThis.clearInterval = (i) => { jobs.delete(i); }; globalThis.requestAnimationFrame = (f) => { frames.push([++id, f]); return id; }; globalThis.cancelAnimationFrame = (i) => { frames = frames.filter(([k]) => k !== i); };
  globalThis.__step = (ms) => { const end = now + ms; for (;;) { const [i, j] = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at)[0] ?? []; if (!j) break; now = Math.max(now, j.at); if (j.every) j.at += j.every; else jobs.delete(i); j.f(...j.args); } now = end; const f = frames; frames = []; for (const [, g] of f) g(now);
    for (const a of document.getAnimations()) { if (a.playState === 'running') a.pause(); const t = (a.currentTime ?? 0) + ms; if (t >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = t; } };
  addEventListener('DOMContentLoaded', () => { const p = document.createElement('div'); p.style.cssText = 'position:fixed;left:-50px;top:0;z-index:99;pointer-events:none;width:26px;height:32px'; p.innerHTML = '<svg width="26" height="32" viewBox="0 0 13 16"><path d="M1 1v12l3-3 2 5 2-1-2-5h4z" fill="#fff" stroke="#111" stroke-width="1"/></svg>'; document.body.append(p);
    addEventListener('pointermove', (e) => { p.style.left = `${e.clientX - 1}px`; p.style.top = `${e.clientY - 1}px`; }, true); for (const [t, s] of [['pointerdown', '.8'], ['pointerup', '1']]) addEventListener(t, () => { p.style.transform = `scale(${s})`; }, true); });
};

async function film(name, k, { size, clip, wide, play, colors = 200 }) {
  const dir = path.join(TMP, name), port = 9601 + k; fs.mkdirSync(dir); const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(TMP, `profile-${name}`)}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let t; for (let i = 0; i < 80 && !t; i++) { await sleep(250); t = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null); }
  const ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(); let n = 0, shots = 0, rolling = true, X = size[0] * .6, Y = size[1] * .5; await new Promise((ok) => { ws.onopen = ok; }); ws.onmessage = (m) => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); wait.delete(d.id); };
  const cdp = (method, params = {}) => new Promise((ok, fail) => { wait.set(++n, (d) => d.error ? fail(new Error(`${method}: ${d.error.message}`)) : ok(d.result)); ws.send(JSON.stringify({ id: n, method, params })); }), js = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(`${name}: ${r.exceptionDetails.exception?.description}`); return r.result.value; };
  await cdp('Page.enable'); await cdp('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false }); await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${clock})()` });
  await cdp('Page.navigate', { url: `http://localhost:${PORT}/?demo=1` }); for (let i = 0; i < 100 && !await js('!!globalThis.__tower?.all.length').catch(() => false); i++) await sleep(100);
  const mouse = (type, more) => cdp('Input.dispatchMouseEvent', { type, x: X, y: Y, button: 'left', buttons: down ? 1 : 0, clickCount: 1, ...more }); let down = false;
  const skip = async (ms) => { for (let i = 0; i < ms; i += FRAME) await js(`__step(${FRAME})`); }; // time passes unseen
  const go = async (ms) => { for (let i = 0; i < ms; i += FRAME) { await js(`__step(${FRAME})`); if (!rolling) continue; const { data } = await cdp('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...(clip ? { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3], scale: 1 } } : {}) }); fs.writeFileSync(path.join(dir, `${String(shots++).padStart(4, '0')}.png`), Buffer.from(data, 'base64')); } };
  const at = (w) => Array.isArray(w) ? w : js(w.startsWith('@') ? `(() => { const T = __tower.tower, a = T.actors.get(${JSON.stringify(w.slice(1))}), r = document.querySelector('#office').getBoundingClientRect(); return [r.left + a.x * T.s, r.top + (a.y - 26) * T.s]; })()` : `(() => { const r = document.querySelector(${JSON.stringify(w)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const to = async (w, ms = 700) => { const [x, y] = await at(w), [a, b] = [X, Y], all = Math.max(1, Math.round(ms / FRAME)); for (let i = 1; i <= all; i++) { const p = i / all, e = p * p * (3 - 2 * p); X = a + (x - a) * e; Y = b + (y - b) * e; await mouse('mouseMoved', down ? {} : { button: 'none' }); await go(FRAME); } };
  const press = async () => { down = true; await mouse('mousePressed'); }, release = async () => { down = false; await mouse('mouseReleased', { buttons: 0 }); }, click = async (w, ms) => { await to(w, ms); await go(FRAME * 2); await press(); await go(FRAME); await release(); await go(FRAME); }, type = async (text) => { for (const part of text.match(/.{1,2}/gs)) { await cdp('Input.insertText', { text: part }); await go(FRAME); } };
  try { await play({ go, skip, roll: (on) => { rolling = on; }, to, press, release, click, type, js, at }); } finally { ws.close(); chrome.kill(); }
  const file = path.join(OUT, `${name}.gif`); execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(1000 / FRAME), '-i', path.join(dir, '%04d.png'), '-vf', `scale=${wide}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, file]);
  console.log(`${name}.gif: ${(shots * FRAME / 1000).toFixed(1)} s, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB`);
}

const hire = async ({ go, to, press, release, click, type, js }) => { await to(`@${await js('__tower.tower.bench[1].id')}`); await go(300); await press(); await to([700, 265], 1300); await go(500); await release(); await go(900); await type('Add a weather box to the front page'); await go(500); await click('#hire button[type=submit]'); };
const PAGE = { size: [1440, 976], wide: 1080 };
const SCENES = {
  // Three agents finish, ride up and line up in the penthouse.
  tower: { ...PAGE, play: async ({ go, skip }) => { await skip(800); await go(18000); } },
  // Open a thread, make room for the terminal, press two answers, add a few words and send. The agent goes back to work.
  chat: { ...PAGE, play: async ({ go, skip, to, press, release, click, type, at }) => {
    await skip(1200); await go(500); await click('@demo-13'); await go(1500); await click('[data-tab=both]'); await go(500); const [x, y] = await at('#divider'); await to('#divider', 500); await press(); await to([x + 230, y], 800); await release(); await go(400);
    await click('.what[data-want="1"]'); await go(900); await click('[data-of="0"][data-opt="0"]'); await go(300); await click('[data-of="1"][data-opt="1"]'); await go(300); await type('. Keep the old one until I say so.'); await go(500); await click('#send'); await go(4000); } },
  // Someone dropped outside opens a parachute, walks in and rides up to the kitchen as a free agent.
  parachute: { size: [1440, 976], clip: [0, 90, 640, 886], wide: 640, play: async (cut) => {
    const { go, skip, roll, to, press, release } = cut; await skip(17000); roll(false); await hire(cut); await go(9000); await to([420, 330]); roll(true); // one more on that floor first, so it keeps its size
    await go(300); await to('@demo-5'); await go(300); await press(); await to([42, 200], 1300); await go(1100); await release(); await go(11000); } },
  // A free agent dropped on a floor gets a task, puts on the project's shirt and takes a desk.
  hire: { ...PAGE, play: async (cut) => { await cut.skip(17000); await cut.go(300); await hire(cut); await cut.go(6500); } },
};
const server = spawn(process.execPath, [path.join(ROOT, 'server.mjs')], { stdio: 'ignore', env: { ...process.env, PORT, OFFICE_DATA: path.join(TMP, 'private'), ORCA_BIN: 'none', CLAUDE_BIN: 'none' } });
try { await sleep(1000); const names = process.argv.slice(2); for (const n of names) if (!SCENES[n]) throw new Error(`No scene called ${n}. There are: ${Object.keys(SCENES).join(', ')}`); await Promise.all(Object.entries(SCENES).map(([n, s], k) => (!names.length || names.includes(n)) && film(n, k, s))); }
finally { server.kill(); await sleep(500); if (process.env.KEEP) console.log('Frames kept in', TMP); else fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5 }); }
