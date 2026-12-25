// The questions and key points picked out of a long message: checking them, finding them in the page, and answering them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { locate, pick, picked } from '../public/pick.js';
import { tidy, brief } from '../triage.mjs';
import { ThreadStore } from '../threads.mjs';

const words = (texts, quote) => locate(texts, quote).map((p) => texts[p.i].slice(p.from, p.to));
test('finds a quote in the page, across bold, code and links', () => {
  assert.deepEqual(words(['Done. Should I ', 'delete', ' the ', 'old/', ' folder? Tell me.'], 'Should I **delete** the `old/` folder?'), ['Should I ', 'delete', ' the ', 'old/', ' folder?']);
  assert.deepEqual(words(['It’s “ready”.', ' Send the ', 'draft', ' now'], "It's \"ready\". Send the [draft](https://example.com/a) now"), ['It’s “ready”.', ' Send the ', 'draft', ' now']);
  assert.deepEqual(words(['Größe wählen? 👍 Ja'], 'größe wählen'), ['Größe wählen?']); assert.deepEqual(locate(['nothing here'], 'Should I delete it?'), []); assert.deepEqual(locate(['a b'], 'b'), []);
});
test('keeps only what is really in the message', () => {
  const w = (more) => ({ kind: 'answer', text: 'Which one?', options: ['A', 'A', '  B  '], quote: 'Which **one** should I build?', ...more });
  const { wants, points } = tidy({ wants: [w(), w({ quote: 'Never said this at all' }), w({ kind: 'do' }), w({ kind: 'steal' }), w({ text: ' ' }), null], points: [' One\n thing ', '', 7] }, 'Two ways.\n\nWhich one should I build?');
  assert.deepEqual(wants, [{ kind: 'answer', text: 'Which one?', options: ['A', 'B'], quote: 'Which **one** should I build?' }, { kind: 'answer', text: 'Which one?', options: ['A', 'B'], quote: null }, { kind: 'do', text: 'Which one?', options: [], quote: 'Which **one** should I build?' }]);
  assert.deepEqual(points, ['One thing', '7']); assert.deepEqual(tidy({}, 'x'), { when: null, wants: [], points: [] });
});
test('one answer replaces the other, and several questions each get a line', () => {
  const a = { text: 'Which one?', options: ['Quick', 'Clean'] }, b = { text: 'When?', options: ['Now', 'Later'] };
  assert.equal(pick('', a, 'Quick', false), 'Quick'); assert.equal(pick('Quick', a, 'Clean', false), 'Clean'); assert.equal(pick('Clean', a, 'Clean', false), ''); assert.equal(pick('My own words', a, 'Quick', false), 'My own words\nQuick');
  let r = pick('', a, 'Quick', true); r = pick(r, b, 'Now', true); assert.equal(r, 'Which one? Quick\nWhen? Now'); r = pick(r, a, 'Clean', true); assert.equal(r, 'Which one? Clean\nWhen? Now');
  assert.ok(picked(r, a, 'Clean', true)); assert.ok(!picked(r, a, 'Quick', true)); assert.equal(pick(r, a, 'Clean', true), 'When? Now');
});
test('picks out each new message once, those that need you first, and tries again after a failure', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tower picks ')), seen = []; let fail = true, changes = 0;
  const s = new ThreadStore(dir, () => { changes++; }, async (some) => { seen.push(some.map((a) => a.id)); if (fail) throw new Error('no network'); return { items: some.map((a, id) => ({ id, wants: [{ kind: 'answer', text: a.id, options: [], quote: null }], points: ['p'] })) }; }); s.sort = () => {};
  const long = 'A long answer. '.repeat(20), agent = (id, more) => ({ id, state: 'done', message: `${long}${id}`, since: 1, ...more }), all = [agent('calm'), agent('short', { message: 'Done.' }), agent('ask'), agent('busy', { state: 'working' })], wait = () => new Promise((ok) => setTimeout(ok, 20));
  for (const [id, need] of [['calm', 'none'], ['ask', 'decide']]) s.map[id] = { sig: null, need, at: Date.now() }; s.sync(all); s.map.calm.need = 'none'; s.map.ask.need = 'decide'; await wait(); assert.equal(s.map.ask.wants, undefined); assert.deepEqual(s.map.short.wants, []);
  s.sync(all); await wait(); assert.equal(seen.length, 1); fail = false; s.lookAt = 0; s.sync(all); await wait(); assert.deepEqual(seen.at(-1), ['ask', 'calm']); assert.equal(s.map.ask.wants[0].text, 'ask'); assert.deepEqual(s.map.calm.points, ['p']); assert.ok(changes);
  s.sync(all); await wait(); assert.equal(seen.length, 2); all[2].message += ' New.'; s.sync(all); await wait(); assert.deepEqual(seen.at(-1), ['ask']); assert.equal(s.map.busy, undefined); fs.rmSync(dir, { recursive: true, force: true });
});
test('a time to come back counts only when the message names it, and it is still ahead', () => {
  const since = +new Date(2026, 11, 30, 14, 20), said = 'The import runs **tonight at 9**.', when = (back) => tidy({ back: { at: '2026-12-30T21:15', why: 'Check the import', quote: 'tonight at 9', ...back } }, said, since).when;
  assert.deepEqual(when(), { until: +new Date(2026, 11, 30, 21, 15), why: 'Check the import', quote: 'tonight at 9' }); for (const bad of [{ quote: 'tomorrow at 9' }, { quote: '' }, { at: '2026-12-30T10:00' }, { at: '' }, { at: 'tonight' }, { at: '2028-01-01T10:00' }, { why: '' }]) assert.equal(when(bad), null, JSON.stringify(bad));
  assert.ok(brief('Done.')); for (const t of ['Deploy scheduled for 6 AM tomorrow.', 'It runs at 21:00.', 'It expires on January 15.', 'Check again in two hours.']) assert.ok(!brief(t), t);
});
test('set aside for a reason, the reason outlives the agent’s next message', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tower later ')), kept = [], s = new ThreadStore(dir, () => {}, async () => ({ items: [] }), (a, r) => kept.push([a.id, r.text])); s.busy = s.looking = true; const a = (message) => ({ id: 'p', session: 's', state: 'done', message, since: 1 }), until = Date.now() + 36e5;
  const told = (first, ...marks) => { kept.length = 0; s.map = {}; s.sync([a(first)]); for (const [what, more] of marks) s.mark(a(first), what, more); s.sync([a('Something new')]); return kept.map((k) => k.join()).join(); }, later = ['later', { until, why: 'See if the import ran' }];
  assert.equal(told('One', later), 'p,See if the import ran'); assert.equal(told('One', later, ['replied']), 'p,See if the import ran'); assert.equal(told('One', later, ['done']), ''); assert.equal(told('One', ['later', { until }]), ''); assert.equal(told('One', later, ['reopen']), ''); fs.rmSync(dir, { recursive: true });
});
