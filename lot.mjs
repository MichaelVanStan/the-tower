// Keeps the parking lot (public/lot.js) in your private folder.
import path from 'node:path';
import { load, save } from './saved.mjs';
import { Lot, KEEP } from './public/lot.js';

export class SavedLot extends Lot {
  constructor(dir) { super(); this.file = path.join(dir, 'parked.json'); this.items = load(this.file, []).filter((i) => !i.doneAt || Date.now() - i.doneAt < KEEP); }
  save() { save(this.file, this.items); }
}
