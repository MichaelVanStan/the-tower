// One project at a time: who gets a room, what it is called, and what stays as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mode, split, roomKey } from '../public/one.js';

const config = { rooms: { game: { label: 'Game' } }, kitchen: { projects: ['ideas'] } }, A = (id, repo, workspace, o = {}) => ({ id, repo, workspace, workspaceId: `${repo}/${workspace}`, title: null, ...o });
const list = [A('1', 'game', 'boss'), A('2', 'game', 'boss', { title: 'Second boss' }), A('3', 'game', 'main', { main: true, title: 'Save files' }), A('4', 'game', 'main', { main: true, title: 'Weapons' }), A('5', 'ideas', 'gifts'), A('6', 'shop', 'cart')];

test('threads get the floors when there is only one project, or when you ask for one', () => {
  assert.deepEqual(mode(config, ['game', 'shop', 'ideas']), { repo: null, rooms: false }); assert.deepEqual(mode(config, ['game', 'ideas']), { repo: null, rooms: true }); assert.deepEqual(mode(config, []), { repo: null, rooms: false });
  assert.deepEqual(mode(config, ['game', 'shop'], 'shop'), { repo: 'shop', rooms: true }); assert.deepEqual(mode(config, ['game', 'shop'], 'gone'), { repo: null, rooms: false });
  assert.equal(mode({ ...config, floors: 'projects' }, ['game']).rooms, false); assert.equal(mode({ ...config, floors: 'threads' }, ['game', 'shop']).rooms, true);
});
test('projects on floors stay exactly as they were', () => { const r = split(list, config, { repo: null, rooms: false }); assert.equal(r.list, list); assert.equal(r.config, config); });
test('one room for each workspace, and one for each thread in the main folder', () => {
  const r = split(list, config, { repo: 'game', rooms: true }); assert.equal(r.list.length, 4); assert.equal(r.homes.size, 3); assert.equal(r.list[0].repo, r.list[1].repo); assert.notEqual(r.list[2].repo, r.list[3].repo);
  assert.deepEqual([...r.homes.keys()].map((k) => r.config.rooms[k].label), ['boss', 'Save files', 'Weapons']); assert.ok(r.list.every((a) => a.project === 'game')); assert.equal(new Set([...r.homes.keys()].map((k) => r.config.rooms[k].color)).size, 3);
});
test('loose threads keep the kitchen, unless that project fills the tower', () => {
  const all = split(list, config, { repo: null, rooms: true }); assert.equal(all.list[4].repo, 'ideas'); const one = split(list, config, { repo: 'ideas', rooms: true }); assert.equal(one.homes.size, 1); assert.deepEqual(one.config.kitchen.projects, []);
});
test('ideas stay in the kitchen when one project fills the tower', () => { const r = split(list, config, { repo: 'shop', rooms: true, ideas: 'ideas' }); assert.deepEqual(r.list.map((a) => a.id), ['5', '6']); assert.equal(r.list[0].repo, 'ideas'); assert.equal(r.homes.size, 1); });
test('a room keeps the look and the place it was given', () => {
  const k = roomKey(list[3]), spaces = { [k]: { of: 'game', label: 'Swords', color: '#123456', theme: 'studio', at: 1 } }, r = split(list, { ...config, spaces }, { repo: 'game', rooms: true }), rooms = Object.keys(r.config.rooms).filter((x) => x.startsWith('room:'));
  assert.equal(rooms[0], k); assert.deepEqual([r.config.rooms[k].label, r.config.rooms[k].color], ['Swords', '#123456']);
});
