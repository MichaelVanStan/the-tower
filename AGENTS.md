# For agents working in this folder

The Tower shows the coding agents someone runs in Orca as people in an office. `README.md` explains what it does, and which file does what.

- **Asked to set it up, update it, fix it or remove it?** Follow "For the agent" in `SETUP.md`.
- **Asked to change how it looks or behaves for this person?** Try `private/settings.json` or a look in `private/packs/` first (`README.md`, "Settings", and `docs/packs.md`). Change the code only if those can't do it.
- `private/` is theirs and never goes into git. Never print, copy or commit `private/key`, and keep names from it out of code, tests and commit messages. `node tools/guard.mjs --all` checks.
- Plain JavaScript, no packages and nothing to build. Keep it that way, and keep it working on Windows, Mac and Linux.
- `npm test` uses a stand-in for Orca and never touches real agents. Run it after a change to the code.
- `node launch.mjs check` says what is set up, and how each project looks. It changes nothing.
- Files in `public/` show after a reload of the page. The others need `node launch.mjs restart`. To look without real agents, open `/?demo=1`.
