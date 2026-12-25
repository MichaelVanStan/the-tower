# The Tower

A pixel-art view of every coding agent you run in [Orca](https://github.com/stablyai/orca). Each project is a floor, and agents who need you line up in your penthouse, next to a board of what is important, upcoming and to read. Orca stays the engine; this page reads its state and sends your replies. `docs/PRD.md` explains how it decides what comes first.

## Start

You need [Node](https://nodejs.org) 20 or newer and Orca, open and running. Works on Windows; Mac and Linux are new and less tested.

    npm start        then open http://localhost:4317

There is nothing to install first. To look around without Orca or agents, open http://localhost:4317/?demo=1.

- **Sorting** what agents say uses Claude Haiku through your own Claude Code login. Without Claude Code, the tower only looks for a question at the end.
- **Voice** is optional: `npm run voice` sets it up on this computer. It needs Python 3.10 to 3.14 and downloads about 2 GB, or 3.5 GB with an NVIDIA card. Without a card, `VOICE_MODEL=small npm run voice` is faster but makes more mistakes; start the tower with the same `VOICE_MODEL`.
- **If Orca is not found**, set `ORCA_BIN` to where its command is. `PORT` changes the port, `CLAUDE_BIN` the Claude command.

**Safety.** The tower can type into your agents, so it only answers this computer. Do not put it on a network or behind a tunnel, and do not run it on a computer where other people have accounts: anyone signed in there could open it. To sort a finished thread, its title, the last thing you asked and the agent's last message go to Claude. The tower sends nothing else anywhere.

## Your private area

Everything that is yours is in `private/`, which git ignores. It is made on first use, and never uploaded, so back it up yourself. `OFFICE_DATA` puts it somewhere else.

| File | What it holds |
|---|---|
| `settings.json` | Your settings. Only what differs from `office.config.json` |
| `logos.json` | Your own logos: `{ "name": [nine rows of nine characters] }`, in the letters `public/logos.js` explains |
| `rooms.json` | What floors look like, including changes made in the page. Wins over your settings |
| `threads.json`, `hires.json`, `left.json`, `pictures/` | What each thread needs, who you hired, who you let go, pictures you pasted. Nothing deletes pictures for you |
| `words.txt` | Words that must never be shared, one per line: project names, your name, your email |

`npm run guard` turns on a check before each commit. It refuses private files, keys, and anything in `words.txt`.

## Use

W new worker, N next, O reopen the last thread, Escape snap back, F full screen, T conversation or terminal, D done, L later, R reply, M manage workers, tap ` to talk and tap it again to stop. Drag someone outside the building to take them off their project: their session closes, their desk goes, and they become a free agent in the kitchen. Drag them to the street door to let them go for good. Either way their workspace and files stay, and Undo brings a Claude conversation back. Q opens and closes your last message. Click the terminal to type in it; Escape still snaps back, and "Send Esc to agent" passes one on. Paste a picture, or press Alt+V (Option+V on a Mac), in a reply, a new worker's task or the terminal.

**Your last message** stays at the top of every thread you open, above the conversation and the terminal. A short one, like "yes", also shows what it was an answer to. Open it for the whole message and what you said before it. For Claude it comes from Claude Code's own history on this computer; for other agents, Orca keeps only the start of it.

**Ideas** need no project. Click a free agent in the kitchen, say what the idea is, and they sit down at a table and start. All ideas share one folder, `~/kitchen-ideas`, which is made and added to Orca the first time. If Claude does not trust that folder yet, it asks once, in the first idea's terminal.

**Who is where.** The penthouse has everyone who needs you, for as long as it takes. Desks have whoever is working, or has something for you to read. The staff room has project staff with nothing open for an hour; send one a message and they go back to a desk. The kitchen has everyone without a project: ideas and loose threads at the tables, and free agents to click for an idea or drag to a floor.

**Floors** are automatic. A project Orca knows gets a floor when its first thread starts, with a name, color and furniture picked from its name. Change them with the three dots on its sign, or the Floors button. A floor where nothing is going on folds to a strip; click it to open or fold it. When the tower is taller than the window, the penthouse stays in view.

## Settings

`office.config.json` holds the defaults. Put what you want to change in `private/settings.json`; it applies within seconds.

    {
      "animations": "always",
      "kitchen": { "projects": ["scratchpad"] },
      "rooms": { "my-project": { "label": "My Project", "color": "#2f9e63", "theme": "lab", "star": true } }
    }

- `animations`: `system` (follow the computer's own setting), `always` or `never`. `foldQuietFloors`: `false` keeps every floor open.
- `staffRoomAfterHours`: how long someone with nothing open stays at their desk. `sleepAfterHours`: when they fall asleep.
- `packAwayAfterDays`, and `packAwayOpenAfterDays` for something unread or set aside: when quiet threads are packed away. Someone who needs you never is. `ownFloorFromThreads`: how many desks make a floor of its own.
- `afterReply`: `close`, `next` or `stay`. The choice in the window wins. `bench`: the free agents the kitchen always has, a list of `claude`, `codex` or `cursor`. `later` and `quickReplies`: the choices offered.
- `kitchen.projects`: projects for loose threads, which get no floor. `kitchen.ideas`: the folder for ideas, `~/kitchen-ideas` unless you choose another.
- `rooms`, per project: `label`, `short` (for tight spots), `color`, `logo` (a name from `public/logos.js` or your `logos.json`; without one it is the first letter), `theme` (a furniture set from `public/themes.js`) or your own `floor` and `wall` lists, `star` (goes first), `keep` (never packed away).

Floor furniture: labbench, cabinet, microscope, press, papers, vault, piggy, coins, cessna, toolcart, windsock, oven, boxes, cafe, house, salesign, bull, bell, riser, bulb, beanbag, telescope, robot, servers, arcade, sofa, plant.
Wall: atom, map, moneytree, clocks, planesign, pizzasign, blueprint, keys, screens, corkboard, neon.

## Files

- `server.mjs`: the bridge between Orca and the page. `orca.mjs` finds Orca's command, `private.mjs` reads your private area.
- `threads.mjs`, `triage.mjs`: what each thread needs and what you did about it.
- `hires.mjs`, `leaving.mjs`: start a worker, clear a thread, let someone go, and bring either back. Conversations are found in Claude Code's own files.
- `rooms.mjs`: gives new projects their look, once, and keeps your changes. `ideas.mjs`: the folder for ideas.
- `asked.mjs`: what you last said in a thread, and what it was an answer to.
- `public/`: `where.js` decides where each person waits, `bench.js` keeps the free agents, `tower.js` draws the building, `app.js` runs the side panel, `lift.js` decides where the elevator goes, `office.js` holds the sprites and dragging, `themes.js` the furniture sets, `logos.js` the shirt emblems, `demo.js` the demo.
- `voice/`: speech to text on this computer.
- `tools/`: makes art with OpenAI, using your key from `private/.env` or `OPENAI_API_KEY`, with a hard $5 cap. `python tools/slice.py` turns it into sprites (needs numpy, scipy and Pillow). `/concepts.html` shows the first three visual directions.
- `npm test` runs the tests against a stand-in for Orca, so it never touches your agents.

## License

MIT. The pixel font is VT323, under the Open Font License in `public/fonts/OFL.txt`. The art was made with OpenAI's gpt-image-2.
