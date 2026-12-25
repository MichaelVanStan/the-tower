// Pasted pictures are kept as files, so any agent can open them by path, and you can see them again after sending.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

// The type comes from the bytes, not from what the page or the file name says.
const kind = (b) => { const head = b.toString('latin1', 0, 12); return head.startsWith('\x89PNG\r\n\x1a\n') ? 'png' : head.startsWith('\xff\xd8\xff') ? 'jpg' : head.startsWith('GIF8') ? 'gif' : head.startsWith('RIFF') && head.endsWith('WEBP') ? 'webp' : null; };
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return null; } }, MINE = /^\d{4}-\d\d-\d\d-[0-9a-f]{6}\.(png|jpg|gif|webp)$/;
export class Pictures {
  // Pictures pasted straight into a terminal are in the computer's folder for temporary files, or in Claude Code's own.
  constructor(dir, others = [os.tmpdir(), path.join(os.homedir(), '.claude')]) { this.dir = path.resolve(dir, 'pictures'); this.homes = [this.dir, ...others]; }
  keep(b) {
    const ext = kind(b); if (!ext) throw new Error('that is not a picture agents can open. Use PNG, JPG, GIF or WebP.');
    const name = randomBytes(3).toString('hex'), file = path.join(this.dir, `${new Date().toISOString().slice(0, 10)}-${name}.${ext}`); fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(file, b, { flag: 'wx' }); return { name, path: file };
  }
  // Only pictures, and only from those folders. null when it is not one, or is gone.
  open(p) {
    const last = String(p ?? '').split(/[\\/]/).pop(), file = MINE.test(last) ? real(path.join(this.dir, last)) : path.isAbsolute(String(p ?? '')) ? real(p) : null; if (!file) return null;
    const inside = this.homes.map(real).some((h) => { const r = h && path.relative(h, file); return r && !r.startsWith('..') && !path.isAbsolute(r); }); if (!inside) return null;
    const s = fs.statSync(file); if (!s.isFile() || s.size > 20e6) return null; const b = fs.readFileSync(file), ext = kind(b); return ext && { bytes: b, type: `image/${ext === 'jpg' ? 'jpeg' : ext}` };
  }
}
