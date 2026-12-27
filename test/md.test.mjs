// How an answer looks in the conversation: tables, lists inside lists, code and quotes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { md } from '../public/md.js';
import { inline } from '../public/links.js';

const TABLE = '| Stage | Verdict |\n|---|---|\n| First raid | **Good** |', AS_TABLE = '<div class="wide"><table><tr><th>Stage</th><th>Verdict</th></tr><tr><td>First raid</td><td><b>Good</b></td></tr></table></div>';
test('a table is a table, also right below or above a line of text', () => {
  assert.equal(md(TABLE), AS_TABLE); assert.equal(md(`**What is wrong**\n${TABLE}\nThat is all.`), `<p><b>What is wrong</b></p>${AS_TABLE}<p>That is all.</p>`);
  assert.equal(md(`## What is wrong\n${TABLE}`), `<h3>What is wrong</h3>${AS_TABLE}`); assert.equal(md(`1. Look:\n\n   ${TABLE.replaceAll('\n', '\n   ')}`), `<ol start="1"><li>Look:${AS_TABLE}</li></ol>`);
});
test('table cells: sides, missing cells and a | of their own', () => {
  assert.equal(md('a | b | c\n:-- | --: | :-:\nx \\| y | 2'), '<div class="wide"><table><tr><th>a</th><th class="right">b</th><th class="mid">c</th></tr><tr><td>x | y</td><td class="right">2</td><td class="mid"></td></tr></table></div>');
});
test('a table drawn with characters keeps its columns', () => {
  assert.equal(md('Here:\n┌───┬───┐\n│ a │ b │\n└───┴───┘\nDone'), '<p>Here:</p><pre>┌───┬───┐\n│ a │ b │\n└───┴───┘</pre><p>Done</p>'); assert.equal(md('| only | a row |'), '<pre>| only | a row |</pre>');
});
test('lists hold lists and what is indented under an item, also after an empty line', () => {
  assert.equal(md('1. One\n   - a\n   - b\n\n   More.\n\n2. Two'), '<ol start="1"><li>One<ul><li>a</li><li>b</li></ul><p>More.</p></li><li>Two</li></ol>');
  assert.equal(md('- a\n  - b\n    - c\n- d\nText'), '<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ul><p>Text</p>');
  assert.equal(md('1. One\n- a\n2. Two'), '<ol start="1"><li>One</li></ol><ul><li>a</li></ul><ol start="2"><li>Two</li></ol>');
  assert.equal(md('1. Fix it 2. Push it'), '<ol start="1"><li>Fix it</li><li>Push it</li></ol>'); assert.equal(md('Do: 1. this 2. that'), '<p>Do:<br>1. this<br>2. that</p>');
});
test('code stays as it was written', () => {
  assert.equal(md('Run:\n```sh\n# not a heading\n\n- 1. a 2. b\n| x |\n```\nThen'), '<p>Run:</p><pre># not a heading\n\n- 1. a 2. b\n| x |</pre><p>Then</p>');
  assert.equal(md('1. Run:\n   ```\n   if a:\n     b\n   ```\n2. Look'), '<ol start="1"><li>Run:<pre>if a:\n  b</pre></li><li>Look</li></ol>');
  assert.equal(md('```\nnever <closed>'), '<pre>never &lt;closed&gt;</pre>'); assert.equal(md('```npm test```'), '<pre>npm test</pre>');
});
test('quotes, lines, headings, and nothing that can run', () => {
  assert.equal(md('> **Hi**\n> - a\n\n---\n### Small\n<img src=x onerror=alert(1)>'), '<blockquote><p><b>Hi</b></p><ul><li>a</li></ul></blockquote><hr><h4>Small</h4><p>&lt;img src=x onerror=alert(1)&gt;</p>'); assert.equal(md(''), '');
});
test('*leaning* words, but no sums or file names', () => {
  assert.equal(inline('able to *ask*, with *"a note"* and **a *b* c**'), 'able to <i>ask</i>, with <i>&quot;a note&quot;</i> and <b>a <i>b</i> c</b>');
  for (const t of ['2 * 3 * 4', '2*3*4', '*.js and *.ts', 'src/*.js,*.ts', '`a *b* c`']) assert.ok(!inline(t).includes('<i>'), t);
});
