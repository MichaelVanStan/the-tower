// Pictures you sent: found in your messages, and opened again only from the folders they belong in.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { split, sources, words } from '../public/pictures.js';
import { Pictures } from '../pictures.mjs';
import { asksIn } from '../asked.mjs';

const PNG = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.alloc(20)]), W = 'C:\\My Files\\tower\\private\\pictures\\2026-01-02-a1b2c3.png', U = '/home/me/tower/private/pictures/2026-01-02-d4e5f6.jpg';
test('finds the pictures in a message', () => {
  assert.deepEqual(split(`see https://a.b/c and ${W} ${U} ok?`), { text: 'see https://a.b/c and (picture) (picture) ok?', pics: [W, U] }); assert.deepEqual(split('[Image #4] what is this?'), { text: '(picture) what is this?', pics: [] });
  assert.deepEqual(sources(`[Image: source: ${W}]\n[Image: source: ${U}]`), [W, U]); assert.deepEqual(split('and/or no pictures here'), { text: 'and/or no pictures here', pics: [] });
  assert.equal(words('(picture) what is this?', [W]), 'what is this?'); assert.equal(words('(picture) and (picture)', [W]), '(picture) and (picture)'); assert.equal(words('(picture)', [W]), '');
});
test('your last message brings its pictures along', () => {
  const line = (o) => JSON.stringify({ timestamp: '2026-01-02T03:04:05.000Z', type: 'user', ...o }), say = (text) => ({ message: { content: [{ type: 'text', text }] } });
  const asks = asksIn([line(say('[Image #1] [Image #2] which one?')), line({ isMeta: true, ...say(`[Image: source: ${W}]`) }), line({ isMeta: true, ...say(`[Image: source: ${U}]`) }), line({ type: 'assistant', message: { content: [{ type: 'text', text: 'The first.' }] } }), line({ isMeta: true, ...say('[Image: source: /tmp/its-own.png]') }), line(say(`and ${U}`))].join('\n'));
  assert.deepEqual(asks.map((a) => [a.text, a.pics]), [['(picture) (picture) which one?', [W, U]], ['and (picture)', [U]]]);
});
test('opens a kept picture again, and nothing else', () => {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'tower pics '))), priv = path.join(root, 'private'), temp = path.join(root, 'temp'), out = path.join(root, 'outside'), P = new Pictures(priv, [temp]); for (const d of [priv, temp, out]) fs.mkdirSync(d);
  const put = (d, n, b = PNG) => { fs.writeFileSync(path.join(d, n), b); return path.join(d, n); }, a = P.keep(PNG); assert.throws(() => P.keep(Buffer.from('<svg onload=alert(1)>')));
  assert.equal(P.open(a.path).type, 'image/png'); assert.ok(P.open(`Files\\cut off\\pictures\\${path.basename(a.path)}`)); assert.ok(P.open(put(temp, 'paste.png')));
  for (const bad of [put(out, 'x.png'), path.join(temp, '..', 'outside', 'x.png'), put(temp, 'text.png', 'secret'), put(priv, 'settings.json', '{}'), path.join(priv, 'pictures', '..', 'settings.json'), path.join(temp, 'gone.png'), temp, 'paste.png', '', null]) assert.equal(P.open(bad), null, String(bad));
  let linked = false; try { fs.symlinkSync(out, path.join(temp, 'link'), 'junction'); linked = true; } catch { /* links need a right this account does not have */ } if (linked) assert.equal(P.open(path.join(temp, 'link', 'x.png')), null); fs.rmSync(root, { recursive: true, force: true });
});
