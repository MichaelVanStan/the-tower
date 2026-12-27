// Quick ideas: threads that belong to no project. They share one scratch folder, which is made, and added to Orca, the first
// time you start an idea. `kitchen.ideas` in the settings says where it is.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LOOK = { label: 'Kitchen', color: '#b9bdc9', logo: 'bulb', theme: 'ideas' }; // plain shirts: no project
const RULES = `# Quick ideas

This folder is for quick ideas that belong to no project. Several threads share it.

- If an idea needs files, put them in a new folder here, named after the idea.
- Leave the other folders alone. They belong to other ideas.
`;
export const same = (a, b) => { const n = (p) => { const r = path.resolve(p); return process.platform === 'win32' ? r.toLowerCase() : r; }; return n(a) === n(b); };
export class Ideas {
  constructor(orca, home = os.homedir()) { Object.assign(this, { orca, home }); }
  folder(set) { const f = String(set.kitchen?.ideas || '~/kitchen-ideas'); return path.resolve(this.home, f.replace(/^~(?=$|[\\/])[\\/]?/, '')); }
  find(repos, set) { const f = this.folder(set); return repos.find((r) => r.path && same(r.path, f)); }
  name(repos, set) { return this.find(repos, set)?.displayName ?? path.basename(this.folder(set)); }
  // Its threads sit in the kitchen, in plain shirts, unless you chose something else.
  merge(repos, set) { const n = this.name(repos, set); return { ...set, rooms: { ...set.rooms, [n]: { ...LOOK, ...set.rooms?.[n] } }, kitchen: { ...set.kitchen, projects: [...new Set([...(set.kitchen?.projects ?? []), n])] } }; }
  async make(repos, set) { if (!this.find(repos, set)) await (this.making ??= this.build(this.folder(set)).finally(() => { this.making = null; })); } // two ideas at once make one folder
  async build(f) {
    fs.mkdirSync(f, { recursive: true });
    for (const [n, text] of [['AGENTS.md', RULES], ['CLAUDE.md', '@AGENTS.md\n']]) if (!fs.existsSync(path.join(f, n))) fs.writeFileSync(path.join(f, n), text);
    await this.orca('repo', 'add', '--path', f, '--kind', 'folder');
  }
}
