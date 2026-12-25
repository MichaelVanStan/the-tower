// The key to your tower. The page can type into your agents, so it only opens in a browser that has been let in once, with the
// link the server prints or a one-time code from `npm run open`. The key is kept in your private folder.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// On Windows a file takes its permissions from its folder, which other accounts may be able to read. The key is for yours only.
function mineOnly(file) {
  const run = (exe, ...a) => execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', exe), a, { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  try { const me = run('whoami.exe', '/user', '/fo', 'csv', '/nh').match(/S-1-[\d-]+/)[0]; run('icacls.exe', file, '/grant:r', `*${me}:F`, '*S-1-5-18:F', '*S-1-5-32-544:F'); run('icacls.exe', file, '/inheritance:r'); } catch (e) { console.error(`Could not limit ${file} to your account: ${e.message}`); }
}
export class Lock {
  constructor(dir) {
    this.file = path.join(dir, 'key'); this.codes = new Map(); fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    try { fs.writeFileSync(this.file, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 }); if (process.platform === 'win32') mineOnly(this.file); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    this.key = fs.readFileSync(this.file, 'utf8').trim(); if (this.key.length < 32) throw new Error(`${this.file} is damaged. Delete it to get a new key, then open the tower with its new link.`);
  }
  // Proof that this is the real tower, so nobody has to send the key to find out.
  prove(nonce) { return createHmac('sha256', this.key).update(`tower:${nonce}`).digest('hex'); }
  fits(key) { const h = (k) => createHmac('sha256', 'compare').update(k).digest(); return typeof key === 'string' && timingSafeEqual(h(key), h(this.key)); }
  code() { const now = Date.now(), c = randomBytes(18).toString('base64url'); for (const [k, t] of this.codes) if (t < now) this.codes.delete(k); this.codes.set(c, now + 120000); return c; }
  redeem(code) { const t = this.codes.get(code); this.codes.delete(code); return !!t && t > Date.now(); }
}
