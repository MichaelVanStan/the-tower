# The Tower

A pixel-art view of every coding agent you run in [Orca](https://github.com/stablyai/orca). Each project is a floor, and agents who need you line up in your penthouse, next to a board of what is important, upcoming and to read. Only have one project? Then each idea gets a room of its own.

![The tower at work: three agents finish, take the elevator and line up in the penthouse](docs/pictures/tower.gif)

Click someone to read what they did, answer, or type in their terminal. Orca stays the engine; this page reads its state and sends your replies.

![Opening a thread: make room for the terminal, press an answer to each question, add a few words, and send](docs/pictures/chat.gif)

Drag a free agent to a floor to hire them. Drop someone outside the building to take them off their project, and they parachute down and walk back in, free for new work.

<img src="docs/pictures/hire.gif" width="60%" alt="A free agent is dropped on a floor, gets a task and sits down at a new desk"> <img src="docs/pictures/parachute.gif" width="38%" alt="Someone is dropped outside, opens a parachute, lands and takes the elevator to the kitchen">

## Start the easy way

You don't need to know how to code. Copy this, paste it to the coding agent on your computer (Claude Code, Codex, Cursor or another), and answer what it asks:

```
Set up The Tower on this computer for me: https://github.com/MichaelVanStan/the-tower
Read https://raw.githubusercontent.com/MichaelVanStan/the-tower/main/SETUP.md first, and follow the part "For the agent".
I am not a programmer: do the technical steps yourself, use plain words, and ask me before you install anything.
```

It gets what is missing, adds your projects with the names and colors you like, and opens the tower. [SETUP.md](SETUP.md) is what it follows, and has more to ask for later, such as "Update the tower".

## Start by hand

You need [Node](https://nodejs.org) 20 or newer and Orca, open and running. Works on Windows; Mac and Linux are new and less tested.

Copy this page's address, or that of your own fork, and:

    git clone ADDRESS
    cd the-tower
    npm run open

This starts the tower out of sight and opens it in your browser. There is nothing to install first.

| Command | What it does |
|---|---|
| `npm run open` | Starts the tower if it is not running, and opens it |
| `npm run startup` | Does that each time you sign in, and opens Orca too. `npm run startup -- off` undoes it |
| `npm run stop`, `npm run restart` | Stops it, or starts it again after an update. Open pages carry on by themselves |
| `npm run check` | Says what is set up and what is not, and which name, color and furniture each project gets |
| `npm start` | Runs it in this terminal instead, and prints your private link |

To look around without Orca or agents, add `/?demo=1` to the address, or `/?demo=one` for a single project.

- **Sorting** what agents say uses Claude Haiku through your own Claude Code login. Without Claude Code, or with `"askClaude": false` in your settings, the tower only looks for a question at the end.
- **Voice** is optional: `npm run voice` sets it up on this computer. It needs Python 3.10 to 3.14 and downloads about 2 GB, or 3.5 GB with an NVIDIA card. Without a card, `VOICE_MODEL=small npm run voice` is faster but makes more mistakes; start the tower with the same `VOICE_MODEL`.
- **If Orca is not found**, set `ORCA_BIN` to where its command is. `"port"` in your settings changes the port, and `PORT` does so for one start. `CLAUDE_BIN` is the Claude command.

**Safety.** The tower can type into your agents, so it only answers this computer, and only a browser that has your key. `npm run open` lets your browser in; after that it remembers. For another browser, use the private link that `npm start` prints, and never share that link. To lock out every browser, run `npm run stop`, delete `private/key`, then run `npm run open`. Do not put the tower on a network or behind a tunnel. To sort a finished thread, its title, the last thing you asked and the agent's last message go to Claude. When you move an idea to a floor, its conversation goes too, for a summary. `"askClaude": false` in your settings turns both off. The tower sends nothing else anywhere.

## One project, or many

With several projects, each has a floor. With one, its floors are your threads and ideas: every workspace is a room, and so is every thread in the project's main folder. The room is named after the work, and you can give it your own name, color, furniture and logo. Start a new worker and a new room opens.

![One game, with a room for each idea](docs/pictures/one.png)

The tower picks this by itself. To look at one of several projects this way, choose it under **Show** in the side panel, or open `/?project=NAME`. A line there says when other projects need you. `"floors": "threads"` always gives every workspace a room, `"projects"` never does.

## Make it your own

1. Press **Fork** on GitHub, then clone your fork and start it as above.
2. Run `npm run guard` once. It keeps your private details out of your commits (see below).
3. Start in the page: the three dots on a sign change its name, color, furniture and logo. There are 25 rooms to choose from, from a garage to a greenhouse. **Look** in the panel turns the whole tower into a space station or a castle.

   <img src="docs/pictures/space.png" width="48%" alt="The tower as a space station"> <img src="docs/pictures/castle.png" width="48%" alt="The tower as a medieval castle">

4. Then `private/settings.json`, for everything under Settings. You can do all this without touching the code, so updates never clash with it.
5. To change the code: it is plain JavaScript with nothing to build. Files in `public/` show after a reload, the others after `npm run restart`. `npm test` checks your work; on Windows it needs Node 22 or newer.

| To change | Look in |
|---|---|
| Furniture sets, and which words in a name choose them | `public/themes.js` |
| The look of the whole tower | **Look** in the panel has a space station and a castle. A folder in `private/packs/` adds your own, see [docs/packs.md](docs/packs.md) |
| Shirt logos | `private/logos.json` for yours, `public/logos.js` for everyone's |
| People, furniture and rooms as pictures | `public/art/atlas.png`, and `atlas.json` for where each one is. They were cut from larger pictures, 24 MB in all, which are not in this repository. `tools/` can make new ones |
| What counts as urgent, to do or to read | `triage.mjs` |
| Who waits where | `public/where.js` |

To get later improvements, press **Sync fork** on GitHub, then `git pull` and `npm run restart`. `CHANGELOG.md` says what is new. Improvements of your own are welcome as a pull request.

## Your private area

Everything that is yours is in `private/`, which git ignores. It is made on first use, and never uploaded, so back it up yourself. `OFFICE_DATA` puts it somewhere else.

| File | What it holds |
|---|---|
| `settings.json` | Your settings. Only what differs from `office.config.json` |
| `logos.json` | Your own logos: `{ "name": [nine rows of nine characters] }`, in the letters `public/logos.js` explains |
| `rooms.json`, `spaces.json` | What floors and rooms look like, including changes made in the page. Wins over your settings |
| `floors.json` | The order of the floors, once you have moved one |
| `parked.json` | Your parking lot and reminders. What you tick off is kept for 30 days |
| `threads.json`, `hires.json`, `left.json`, `pictures/` | What each thread needs, who you hired, who you let go, pictures you pasted. Nothing deletes pictures for you |
| `*.damaged-…` | A file the tower could not read, set aside so it could start. Safe to delete once you miss nothing |
| `key` | Lets a browser open your tower. Treat it like a password |
| `startup.json`, `tower.log` | How it starts when you sign in, and what went wrong if it stopped |
| `words.txt` | Words that must never be shared, one per line: project names, your name, your email |

`npm run guard` turns on a check before each commit. It refuses private files, keys, and anything in `words.txt`.

## Use

| Key | In the tower | | Key | In a thread |
|---|---|---|---|---|
| N | Open the next thread that needs you | | R | Reply |
| O | Open the last thread again | | D, L, P | Done, later, or park |
| W | New worker | | T, B | Conversation or terminal, or both |
| A | Add a project | | F | Full screen |
| M | Manage workers | | Q | Your last message, in full |
| ` | Tell the tower what to do | | Esc | Back to the tower |
| ? | Every key and what it does | | | |

In a thread, tap ` to talk, and tap it again to stop. Ctrl+` tells the tower what to do from anywhere.

**Adding a project.** Press Add project (A) and choose its folder, or type a name to make a new one. The list starts where most of your projects are, with what you made today on top. Then say what the first worker should do, and the project has its floor. In an empty folder, leave the Git box on for code: each worker then gets a copy of their own. A folder that has files stays as it is; without Git, its workers share it. Projects you add in Orca show up here too, within a minute.

**Hiring and letting go.** Drag a free agent to a floor to hire them. Drag someone outside the building to take them off their project: their session closes, their desk goes, and they become a free agent in the kitchen. Drag them to the street door to let them go for good. Either way their workspace and files stay, and Undo brings a Claude conversation back.

**Typing.** Click the terminal to type in it; Escape still snaps back, and "Send Esc to agent" passes one on. Paste a picture, or press Alt+V (Option+V on a Mac), in a reply, a new worker's task or the terminal.

**Conversation and terminal.** The buttons at the top of a thread show the conversation, the terminal, or both. With both, drag the divider to give one of them more room, or drag it to an edge to hide that side. Double-click it for the usual split. All of it is remembered, and full screen remembers its own choice.

**What it needs from you** is listed above the reply box: each question, each thing only you can do, and optional offers, wherever they are in the message. Press an answer to put it in your reply, and press a question to see it marked in the message. A long answer ends with a few key points, "In short", right above that list. A thread opens there; scroll up for the whole answer. Claude Haiku picks these out a few seconds after an agent finishes, so check the message itself before a decision that matters.

**Parking lot.** For what you have read and will act on later, with no set time. Press P, and they go back to their desk with a "Parked" sign, while a van in their project's colors waits below the street. Next to each question or offer, Park keeps only that one. To park an idea of your own, press "Write down an idea" in the list, then "Park it". Click a van, or its line in the list, to go back to the thread or give the idea to a worker. A blue P over someone means something of theirs is parked. It stays until you answer it or press Done, also when the agent moves on or is let go. Use Later (L) instead when you want it back at a set time.

**Telling the tower what to do.** Tap ` with nothing open, or press Ctrl+` anywhere, then say it or type it: "next", "done", "later, tomorrow at 9", "park it", "open Pizza Corner", "new worker for Pizza Corner to fix the menu", "read it to me", "undo". It has to be the whole sentence, and it says so when it did not understand. At the end of a spoken reply, put "Tower" first: "Use the quick one. Tower, send it." Say "help" for more. Talking needs `npm run voice`; typing does not.

**Reminders.** Type or say "Remind me Monday to check the draft" in a reply or in the card for a new worker. Send turns into "Remind me", and the agent gets nothing. It waits in Upcoming and goes on top of Important when its time comes. Later (L) also takes a time of your own: "Monday 3 pm, to check the draft". When an answer names a time, like "the import runs tonight at 9", the thread offers to come back just after it.

**Alerts** come from your computer when someone starts to need you while you look at something else. Press Alerts in the panel, choose what you want to hear about, and allow it in the browser. There is never more than one at a time. The tower has to be open in a tab, which can be in the background.

**Your last message** stays at the top of every thread you open, above the conversation and the terminal. A short one, like "yes", also shows what it was an answer to. Open it for the whole message and what you said before it. For Claude it comes from Claude Code's own history on this computer; for other agents, Orca keeps only the start of it.

**Ideas** need no project. Click a free agent in the kitchen, say what the idea is, and they sit down at a table and start. All ideas share one folder, `~/kitchen-ideas`, which is made and added to Orca the first time. If Claude does not trust that folder yet, it asks once, in the first idea's terminal.

**When an idea turns into work,** press "Move to a floor" in its thread, or drag its person to a floor. An agent can't change project, so a new worker starts there and takes over. They get what you want done, a summary by Claude Haiku, the whole conversation as a file, and the places of the idea's files, which stay where they are. The idea's thread closes once the new worker has started, and you can bring it back.

**Who is where.** The penthouse has everyone who needs you, for as long as it takes. Desks have whoever is working, or has something for you to read. Whoever has had nothing open for an hour falls asleep there, with their conversation kept: send a message to wake them, clear them when you are done with it, or let them go. Someone awake at a quiet desk has no conversation and is ready for new work. The kitchen, on the ground floor, has everyone without a project: ideas and loose threads at the tables, and free agents to click for an idea or drag to a floor.

**A fresh start, same person.** Press Clear in a thread, or send `/clear`, to end the conversation. They stay at their desk, and the window stays open for your next message. Undo brings a Claude conversation back.

**A newer model, same person.** A Claude Code that is already running keeps to the models it came with, and Clear does not change that. When a newer one is out, the panel says how many workers are behind, and **Update** starts them again on it, with their conversation and at the same desk. One thread has the same button at the top. Whoever is busy keeps going, and you can update them when they are done. The next message after an update reads the whole conversation again, so for a long one it uses more of your limit than usual. Works for Claude in a terminal, not for Codex or for chats in Orca.

**Floors** are automatic. A project Orca knows gets a floor when its first thread starts, with a name, color and furniture picked from its name. Change them with the three dots on its sign, or the Floors button. Drag a floor up or down to put what matters most on top, and it stays there. Two small projects next to each other share a floor; between bigger ones, a small project has the floor to itself. A floor where nothing is going on folds to a strip; click it to open or fold it. When the tower is taller than the window, the penthouse stays in view.

## Settings

`office.config.json` holds the defaults. Put what you want to change in `private/settings.json`; it applies within seconds.

    {
      "animations": "always",
      "kitchen": { "projects": ["scratchpad"] },
      "rooms": { "my-project": { "label": "My Project", "color": "#2f9e63", "theme": "lab", "star": true } }
    }

- `look`: the folder name of a look for the whole tower, see [docs/packs.md](docs/packs.md). The choice in the panel wins.
- `animations`: `system` (follow the computer's own setting), `always` or `never`. `foldQuietFloors`: `false` keeps every floor open.
- `floors`: `auto`, `projects` or `threads`, as explained above. `openOrca`: `false` leaves Orca closed when the tower starts with your computer. `port`: where the tower is, 4317 unless you change it; stop the tower first. `askClaude`: `false` sends nothing to Claude.
- `sleepAfterHours`: how long someone with nothing open stays awake at their desk, 1 unless you change it.
- `packAwayAfterDays`, and `packAwayOpenAfterDays` for something unread, set aside or parked: hide a thread after so many quiet days. Both are 0, which is never: everyone stays in view until you clear them or let them go. Someone who needs you is never hidden. `ownFloorFromThreads`: how many desks make a floor of its own.
- `afterReply`: `close`, `next` or `stay`. The choice in the window wins. `alerts`: `need` (everyone who needs you, and reminders), `now` (only what can't wait), `all` (also what is there to read) or `off`. Each browser asks before the first one, and the choice in the page wins. `bench`: the free agents the kitchen always has, a list of `claude`, `codex` or `cursor`. `later` and `quickReplies`: the choices offered.
- `kitchen.projects`: projects for loose threads, which get no floor. `kitchen.ideas`: the folder for ideas, `~/kitchen-ideas` unless you choose another.
- `rooms`, per project: `label`, `short` (for tight spots), `color`, `logo` (a name from `public/logos.js` or your `logos.json`; without one it is the first letter), `theme` (a furniture set from `public/themes.js`) or your own `floor` and `wall` lists, `star` (goes first), `keep` (never packed away, if you turned that on).

Floor furniture: labbench, cabinet, microscope, press, papers, vault, piggy, coins, cessna, toolcart, windsock, oven, boxes, cafe, house, salesign, bull, bell, riser, bulb, beanbag, telescope, robot, servers, arcade, sofa, plant, records, monstera, bookcase, globe, armchair, exambed, medcart, skeleton, schooldesk, lockers, easel, seedlings, tomatoes, sunflower, car, workbench, tires, register, goods, clothesrack, dumbbells, punchbag, bike, moviecamera, directorchair, spotlight, scales, gavel, filing, forklift, pallet, conveyor, rocket, hologram, spacesuit, throne, chest, armor, beachchair, palm, surfboards.
Wall: atom, map, moneytree, clocks, planesign, pizzasign, blueprint, keys, screens, corkboard, neon, painting, heartbeat, chalkboard, potshelf, pegboard, shopsign, stopwatch, clapper, diploma, trucksign, porthole, shield, lifebuoy.

## Files

- `server.mjs`: the bridge between Orca and the page. `orca.mjs` finds Orca's command, `line.mjs` and `line-end.mjs` keep it loaded, so that an answer takes milliseconds and not a second or more, `private.mjs` reads your settings, `saved.mjs` keeps the other files in your private area.
- `launch.mjs`: starts, stops and opens the tower, and starts it when you sign in. `lock.mjs`: the key.
- `threads.mjs`, `triage.mjs`: what each thread needs, its questions and key points, and what you did about it.
- `lot.mjs`, `public/lot.js`: the parking lot and reminders, on disk and what goes in and out of them.
- `hires.mjs`, `leaving.mjs`: start a worker, clear a thread, let someone go, bring either back, and start someone again on a newer model. Conversations are found in Claude Code's own files. `models.mjs`: which model each worker is on, and whether a newer one is out.
- `rooms.mjs`: gives new projects their look, once, and keeps your changes. `packs.mjs`: finds the looks for the whole tower, and `public/pack.js` puts one on. `projects.mjs`: the folders you choose a new project from. `ideas.mjs`: the folder for ideas. `moving.mjs`: what a new worker gets when an idea moves to a floor.
- `asked.mjs`: what you last said in a thread, and what it was an answer to. `pictures.mjs`: keeps the pictures you paste, and opens them again.
- `public/`: `where.js` decides where each person waits, `one.js` turns one project's threads into rooms, `floors.js` puts the floors in order, `bench.js` keeps the free agents, `pick.js` puts the answers you press in your reply, `pictures.js` finds the pictures in your messages, `links.js` the web addresses, `md.js` lays out an answer with its tables and lists, `when.js` understands "Monday 3 pm", `alerts.js` decides what to alert you about, `spoken.js` knows the commands you can say, `tower.js` draws the building, `app.js` runs the side panel, `lift.js` decides where the elevator goes, `office.js` holds the sprites and dragging, `themes.js` the furniture sets, `logos.js` the shirt emblems, `demo.js` the demo.
- `voice/`: speech to text on this computer.
- `tools/`: makes art with OpenAI, using your key from `private/.env` or `OPENAI_API_KEY`, with a hard $5 cap. The large pictures go in `art/`, which git ignores, and `python tools/slice.py` turns them into sprites (needs numpy, scipy and Pillow). `node tools/film.mjs` films the demo again for the moving pictures above, after a change to how things look (needs Chrome and ffmpeg).
- `SETUP.md`: how an agent sets the tower up for someone. `AGENTS.md`: what an agent should know before it changes something here.
- `npm test` runs the tests against a stand-in for Orca, so it never touches your agents.

## Why it works this way

`docs/PRD.md` explains how it decides what comes first, and what is planned.

It started as three pictures of what an office for agents could look like: a floor plan, a tower and a call center. The tower won. `/concepts.html` says what each was good and weak at.

<img src="public/art/concepts/a-floorplan.png" width="32%" alt="An office floor seen from above, with a bay for each project"> <img src="public/art/concepts/b-building.png" width="32%" alt="A tower cut open, with a floor for each project"> <img src="public/art/concepts/c-callcenter.png" width="32%" alt="A control room with a wall of screens">

## License

MIT. The pixel font is VT323, under the Open Font License in `public/fonts/OFL.txt`. The art was made with OpenAI's gpt-image-2.
