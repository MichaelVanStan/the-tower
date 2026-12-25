// npm run voice: sets up speech to text on this computer. Needs Python 3.10 or newer. Downloads about 2 GB, or 3.5 GB with an
// NVIDIA card. VOICE_MODEL=small (or base, tiny) downloads less and runs faster without one, but makes more mistakes.
import { spawnSync } from 'node:child_process';
import path from 'node:path'; import fs from 'node:fs';
import { DIR, PY } from './voice.mjs';

const run = (cmd, ...args) => { const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: DIR }); if (r.status !== 0) { console.error(`\nThis step failed: ${path.basename(cmd)} ${args.join(' ')}`); process.exit(1); } };
const works = (cmd, ...args) => spawnSync(cmd, args, { stdio: 'ignore' }).status === 0;
if (!fs.existsSync(PY)) {
  const python = [['python3'], ['python'], ['py', '-3']].find(([c, ...a]) => works(c, ...a, '-c', 'import sys, venv; sys.exit(sys.version_info < (3, 10))'));
  if (!python) { console.error('Voice needs Python 3.10 or newer. Install it, then run this again.'); process.exit(1); }
  run(...python, '-m', 'venv', path.join(DIR, '.venv'));
}
const gpu = process.platform !== 'darwin' && process.env.VOICE_DEVICE !== 'cpu' && works('nvidia-smi');
console.log(gpu ? 'NVIDIA card found.' : 'No NVIDIA card in use, so voice will run on the processor.');
run(PY, '-m', 'pip', 'install', '--disable-pip-version-check', '-r', gpu ? 'requirements-gpu.txt' : 'requirements.txt');
console.log('Downloading the speech model. This can take a while.'); run(PY, '-I', 'worker.py', '--download');
console.log('Voice is ready. Reload the tower and tap ` to talk.');
