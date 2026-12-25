// Web addresses in messages: which part of the text is the address, and that nothing else can become a link.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addresses, linked, inline } from '../public/links.js';

const found = (t) => addresses(t).map((a) => a.href), A = (href, text = href) => `<a href="${href}" target="_blank" rel="noreferrer noopener">${text}</a>`;

test('a plain address is found, without the punctuation around it', () => {
  assert.deepEqual(found('See https://example.com/a-b_c?d=1&e=2#f, then http://example.org.'), ['https://example.com/a-b_c?d=1&e=2#f', 'http://example.org']);
  assert.deepEqual(found('(https://example.com/x) "https://example.com/y"; https://example.com/z?!'), ['https://example.com/x', 'https://example.com/y', 'https://example.com/z']);
  assert.deepEqual(found('https://en.wikipedia.org/wiki/Tower_(building), (see https://en.wikipedia.org/wiki/Tower_(building))'), ['https://en.wikipedia.org/wiki/Tower_(building)', 'https://en.wikipedia.org/wiki/Tower_(building)']);
  assert.deepEqual(found('It is live—https://example.com—and “https://example.com/a”。'), ['https://example.com', 'https://example.com/a']);
});
test('www and a local server work without http in front', () => {
  assert.deepEqual(found('www.example.com/a, localhost:4317/?demo=1 and 127.0.0.1:8080.'), ['https://www.example.com/a', 'http://localhost:4317/?demo=1', 'http://127.0.0.1:8080']);
  assert.deepEqual(found('http://localhost:4317/#key'), ['http://localhost:4317/#key']);
});
test('what is not a whole web address stays text', () => {
  for (const t of ['app.js and README.md', 'me@www.example.com', 'https://', 'http://...', 'localhost', 'localhost: 3 tries', 'www.', 'javascript:alert(1)', 'file:///C:/x', 'https://example.com/cut-off-he…']) assert.deepEqual(found(t), [], t);
});
test('plain text keeps its words and nothing in it can run', () => {
  assert.equal(linked('a <b> https://example.com/?a=1&b=2 & c'), `a &lt;b&gt; ${A('https://example.com/?a=1&amp;b=2')} &amp; c`);
  assert.equal(linked('https://example.com/"onmouseover="alert(1)'), `${A('https://example.com/')}&quot;onmouseover=&quot;alert(1)`);
  assert.equal(linked('one\ntwo'), 'one\ntwo'); assert.equal(linked(null), '');
});
test('in an answer: bold, code, <address> and [words](address)', () => {
  assert.equal(inline('It is public: **https://example.com/the-tower**'), `It is public: <b>${A('https://example.com/the-tower')}</b>`);
  assert.equal(inline('Open `http://localhost:4317` or run `npm test`'), `Open <code>${A('http://localhost:4317')}</code> or run <code>npm test</code>`);
  assert.equal(inline('<https://example.com/a>'), A('https://example.com/a'));
  assert.equal(inline('[the **big** `page`](https://example.com/a_(b)?c=1&d=2).'), `${A('https://example.com/a_(b)?c=1&amp;d=2', 'the <b>big</b> <code>page</code>')}.`);
  assert.equal(inline('[https://example.com](https://example.com)'), A('https://example.com'));
  assert.equal(inline('**Two: [a](https://example.com/a), [b](https://example.com/b)**'), `<b>Two: ${A('https://example.com/a', 'a')}, ${A('https://example.com/b', 'b')}</b>`);
});
test('in an answer: only web addresses become links', () => {
  assert.equal(inline('[x](javascript:alert(1))'), '[x](javascript:alert(1))'); assert.equal(inline('[app.js](public/app.js:12)'), '[app.js](public/app.js:12)');
  assert.equal(inline('a < b, `x < y` and **c**'), 'a &lt; b, <code>x &lt; y</code> and <b>c</b>'); assert.equal(inline('\uE0007\uE001 is only a 7'), '7 is only a 7');
});
