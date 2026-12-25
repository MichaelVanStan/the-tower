# Set up The Tower with your agent

You don't need to know how to code. Your agent does the work, asks you a few questions, and opens the tower when it is done.

## For you

You need a coding agent that runs on your computer, such as Claude Code, Codex or Cursor. A chat in the browser can't do this, because it can't reach your computer.

Copy this and paste it to your agent. Where it says so, put the address of the tower's page on GitHub, from the top of your browser. Then answer what it asks:

```
Set up The Tower on this computer for me. It is at: PASTE THE ADDRESS HERE
Read the file SETUP.md there first, and follow the part "For the agent".
I am not a programmer: do the technical steps yourself, use plain words, and ask me before you install anything.
```

It asks before it installs anything, and everything it sets for you can be changed later. If it stops halfway, paste the same text again: it carries on where it was.

Later, open your agent in the `the-tower` folder and ask for what you want:

- "Update the tower."
- "Give my bakery project a pizza oven and make it red."
- "Stop starting the tower when I sign in."
- "The tower doesn't open. Find out why and fix it."
- "Remove the tower from this computer."

---

## For the agent

You are setting up The Tower for someone who may never have used a terminal. It is a web page on their own computer that shows the coding agents they run in [Orca](https://github.com/stablyai/orca) as people in an office. It is plain Node with nothing to build and no packages to install.

### Rules

- Do the technical work yourself. Tell them in one plain sentence what you are about to do, and what they will see.
- Ask before you install a program, before you add a project to Orca, and before anything starts by itself at sign-in.
- Look first. If something is already there, keep it. Never delete or overwrite a file of theirs.
- Their choices go in `private/` inside the tower's folder, which git ignores. Don't change any other file to customize it, or updates will clash.
- `private/key` and the link that `npm start` prints open the tower to whoever has them. Don't print them, repeat them or put them in a file. `node launch.mjs` lets the browser in without showing either.
- Don't put the tower on a network, behind a tunnel or on a server. It can type into their agents.
- Check each step by its result before the next one. If a step fails twice, stop, say what happened in plain words, and suggest what to do.

### 1. See what is there

| Needed | Check | If it is missing: Windows | Mac | Linux |
|---|---|---|---|---|
| Node 20 or newer | `node --version` | `winget install -e --id OpenJS.NodeJS.LTS` | `brew install node`, or nodejs.org | Their package manager if it has 20 or newer, or nodejs.org |
| Git | `git --version` | `winget install -e --id Git.Git` | `xcode-select --install` | Their package manager |
| Orca | See below | `winget install -e --id StablyAI.Orca` | `brew install --cask stablyai/orca/orca` | From orca.dev/download |

- Orca can also be downloaded from https://orca.dev/download on every system. On a Mac, use the full name above: plain `orca` in Homebrew is another program.
- A terminal that was open before an install does not see the new command. Use its full path, or a new terminal.
- They also need an agent that Orca can start, such as Claude Code. You may be one yourself.

Orca's command is often not on the PATH. Look here before you decide Orca is missing:

- Windows: `%LOCALAPPDATA%\Programs\orca\resources\bin\orca.exe`
- Mac: `/Applications/Orca.app/Contents/Resources/bin/orca`
- Linux: `orca-ide`, in `/usr/bin` or `~/.local/bin`. Plain `orca` there is usually a screen reader. With the AppImage, they first turn the command on in Orca, under Settings, General, Orca CLI.

Below, `orca` means the one you found. If it is somewhere else, set `ORCA_BIN` to its full path for every tower command.

### 2. Open Orca

Run `orca open`, then `orca status --json`. Go on when `app.running` and `runtime.reachable` are both `true`.

The first time, Orca asks for access to their home folder and offers to take over their agent settings. Only they can click that, so say what to expect and wait.

### 3. Get the tower and start it

Put it in their home folder. Avoid folders that OneDrive, iCloud or Dropbox copies, because `private/` holds a key.

    git clone ADDRESS ~/the-tower
    cd ~/the-tower
    node launch.mjs

ADDRESS is the one they gave you, up to and including the project's name. If they gave none, ask for it: don't search for it, because a copy by someone else may not be the same. If the folder is already there, this is an update or a second try: keep it, and see "Later" below.

It worked when the last line is `The tower is open at http://localhost:4317`. Their browser opens it, and it keeps running after you are done.

- **Your commands run in a sandbox:** the tower has to keep running afterwards and reach Orca, so ask to run this one outside it.
- **"Something else is using port 4317":** choose another, such as `PORT=4318`, and set it for every tower command, also in step 6.
- **PowerShell refuses `npm`:** use `node launch.mjs` with `stop`, `restart` or `startup` instead of `npm run ...`. It is the same thing.

### 4. Ask what they want

First see what you can find out yourself: `orca repo list --json` for the projects Orca knows, and `orca agent installed --json` for their agents. Then ask everything in one message, with your suggestion for each, so that "yes to all" is a good answer:

1. **Projects.** Which ones do they work on, and in which folders? Suggest what Orca already has. One project is fine: then each idea gets a room instead of each project a floor.
2. **Names and colors.** What should each sign say, and in which color? Which project comes first?
3. **Starting by itself.** Should the tower open when they sign in to the computer? Orca opens too.
4. **Talking instead of typing.** This is optional. It downloads about 2 GB, or 3.5 GB with an NVIDIA card, and needs Python 3.10 to 3.14. Suggest no, unless they like to dictate.

Also tell them this, so they can object: if Claude Code is installed, the tower uses it to sort finished threads. For that, a thread's title, the last thing they asked and the agent's last message go to Claude, through their own login and within its limits. The tower sends nothing else anywhere.

### 5. Make it theirs

Add each project they said yes to: `orca repo add --path FULL_PATH --json`. For a folder without git, add `--kind folder`.

Then write `private/settings.json`, with only what they chose. If the file is there, keep what is in it and add to it.

    {
      "rooms": {
        "corner-bakery": { "label": "Corner Bakery", "color": "#c2413b", "theme": "restaurant", "logo": "pizza", "star": true }
      }
    }

- The name of each room, here `corner-bakery`, is the project's `displayName` in `orca repo list --json`, exactly.
- `theme` is the furniture: a name from `public/themes.js`. Without one, the tower picks it from the project's name. `logo` is a name from `public/logos.js`. `star` puts a project first.
- Dark or strong colors work best, because the text on them is white.
- "Settings" in `README.md` has everything else, such as `animations`, `quickReplies` and `afterReply`. Offer these only if they ask.
- What they change in the page is kept in `private/rooms.json` and wins over this file.

Check that the file is valid: `node -e "JSON.parse(require('fs').readFileSync('private/settings.json','utf8'))"` prints nothing. The page shows the change within seconds, and says so if there is a mistake.

### 6. What they said yes to

- Start at sign-in: `node launch.mjs startup`. `node launch.mjs startup off` undoes it.
- Voice: `node voice/setup.mjs`. It can take a while. Reload the page afterwards.

### 7. Show them around

Ask what they see. It should be the tower, with a floor for each project where an agent is working. With no agents yet, it says "No agents yet". If it says "Can’t reach Orca", go back to step 2.

Then tell them, in your own words and no longer than this:

- Press W to start a worker on a project, and N to open the next one who needs you. Press ? for every key.
- People who need you wait in the penthouse, at the top.
- The three dots on a sign change its name, color, furniture and logo.
- How to open it again: by itself at sign-in, or by asking you, or with `node launch.mjs` in its folder. Say where that folder is.
- What you installed, and what you skipped.

### Later

- **Update:** in the tower's folder, `git pull --ff-only`, then `node launch.mjs restart`. Tell them what is new, from `CHANGELOG.md`. If git refuses because files were changed, don't throw the changes away: show them and ask.
- **It does not open:** `node launch.mjs` says why. If not, the end of `private/tower.log` does.
- **A look of their own** for the whole tower, with their own pictures and colors: `docs/packs.md`.
- **Changing how it works:** see `AGENTS.md`.
- **Remove it:** `node launch.mjs startup off`, then `node launch.mjs stop`. Then say that `private/` holds their settings, parked ideas and pasted pictures, and ask before you delete the folder. Orca, their projects and their agents stay.
