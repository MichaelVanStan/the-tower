// The other end of line.mjs: loads the code of Orca's command once, and runs it for each question that comes in. The command
// prints its answer, so what is printed while a question is being answered goes back as the answer to that one.
import { createRequire } from 'node:module';
import { AsyncLocalStorage } from 'node:async_hooks';
import { format } from 'node:util';

const said = new AsyncLocalStorage(); console.log = (...a) => { said.getStore()?.push(format(...a)); };
process.on('disconnect', () => process.exit(0)); // the tower has stopped
const { main } = createRequire(import.meta.url)(process.argv[2]); if (typeof main !== 'function') process.exit(1);
process.on('message', async ({ id, args }) => { const out = []; try { await said.run(out, () => main([...args, '--json'], process.cwd())); } catch { /* no answer says enough */ } process.send({ id, out: out.join('\n') }, () => {}); });
process.send({ ready: true });
