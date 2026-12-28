// Finds Orca's command and talks to it. ORCA_BIN wins over the usual places.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';

const APP = 'Orca.app/Contents/Resources/bin/orca';
// On Linux plain `orca` is usually GNOME's screen reader, so it is never tried there.
export function findOrca({ system = process.platform, env = process.env, home = os.homedir(), exists = fs.existsSync } = {}) {
  if (env.ORCA_BIN) return env.ORCA_BIN;
  const [places, name] = system === 'win32' ? [[path.join(env.LOCALAPPDATA ?? '', 'Programs/orca/resources/bin/orca.exe')], 'orca']
    : system === 'darwin' ? [[`/Applications/${APP}`, `${home}/Applications/${APP}`, '/usr/local/bin/orca', '/opt/homebrew/bin/orca'], 'orca']
    : [['/usr/bin/orca-ide', `${home}/.local/bin/orca-ide`, '/opt/Orca/resources/bin/orca-ide'], 'orca-ide'];
  const session = path.isAbsolute(env.ORCA_CLI_COMMAND ?? '') ? [env.ORCA_CLI_COMMAND] : []; // set inside Orca's own terminals
  return [...places, ...session].find((f) => exists(f)) ?? name;
}
export const ORCA = findOrca();
const why = (err) => (err?.killed ? 'Orca did not answer in time' : err?.code === 'ENOENT' ? 'its command was not found. Install Orca from orca.dev, or set ORCA_BIN to where its command is' : err?.code ? `it could not run (${err.code})` : 'it gave no answer');
export const failed = (err) => Object.assign(new Error(why(err)), { timedOut: !!err?.killed });
// What Orca said: its result, or its reason as an error.
export function result(j) {
  if (j.ok) return j.result;
  throw Object.assign(new Error(j.error?.code === 'agent_prompt_blocked' ? 'this agent is showing a menu. Answer it in the terminal first; your reply is still in the box.' : j.error?.message ?? 'Orca refused the request'), { code: j.error?.code });
}
export const orcaIn = (timeout, command = ORCA) => (...args) => new Promise((ok, fail) =>
  execFile(command, [...args, '--json'], { maxBuffer: 64e6, timeout, windowsHide: true }, (err, out) => {
    let j; try { j = JSON.parse(out); } catch { return fail(failed(err)); }
    try { ok(result(j)); } catch (e) { fail(e); }
  }));
