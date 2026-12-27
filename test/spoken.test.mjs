// What you tell the tower: which words are a command, where a command ends a dictation, and which thread a name means.
import test from 'node:test';
import assert from 'node:assert/strict';
import { command, called, seek } from '../public/spoken.js';

const now = +new Date(2026, 11, 25, 10, 0), on = (d, h, m = 0) => +new Date(2026, 11, d, h, m), does = (t) => command(t, now)?.do ?? null;
test('knows its commands, however you put them', () => {
  const ways = { next: ['next', 'Next.', 'next one please', 'Go to the next one.', 'okay, next', 'Skip this one', 'Hey tower, next!', 'Who’s next?'], done: ['Done.', 'mark it as done', 'Mark this done', 'That’s done.', "I'm done with this"], park: ['Park it.', 'park this one', 'Put it in the parking lot'], close: ['Close.', 'go back', 'Snap back', 'Back to the tower.', 'close it'],
    last: ['open the last one', 'Go back to the last one.', 'previous thread'], undo: ['Undo', 'undo that', 'Take that back.'], send: ['Send it.', 'send', 'send that', 'Send my reply'], start: ['Start work', 'start it'], read: ['Read it to me', 'read it out loud', 'What does it say?', 'What needs me?', 'What do they want?'], stop: ['Stop.', 'stop reading', 'quiet'], help: ['Help', 'What can I say?'], nothing: ['Never mind.', 'cancel'], clear: ['Clear', 'clear it', 'Clear the conversation.', 'reset this thread', 'New thread', 'start a new thread', 'Start over.'] };
  for (const [what, said] of Object.entries(ways)) for (const t of said) assert.equal(does(t), what, t);
});
test('anything else is not a command', () => {
  for (const t of ['', '  ', 'Next week we ship', 'Done with the first part, now the second', 'the next one should be blue', 'Send it to Maria', 'I would park this idea', 'Undo the last commit', 'read the file first', 'Stop the server', 'close the pull request', 'yes, do it', 'Thank you.', 'You', 'remind me why we did this', 'back up the database', 'new worker threads in the pool are slow']) assert.equal(does(t), null, t);
});
test('later takes a time and a reason', () => {
  assert.deepEqual(command('Later', now), { do: 'later', at: null, text: '' }); assert.deepEqual(command('Later, tomorrow at 9.', now), { do: 'later', at: on(26, 9), text: '' }); assert.deepEqual(command('Bring it back in two hours to check the draft', now), { do: 'later', at: on(25, 12), text: 'Check the draft' }); assert.equal(command('Set it aside until Monday', now).at, on(28, 9)); assert.equal(command('later alligator', now), null);
  assert.deepEqual(command('Remind me Monday to call the bank.', now), { do: 'remind', at: on(28, 9), text: 'Call the bank' });
});
test('opens, starts and writes down', () => {
  for (const [t, name] of [['Open Pizza Corner.', 'Pizza Corner'], ['show me the checkout thread', 'checkout'], ['Go to the Back Office floor', 'Back Office'], ['open the store page', 'store page']]) assert.deepEqual(command(t, now), { do: 'open', name }, t);
  for (const t of ['New project', 'Add a project', 'Start a new project.', 'create another project']) assert.deepEqual(command(t, now), { do: 'project' }, t); for (const t of ['The project', 'Add a project plan to the page', 'new project ideas']) assert.notEqual(command(t, now)?.do, 'project', t);
  assert.deepEqual(command('New worker', now), { do: 'new', name: '', task: '' }); assert.deepEqual(command('Start a new worker for Pizza Corner to fix the winter menu.', now), { do: 'new', name: 'Pizza Corner', task: 'Fix the winter menu' }); assert.deepEqual(command('new worker on Night Desk: look at the backup', now), { do: 'new', name: 'Night Desk', task: 'Look at the backup' }); assert.deepEqual(command('new worker to fix the menu', now), { do: 'new', name: '', task: 'Fix the menu' });
  assert.deepEqual(command('New idea: a map of the shop.', now), { do: 'idea', task: 'A map of the shop' }); assert.deepEqual(command('Park an idea about gift cards', now), { do: 'jot', text: 'Gift cards' });
  assert.deepEqual(['show the terminal', 'Conversation', 'show both', 'full screen', 'Smaller'].map((t) => command(t, now)).map((c) => [c.do, c.to]), [['view', 'term'], ['view', 'talk'], ['view', 'both'], ['full', true], ['full', false]]);
});
test('a dictation can end with a command, after the word Tower', () => {
  assert.deepEqual(called('Use the quick one. Tower, send it.', now), { before: 'Use the quick one.', order: { do: 'send' } }); assert.deepEqual(called('Tower, next', now), { before: '', order: { do: 'next' } }); assert.equal(called('Do it. Hey Tower, open Pizza Corner.', now).order.name, 'Pizza Corner'); assert.deepEqual(called('Looks good! Tower. Send it.', now), { before: 'Looks good!', order: { do: 'send' } });
  for (const t of ['Next.', 'Done.', 'Send it.', 'Make the tower taller. Send it.', 'I like the tower. Next.', 'Use the Tower, send it to them.', 'Tower, make the roof red.', 'Tower, send it. Then stop.', '']) assert.equal(called(t, now), null, t);
});
const T = (id, project, workspace, title, about) => ({ id, floor: [project], own: [workspace, title, about] }), all = [T('a', 'Pizza Corner', 'Menu', 'Menu update', 'Putting the winter menu on the website'), T('b', 'Beaker Labs', 'Checkout', 'Checkout flow', 'Moving checkout to the new payment form'), T('c', 'Beaker Labs', 'Docs', 'API docs', 'Writing the docs'), T('d', 'Piggy Bank', 'Sign-ups', 'Sign-up dip', 'Working out why sign-ups dipped'), T('e', 'podcast-tools', 'main', null, 'Cutting the podcast')];
test('finds the thread you mean', () => {
  const ids = (name) => seek(name, all).map((x) => x.id).join(); assert.deepEqual(['Pizza Corner', 'pizza', 'checkout', 'checkout flow', 'Beaker Labs', 'beaker docs', 'signup', 'sign up dip', 'podcast tools', 'winter menu', 'checkouts', 'Peaker Labs'].map(ids), ['a', 'a', 'b', 'b', 'b,c', 'c', 'd', 'd', 'e', 'a', 'b', 'b,c']); assert.deepEqual(['zebra', '', 'the', 'garden shed', 'pizza rocket science'].map(ids), ['', '', '', '', '']);
});
