// Stands in for Orca's command in the tests. Loaded into node before anything else: when node is started as Orca, it answers and stops.
const a = process.argv.slice(1), is = (...w) => w.every((x) => a.some((y) => y === x || y.endsWith(`/${x}`) || y.endsWith(`\\${x}`)));
if (a.includes('--json')) {
  const agent = (n, more) => ({ paneKey: `pane-${n}`, address: `term_${n}`, orcaSessionId: `s${n}`, agentType: 'claude', state: 'working', stateStartedAt: Date.now(), hasLivePty: true, lastAssistantMessage: '', prompt: 'Test', ...more });
  const tree = (id, repo, agents) => ({ worktreeId: id, repoId: `r-${repo}`, repo, path: `/work/${id}`, displayName: id, branch: 'refs/heads/main', agents });
  const result = is('worktree', 'ps') ? { worktrees: [tree('one', 'alpha', [agent(1)]), tree('two', 'podcast-tools', [agent(2)])] }
    : is('repo', 'list') ? { repos: [{ id: 'r-alpha', displayName: 'alpha', kind: 'git' }, { id: 'r-podcast-tools', displayName: 'podcast-tools', kind: 'git' }] }
    : is('agent', 'installed') ? { agents: [{ id: 'claude', name: 'Claude', default: true }] } : null;
  process.stdout.write(JSON.stringify(result ? { ok: true, result } : { ok: false, error: { message: `fake Orca does not know: ${a.join(' ')}` } })); process.exit(0);
}
