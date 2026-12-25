// Stands in for Orca's command in the tests. Loaded into node before anything else: when node is started as Orca, it answers and stops.
import fs from 'node:fs';
const a = process.argv.slice(1), is = (...w) => w.every((x) => a.some((y) => y === x || y.endsWith(`/${x}`) || y.endsWith(`\\${x}`)));
if (a.includes('--json')) {
  const F = `${process.env.OFFICE_DATA}/fake-orca.json`, S = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : { added: [], ran: [] }, val = (k) => a[a.indexOf(k) + 1], base = (p) => p.split(/[\\/]/).pop(); // what was added and started so far
  if (is('repo', 'add') || is('agent', 'launch') || is('worktree', 'create') || is('terminal', 'close')) { S.ran.push(a.slice(a.findIndex((x) => /(repo|agent|worktree|terminal)$/.test(x))).map(base)); if (is('repo', 'add')) S.added.push(val('--path')); fs.writeFileSync(F, JSON.stringify(S)); }
  // Everyone started so far, less those whose terminal was closed. An idea answers at once; someone on a new workspace keeps working.
  const starts = S.ran.filter((r) => r.includes('launch') || r.includes('create')).map((r, i) => ({ r, n: 10 + i })), here = starts.filter(({ n }) => !S.ran.some((r) => r.includes('close') && r.includes(`term_${n}`))), said = (r) => r.find((x) => x.startsWith('--prompt=')).slice(9);
  const agent = (n, more) => ({ paneKey: `pane-${n}`, address: `term_${n}`, orcaSessionId: `s${n}`, agentType: 'claude', state: 'working', stateStartedAt: Date.now(), hasLivePty: true, lastAssistantMessage: '', prompt: 'Test', ...more });
  const tree = (id, repo, agents) => ({ worktreeId: id, repoId: `r-${repo}`, repo, path: `/work/${id}`, displayName: id, branch: 'refs/heads/main', agents });
  const result = is('worktree', 'ps') ? { worktrees: [tree('one', 'alpha', [agent(1)]), tree('two', 'podcast-tools', [agent(2)]), ...S.added.map((p) => ({ ...tree(`r-new::${p}`, base(p), here.filter(({ r }) => r.includes('launch')).map(({ r, n }) => agent(n, { state: 'done', conversationName: said(r), prompt: said(r), lastAssistantMessage: `Answer to ${said(r)}` }))), repoId: 'r-new', path: p, displayName: base(p) })), ...here.filter(({ r }) => r.includes('create')).map(({ r, n }) => tree(r[r.indexOf('--name') + 1], r[r.indexOf('--repo') + 1].replace('id:r-', ''), [agent(n)]))] }
    : is('repo', 'list') ? { repos: [{ id: 'r-alpha', displayName: 'alpha', kind: 'git' }, { id: 'r-podcast-tools', displayName: 'podcast-tools', kind: 'git' }, ...S.added.map((p) => ({ id: 'r-new', path: p, displayName: base(p), kind: 'folder' }))] }
    : is('agent', 'installed') ? { agents: [{ id: 'claude', name: 'Claude', default: true }] }
    : is('repo', 'add') ? {} : is('agent', 'launch') ? { launch: { outcome: { handle: `term_${9 + starts.length}` } } } : is('worktree', 'create') ? { agentTerminalHandle: `term_${9 + starts.length}` } : is('terminal', 'close') ? {} : is('agent', 'read') ? { entries: [] } : null;
  process.stdout.write(JSON.stringify(result ? { ok: true, result } : { ok: false, error: { message: `fake Orca does not know: ${a.join(' ')}` } })); process.exit(0);
}
