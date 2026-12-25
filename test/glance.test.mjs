// What the pointer says about someone: their step in plain words, and the question on their screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clip, step, menu } from '../public/glance.js';

const RULE = '─'.repeat(80);
test('long words are cut between words', () => {
  assert.equal(clip('  Two\n lines ', 20), 'Two lines'); assert.equal(clip('Move the checkout to the new form', 20), 'Move the checkout to…'); assert.equal(clip('a'.repeat(30), 10), `${'a'.repeat(10)}…`); assert.equal(clip(null, 10), '');
});
test('a step in plain words', () => {
  assert.equal(step(null), 'Thinking'); assert.equal(step('Edit', 'C:\\work\\my app\\page.js'), 'Changing page.js'); assert.equal(step('Read', '/work/app/server.mjs'), 'Reading server.mjs'); assert.equal(step('Write', null), 'Changing a file');
  assert.equal(step('WebSearch', 'winter menu ideas'), 'Searching the web: winter menu ideas'); assert.equal(step('Grep', 'x|y'), 'Searching the files'); assert.equal(step('Agent', null), 'Working with helpers'); assert.equal(step('mcp__claude-in-chrome__computer'), 'Using the browser'); assert.equal(step('mcp__stripe__search'), 'Using stripe: search');
  assert.equal(step('Read', `/work/${'long/'.repeat(40)}`.slice(0, 160)), 'Reading a file'); // Orca cuts a long path, so its end is not the file's name
});
test('a command without the folder and settings in front of it', () => {
  assert.equal(step('Bash', 'npm test'), 'Running a command: npm test'); assert.equal(step('Bash', 'cd "C:/my work/app" && npm test'), 'Running a command: npm test'); assert.equal(step('Bash', 'SP="C:/x y"; cd /work; CI=1 npm test'), 'Running a command: npm test'); assert.equal(step('Bash', ''), 'Running a command'); assert.equal(step('Bash', 'node "C:/Users/me/AppData/Local/look.mjs" /c/work/app/page.js https://a.b/c/d/e'), 'Running a command: node "look.mjs" page.js https://a.b/c/d/e'); assert.equal(step('Bash', 'cd /work'), 'Running a command: cd /work');
});
test('a permission question, with what it is about', () => {
  assert.deepEqual(menu(['● I will install it first.', '  1. not this', '', RULE, ' Bash command', '', '   npm install', '   Install the packages the new check needs', '', ' Do you want to proceed?', ' ❯ 1. Yes', "   2. Yes, and don't ask again for npm install", '   3. No, and tell Claude what to do differently (esc)', '', ' Esc to cancel']),
    { about: ['Bash command', 'npm install', 'Install the packages the new check needs'], ask: 'Do you want to proceed?', options: ['Yes', "Yes, and don't ask again for npm install", 'No, and tell Claude what to do differently'] });
});
test('a question with a line under each answer, and a rule between the last two', () => {
  assert.deepEqual(menu([RULE, ' ☐ Importer', '', 'Which importer should', 'I build?', '', '  1. The quick one', '     Ready today', '❯ 2. The rewrite', '     Two more days', '  3. Type something.', RULE, '  4. Chat about this', '', 'Enter to select']),
    { about: ['Importer'], ask: 'Which importer should I build?', options: ['The quick one', 'The rewrite', 'Type something.', 'Chat about this'] });
});
test('a question in a box, and one from Codex', () => {
  assert.deepEqual(menu(['╭──────────╮', '│ Edit file                │', '│ page.js                  │', '│ Make this edit?          │', '│ ❯ 1. Yes                 │', '│   2. No                  │', '╰──────────╯']), { about: [], ask: 'Edit file page.js Make this edit?', options: ['Yes', 'No'] });
  assert.deepEqual(menu(['  Would you like to run the following command?', '', '  $ npm install', '', '› 1. Yes, proceed (y)', '  2. No (esc)', '', '  Press enter to confirm']), { about: ['$ npm install'], ask: 'Would you like to run the following command?', options: ['Yes, proceed', 'No'] });
});
test('no menu, no question', () => { for (const L of [[], undefined, ['1. a list', '2. in an answer', '❯ '], ['❯ 1. typed by you'], ['❯ Try "write a test"']]) assert.equal(menu(L), null); });
