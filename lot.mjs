// Keeps the parking lot (public/lot.js) in your private folder.
import fs from 'node:fs';
import path from 'node:path';
import { Lot, KEEP } from './public/lot.js';

export class SavedLot extends Lot {
  constructor(dir) { super(); this.file = path.join(dir, 'parked.json'); if (fs.existsSync(this.file)) this.items = JSON.parse(fs.readFileSync(this.file, 'utf8')).filter((i) => !i.doneAt || Date.now() - i.doneAt < KEEP); }
  save() { fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.items, null, 1)); fs.renameSync(`${this.file}.tmp`, this.file); }
}
