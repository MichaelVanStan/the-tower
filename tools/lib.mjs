// OpenAI image helper with a hard spend cap. The key comes from OPENAI_API_KEY, or from private/.env: either the key itself, or
// ART_ENV_FILE=<path> to use the one another project already has. It is read at run time and never copied or printed.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, PRIVATE } from '../private.mjs';
export { ROOT };
const LEDGER = path.join(PRIVATE, 'art-spend.json');
export const BUDGET_USD = 5;
const PRICE = { input: 8, output: 30 }; // gpt-image-2, USD per 1M tokens

const read = (file, name) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').match(new RegExp(`^\\s*${name}\\s*=\\s*["']?([^"'\\r\\n]+)`, 'm'))?.[1].trim();
export function key() {
  const mine = path.join(PRIVATE, '.env'), other = process.env.ART_ENV_FILE ?? read(mine, 'ART_ENV_FILE');
  const k = process.env.OPENAI_API_KEY ?? read(mine, 'OPENAI_API_KEY') ?? (other && read(path.resolve(PRIVATE, other), 'OPENAI_API_KEY'));
  if (!k) throw new Error('No OpenAI key. Set OPENAI_API_KEY, or put it in private/.env');
  return k;
}
export const ledger = () => fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : { spentUsd: 0, entries: [] };
function record(label, cost) {
  const l = ledger();
  l.spentUsd = +(l.spentUsd + cost).toFixed(4);
  l.entries.push({ at: new Date().toISOString(), label, cost: +cost.toFixed(4) });
  fs.mkdirSync(PRIVATE, { recursive: true }); fs.writeFileSync(LEDGER, JSON.stringify(l, null, 2));
}
export async function generate({ prompt, out, refs = [], size = '1536x1024', quality = 'medium', background = 'auto' }) {
  if (ledger().spentUsd + 0.25 > BUDGET_USD) throw new Error(`Spend cap $${BUDGET_USD} reached`);
  const common = { model: 'gpt-image-2', prompt, size, quality, background, output_format: 'png' };
  const headers = { Authorization: `Bearer ${key()}` };
  let url = 'https://api.openai.com/v1/images/generations', body;
  if (refs.length) {
    url = 'https://api.openai.com/v1/images/edits';
    body = new FormData();
    for (const [k, v] of Object.entries(common)) body.set(k, v);
    for (const r of refs) body.append('image[]', new Blob([fs.readFileSync(r)], { type: 'image/png' }), path.basename(r));
  } else { headers['Content-Type'] = 'application/json'; body = JSON.stringify({ ...common, n: 1 }); }
  const t = Date.now();
  const res = await fetch(url, { method: 'POST', headers, body });
  const json = await res.json();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${json.error?.message?.replace(/sk-\S+/g, '<key>')}`);
  const file = path.resolve(ROOT, out);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(json.data[0].b64_json, 'base64'));
  const u = json.usage ?? {};
  const cost = ((u.input_tokens ?? 0) * PRICE.input + (u.output_tokens ?? 0) * PRICE.output) / 1e6;
  record(out, cost);
  console.log(`${out}  $${cost.toFixed(3)}  ${((Date.now() - t) / 1000).toFixed(0)}s`);
}
