import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { findOrca } from '../orca.mjs';
import { findClaude } from '../triage.mjs';
import { ROOT } from '../private.mjs';
import { THEMES, design } from '../public/themes.js';
import { LOGOS } from '../public/logos.js';

test('finds Orca where each system keeps it', () => {
  const at = (system, there, env = {}) => findOrca({ system, env, home: '/home/me', exists: (f) => f.replaceAll('\\', '/') === there });
  assert.equal(at('darwin', '/Applications/Orca.app/Contents/Resources/bin/orca'), '/Applications/Orca.app/Contents/Resources/bin/orca');
  assert.equal(at('linux', '/home/me/.local/bin/orca-ide'), '/home/me/.local/bin/orca-ide'); assert.equal(at('linux', null), 'orca-ide');
  assert.match(at('win32', 'C:/L/Programs/orca/resources/bin/orca.exe', { LOCALAPPDATA: 'C:/L' }), /orca\.exe$/); assert.equal(at('darwin', null, { ORCA_BIN: '/x' }), '/x');
});
test('finds Claude Code, also when npm installed it on Windows', () => {
  const at = (system, there, env) => findClaude({ system, env, exists: (f) => f === there }), npm = 'C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe';
  assert.equal(at('win32', npm, { Path: 'C:\\Windows;C:\\npm' }), npm); assert.equal(at('win32', 'D:\\bin\\claude.exe', { PATH: 'C:\\npm;D:\\bin' }), 'D:\\bin\\claude.exe');
  assert.equal(at('win32', null, {}), 'claude'); assert.equal(at('linux', npm, { PATH: 'C:\\npm' }), 'claude'); assert.equal(at('win32', npm, { PATH: 'C:\\npm', CLAUDE_BIN: 'mine' }), 'mine');
});
test('the shared settings name no projects', () => { const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'office.config.json'), 'utf8')); assert.deepEqual([c.rooms, c.kitchen.projects], [{}, []]); });
test('every logo is nine by nine, and all furniture exists', () => {
  for (const [n, rows] of Object.entries(LOGOS)) assert.ok(rows.length === 9 && rows.every((r) => /^[.wkrgo]{9}$/.test(r)), n);
  const atlas = fs.readFileSync(path.join(ROOT, 'public/art/atlas.json'), 'utf8'); for (const t of Object.values(THEMES)) for (const f of [...t.floor, ...t.wall]) assert.ok(atlas.includes(`"t.${f}"`), f);
});
test('a new project gets a readable name and fitting furniture', () => assert.deepEqual([design('pizzaMenu_app').label, design('pizzaMenu_app').theme], ['Pizza Menu App', 'restaurant']));
