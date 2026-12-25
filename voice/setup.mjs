// npm run voice: sets up speech to text on this computer. Needs Python 3.10 to 3.14. Downloads about 2 GB, or 3.5 GB with an
// NVIDIA card. VOICE_MODEL=small (or base, tiny) downloads less and runs faster without one, but makes more mistakes.
import { spawnSync } from 'node:child_process';
import path from 'node:path'; import fs from 'node:fs';
import { DIR, PY } from './voice.mjs';

const run = (cmd, ...args) => { const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: DIR }); if (r.status !== 0) { console.error(`\nThis step failed: ${path.basename(cmd)} ${args.join(' ')}`); process.exit(1); } };
const works = (cmd, ...args) => spawnSync(cmd, args, { stdio: 'ignore' }).status === 0;
if (!fs.existsSync(PY)) {
  // The speech packages come ready-made for these versions only, and a computer's own python3 is often newer.
  const versions = ['3.13', '3.12', '3.11', '3.10', '3.14'], ok = 'import sys, venv; sys.exit(not (3, 10) <= sys.version_info[:2] <= (3, 14))';
  const python = [...versions.flatMap((v) => (process.platform === 'win32' ? [['py', `-${v}`]] : [[`python${v}`]])), ['python3'], ['python']].find(([c, ...a]) => works(c, ...a, '-c', ok));
  if (!python) { console.error('Voice needs Python 3.10 to 3.14. Install one of those, then run this again. It can sit beside a newer one.'); process.exit(1); }
  console.log(`Using ${python.join(' ')}.`);
  run(...python, '-m', 'venv', path.join(DIR, '.venv'));
}
const gpu = process.platform !== 'darwin' && process.env.VOICE_DEVICE !== 'cpu' && works('nvidia-smi');
console.log(gpu ? 'NVIDIA card found.' : 'No NVIDIA card in use, so voice will run on the processor.');
run(PY, '-m', 'pip', 'install', '--disable-pip-version-check', '-r', gpu ? 'requirements-gpu.txt' : 'requirements.txt');
console.log('Downloading the speech model. This can take a while.'); run(PY, '-I', 'worker.py', '--download');
console.log('Voice is ready. Reload the tower and tap ` to talk.');
