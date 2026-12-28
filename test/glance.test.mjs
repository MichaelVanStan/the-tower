// What the pointer says about someone: their step in plain words, and the question on their screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clip, step, menu } from '../public/glance.js';

const RULE = '─'.repeat(80);
test('long words are cut between words', () => {
  assert.equal(clip('  Two\n lines ', 20), 'Two lines'); assert.equal(clip('Move the checkout to the new form', 20), 'Move the checkout to…'); assert.equal(clip('a'.repeat(30), 10), `${'a'.repeat(10)}…`); assert.equal(clip(null, 10), '');
});
test('what someone is busy with, in a word or two', () => {
  for (const [tool, input, words] of [[null, null, 'Thinking'], ['Edit', 'C:\\work\\my app\\page.js', 'Coding'], ['Write', null, 'Coding'], ['apply_patch', null, 'Coding'], ['Write', '/work/notes.md', 'Writing'], ['TodoWrite', null, 'Planning'], ['Read', '/work/app/server.mjs', 'Reading'], ['Grep', 'x|y', 'Searching'], ['WebSearch', 'winter menu ideas', 'Searching the web'], ['WebFetch', 'https://a.b/c', 'Reading a web page'], ['Agent', null, 'Working with helpers'], ['collaborationfollowup_task', null, 'Working with helpers'], ['mcp__claude-in-chrome__computer', null, 'Using the browser'], ['mcp__stripe__search', null, 'Using stripe: search']]) assert.equal(step(tool, input), words, `${tool} ${input}`);
});
test('a command says what it is for, and is never shown itself', () => {
  const says = { Testing: ['npm test', 'cd "C:/my work/app" && npm run test:unit', 'SP="C:/x y"; cd /work; CI=1 npx vitest run', 'node --test test/*.mjs', 'git add -A && npm test', 'node tests/rules.js && (time timeout 200 node scripts/yards.js) 2>&1 | tail -16', '(time timeout 90 python test_rules.py)', 'go test ./...'], Installing: ['npm install jest', 'cd /work && npm ci', 'pip install pytest'], Building: ['npm run build', 'npx tsc -p .', 'docker build .'],
    Coding: ["sed -i 's/a/b/' page.js", "cat > page.js <<'EOF'\nnpm test\nEOF", 'cat <<EOF >> page.js npm test EOF', "python - <<'EOF' p='test/a.js' npm test EOF", 'node -e "1"'], 'Running a script': ['node server.mjs', 'S="C:/x y" cd "$S" node make.js | tail -5', '.venv/Scripts/python.exe -m fund check', 'npm run latest'], 'Using Git': ['git status', 'git add -A && git commit -m "Speed up npm test; npm install"', 'gh pr view 12'], Searching: ['rg -n "npm test|npm install" docs', 'cd /work; grep -rn test . 2>/dev/null | head -5', 'find . -name "*.js"'], Reading: ['cat a.js | head -5', "sed -n 1,20p test/a.test.mjs", 'ls tests', 'cd /work cat a.js', 'cat a.js 2>/dev/null', 'Get-Content a.js'],
    'Running a command': ['taskkill //PID 12', 'docker ps | head', 'cd /work', '', null, 'Get-Process', 'echo "npm test'] };
  for (const [words, all] of Object.entries(says)) for (const c of all) assert.equal(step(/^Get-/.test(c) ? 'PowerShell' : 'Bash', c), words, String(c));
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
