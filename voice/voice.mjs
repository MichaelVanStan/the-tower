// Starts the local Whisper worker on first use and stops it after ten quiet minutes to free the memory it uses.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
export const DIR = path.dirname(fileURLToPath(import.meta.url)), PY = path.join(DIR, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
let worker = null, idle = null; const waiting = new Map();
function start() {
  if (!fs.existsSync(PY)) throw new Error('Voice is not installed yet. In the tower\'s folder, run: npm run voice');
  const p = spawn(PY, ['-I', path.join(DIR, 'worker.py')], { windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] });
  const ready = new Promise((ok, fail) => { p.on('error', fail); p.on('exit', () => { fail(new Error('Voice stopped')); if (worker?.p === p) worker = null; for (const w of waiting.values()) w({ error: 'Voice stopped' }); waiting.clear(); });
    readline.createInterface({ input: p.stdout }).on('line', (l) => { const m = JSON.parse(l); if (m.ready) return ok(m.ready); waiting.get(m.id)?.(m); waiting.delete(m.id); }); });
  ready.catch(() => {}); return { p, ready };
}
const rest = () => { clearTimeout(idle); idle = setTimeout(() => worker?.p.kill(), 6e5); idle.unref(); };
// live: a quick pass over the words since `from` (seconds), while you are still talking.
export async function transcribe(audio, words = [], { live = false, from = 0 } = {}) {
  worker ??= start(); if (audio.length < 800) { rest(); return { text: '' }; } // an empty call only wakes the worker
  const w = worker; clearTimeout(idle); await w.ready;
  const id = randomUUID(), file = path.join(os.tmpdir(), `tower-voice-${id}.webm`); fs.writeFileSync(file, audio);
  try { const r = await new Promise((ok) => { waiting.set(id, ok); w.p.stdin.write(JSON.stringify({ id, path: file, words: words.join(', ').slice(0, 400), live, from }) + '\n'); }); if (r.error) throw new Error(r.error); return { text: r.text, kept: r.kept, at: r.at, seconds: r.seconds, ms: r.ms, on: r.on }; }
  finally { fs.rmSync(file, { force: true }); rest(); }
}
process.on('exit', () => worker?.p.kill());
