// Stands in for Orca's command in the tests. Loaded into node before anything else: when node is started as Orca, it answers and stops.
import fs from 'node:fs';
const a = process.argv.slice(1), is = (...w) => w.every((x) => a.some((y) => y === x || y.endsWith(`/${x}`) || y.endsWith(`\\${x}`)));
if (a.includes('--json')) {
  const F = `${process.env.OFFICE_DATA}/fake-orca.json`, S = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : { added: [], ran: [] }, val = (k) => a[a.indexOf(k) + 1], base = (p) => p.split(/[\\/]/).pop(); // what was added and started so far
  if (is('repo', 'add') || is('agent', 'launch') || is('worktree', 'create')) { S.ran.push(a.slice(a.findIndex((x) => /(repo|agent|worktree)$/.test(x))).map(base)); if (is('repo', 'add')) S.added.push(val('--path')); fs.writeFileSync(F, JSON.stringify(S)); }
  const agent = (n, more) => ({ paneKey: `pane-${n}`, address: `term_${n}`, orcaSessionId: `s${n}`, agentType: 'claude', state: 'working', stateStartedAt: Date.now(), hasLivePty: true, lastAssistantMessage: '', prompt: 'Test', ...more }), N = `${process.env.OFFICE_DATA}/fake-one.json`, one = fs.existsSync(N) ? JSON.parse(fs.readFileSync(N, 'utf8')) : {}; // a test can change what the first agent is doing
  const tree = (id, repo, agents) => ({ worktreeId: id, repoId: `r-${repo}`, repo, path: `/work/${id}`, displayName: id, branch: 'refs/heads/main', agents });
  const result = is('worktree', 'ps') ? { worktrees: [tree('one', 'alpha', [agent(1, one)]), tree('two', 'podcast-tools', [agent(2)]), ...S.added.map((p) => ({ ...tree(`r-new::${p}`, base(p), S.ran.filter((r) => r.includes('launch')).map((r, i) => agent(10 + i))), repoId: 'r-new', path: p, displayName: base(p) }))] }
    : is('repo', 'list') ? { repos: [{ id: 'r-alpha', displayName: 'alpha', kind: 'git' }, { id: 'r-podcast-tools', displayName: 'podcast-tools', kind: 'git' }, ...S.added.map((p) => ({ id: 'r-new', path: p, displayName: base(p), kind: 'folder' }))] }
    : is('agent', 'installed') ? { agents: [{ id: 'claude', name: 'Claude', default: true }] }
    : is('repo', 'add') ? {} : is('agent', 'launch') ? { launch: { outcome: { handle: `term_${9 + S.ran.filter((r) => r.includes('launch')).length}` } } } : null;
  process.stdout.write(JSON.stringify(result ? { ok: true, result } : { ok: false, error: { message: `fake Orca does not know: ${a.join(' ')}` } })); process.exit(0);
}
