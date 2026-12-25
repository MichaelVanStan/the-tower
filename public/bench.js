// The free agents in the kitchen: people with no project and no session, so they cost nothing. There are always as many as
// your settings ask for. Whoever leaves a project joins them, and someone new comes in only when there are too few.
export const MOST = 8;
export class Bench {
  people = []; types = null; last = 0;
  constructor(kept) { if (kept?.types && Array.isArray(kept.people)) this.kept = kept; }
  person(type, ch = null, enters = false) { return { id: `temp:${++this.last}`, type, ch, enters, place: 'bench', kind: 'temp', repo: '', helpers: 0 }; } // enters: comes in from the street
  need(types) {
    if (types.join() === this.types?.join()) return; this.types = [...types]; const kept = this.kept?.types === types.join() ? this.kept.people : []; this.kept = null;
    this.people = kept.filter((p) => typeof p?.type === 'string').slice(0, MOST).map((p) => this.person(p.type, Number.isInteger(p.ch) && p.ch >= 0 && p.ch < 12 ? p.ch : null)); this.fill(false);
  }
  fill(enters, at = this.people.length) { const here = this.people.map((p) => p.type), missing = this.types.filter((t) => { const i = here.indexOf(t); if (i >= 0) here.splice(i, 1); return i < 0; }); while (this.people.length < this.types.length) this.people.splice(at++, 0, this.person(missing.shift(), null, enters)); }
  add(type, ch) { const p = this.person(type, ch); this.people.push(p); return p; }
  take(id) { const i = this.people.findIndex((p) => p.id === id); if (i < 0) return null; const [p] = this.people.splice(i, 1); this.fill(true, i); return p; }
  crowded() { return this.people.length > Math.max(MOST, this.types.length) ? this.people.shift() : null; }
  save() { return { types: this.types?.join(), people: this.people.map(({ type, ch }) => ({ type, ch })) }; }
}
