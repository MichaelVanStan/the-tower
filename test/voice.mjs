// node test/voice.mjs <recording>: writes down what is said in it, to check that voice works on this computer.
import fs from 'node:fs';
import { transcribe } from '../voice/voice.mjs';
const r = await transcribe(fs.readFileSync(process.argv[2])); console.log(JSON.stringify(r)); process.exit(r.text ? 0 : 1);
