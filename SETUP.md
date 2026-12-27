# Set up The Tower with your agent

You don't need to know how to code. Your agent does the work, asks you a few questions, and opens the tower when it is done.

## For you

You need a coding agent that runs on your computer, such as Claude Code, Codex or Cursor. A chat in the browser can't do this, because it can't reach your computer.

Copy this, paste it to your agent, and answer what it asks:

```
Set up The Tower on this computer for me: https://github.com/MichaelVanStan/the-tower
Read https://raw.githubusercontent.com/MichaelVanStan/the-tower/main/SETUP.md first, and follow the part "For the agent".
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
- `node launch.mjs check`, in the tower's folder, says what is set up and what is not. It changes nothing, so run it whenever you want to be sure. Lines that start with LOOK need something from you.
- Check each step by its result before the next one. If a step fails twice, stop, say what happened in plain words, and suggest what to do.

### 1. See what is there

| Needed | Check | If it is missing: Windows | Mac | Linux |
|---|---|---|---|---|
| Node 20 or newer | `node --version` | `winget install -e --id OpenJS.NodeJS.LTS` | `brew install node`, or nodejs.org | Their package manager if it has 20 or newer, or nodejs.org |
| Git | `git --version` | `winget install -e --id Git.Git` | `xcode-select --install` | Their package manager |
| Orca | See below | `winget install -e --id StablyAI.Orca` | `brew install --cask stablyai/orca/orca` | From orca.dev/download |

- Orca can also be downloaded from https://orca.dev/download on every system. On a Mac, use the full name above: plain `orca` in Homebrew is another program.
- A terminal that was open before an install does not see the new command. Use its full path, or a new terminal.
- They also need an agent that Orca can start, such as Claude Code. You may be one yourself. Later, `node launch.mjs check` says which ones Orca found.
- Is there a tower already? Look for a folder `the-tower` in their home folder, and for a page titled "The Tower" at `http://localhost:4317`. If the folder is there, go on with that one. If only the page is, ask whether they set it up before. If so, find its folder with them and use it. If it isn't theirs, leave it alone and give the new one another port in step 3.

Orca's command is often not on the PATH. Look here before you decide Orca is missing:

- Windows: `%LOCALAPPDATA%\Programs\orca\resources\bin\orca.exe`
- Mac: `/Applications/Orca.app/Contents/Resources/bin/orca`
- Linux: `orca-ide`, in `/usr/bin` or `~/.local/bin`. Plain `orca` there is usually a screen reader. With the AppImage, they first turn the command on in Orca, under Settings, General, Orca CLI.

Below, `orca` means the one you found. If it is somewhere else, set `ORCA_BIN` to its full path for every tower command.

### 2. Open Orca

Run `orca status --json`. Under `result`, if `app.running` is not `true`, run `orca open` and look again. Go on when `runtime.reachable` is `true` too. The rest of that answer doesn't matter.

The first time, Orca asks for access to their home folder and offers to take over their agent settings. Only they can click that, so say what to expect and wait.

### 3. Get the tower and start it

Put it in their home folder. Avoid folders that OneDrive, iCloud or Dropbox copies, because `private/` will hold a key.

    git clone https://github.com/MichaelVanStan/the-tower ~/the-tower
    cd ~/the-tower

If they gave you the address of their own copy, clone that instead. If the folder is already there, this is an update or a second try: keep it, and see "Later" below.

**Don't start it yet.** First tell them this and wait for their answer:

> If you have Claude Code, the tower uses it to sort what your agents say. For that, a thread's title, the last thing you asked and the agent's last message go to Claude, through your own login and within its limits. When you move an idea to a project, its conversation goes too, for a summary. The tower itself sends nothing else anywhere. Is that all right?

If not, make the folder `private` and in it the file `settings.json` with `{ "askClaude": false }`. The tower then sorts by a simple rule: whether a message ends with a question. Then start it:

    node launch.mjs

It worked when `node launch.mjs` ends with `The tower is open at http://localhost:4317`. Their browser opens it, and it keeps running after you are done.

- **Your commands run in a sandbox:** the tower has to keep running afterwards and reach Orca, so ask to run this one outside it.
- **"Something else is using port 4317":** if it is not a tower of theirs, add `"port": 4318` to `private/settings.json` and start again. It is remembered. To change the port of a tower that runs, stop it first.
- **PowerShell refuses `npm`:** use `node launch.mjs` with `stop`, `restart` or `startup` instead of `npm run ...`. It is the same thing.

### 4. Ask what they want

`node launch.mjs check` lists the projects Orca knows, and the sign, color and furniture the tower picked for each. Just after the first start that takes a few seconds, so run it again if it says so. Use those as your suggestions. Ask everything in one message, so that "yes to all" is a good answer:

1. **Projects.** Which ones do they work on? Suggest what Orca already has, and ask for the folder of any that is missing. One project is fine too: the tower then shows a room for each idea in it, instead of a floor for each project.
2. **Looks.** Do they want another name, color or furniture for a project? Which one comes first? Name a few kinds of furniture that fit their work, from `public/themes.js`. With many projects, ask only about the two or three they use most. The whole tower can also look different: the folders in `public/packs/` are the choices beside the original.
3. **Starting by itself.** Should the tower open when they sign in to the computer? Orca opens too.
4. **Talking instead of typing.** This is optional. It downloads about 2 GB, or 3.5 GB with an NVIDIA card, and needs Python 3.10 to 3.14. Suggest no, unless they like to dictate.

### 5. Make it theirs

Add each project they said yes to: `orca repo add --path FULL_PATH --json`. For a folder without git, add `--kind folder`.

Then write `private/settings.json`, with only what they chose. If the file is there, keep what is in it and add to it.

    {
      "rooms": {
        "corner-bakery": { "label": "Corner Bakery", "color": "#c2413b", "theme": "restaurant", "logo": "pizza", "star": true }
      }
    }

- The name of each room, here `corner-bakery`, is the project's name in Orca, exactly as `node launch.mjs check` shows it.
- `theme` is the furniture: a name from `public/themes.js`, written as `check` shows it, such as `lab`. Without one, the tower picks it from the project's name. `logo` is a name from `public/logos.js`. `star` puts a project first.
- Dark or strong colors work best, because the text on them is white: red `#8b2e2a`, orange `#c2571f`, green `#2f9e63`, teal `#1f9fb5`, blue `#2f7fd6`, purple `#8b5cf6`, pink `#d0528f`, gray `#64748b`. Choose one that no other project has.
- A look for the whole tower goes at the top, beside `"rooms"`: `"look": "FOLDER"`, with the name of its folder in `public/packs/`. They can also switch it in the page, under **Look**.
- "Settings" in `README.md` has everything else, such as `animations`, `quickReplies` and `afterReply`. Offer these only if they ask.
- List only the projects they want to change, and give each its `label`, `color` and `theme`, also the ones that stay as they are. For a project you list, what you leave out becomes plain instead of what the tower picked.
- Your settings win over what the tower picked by itself. What the person changes in the page, with the three dots on a sign, wins over both.

Run `node launch.mjs check` again. It shows each project as it looks now, and says which name, color or furniture it does not know. The page follows within seconds.

### 6. What they said yes to

- Start at sign-in: `node launch.mjs startup`. It says "The tower will start and open each time you sign in", and which file it made. `node launch.mjs startup off` undoes it.
- Voice: `node voice/setup.mjs`. It can take a while, and ends with "Voice is ready". Reload the page afterwards.

### 7. Show them around

Ask what they see. It should be the tower, with a floor for each project where an agent is working. With no agents yet, it says "No agents yet". If it says "Can’t reach Orca", go back to step 2.

Then tell them, in your own words and no longer than this:

- Press A to add another project, W to start a worker on one, and N to open the next one who needs you. Press ? for every key.
- People who need you wait in the penthouse, at the top.
- The three dots on a sign change its name, color, furniture and logo.
- How to open it again: by itself at sign-in, or by asking you, or with `node launch.mjs` in its folder. Say where that folder is.
- What you installed, and what you skipped.

### Later

- **Update:** in the tower's folder, `git pull --ff-only`, then `node launch.mjs restart`. Tell them what is new, from `CHANGELOG.md`. If git refuses because files were changed, don't throw the changes away: show them and ask.
- **Open, restart or stop it:** `node launch.mjs`, `node launch.mjs restart`, `node launch.mjs stop`.
- **It does not open:** `node launch.mjs check` says what is wrong. If not, look at the end of `private/tower.log`. When that is empty, nothing went wrong in the tower itself, so look at Orca and the browser.
- **A look of their own** for the whole tower, with their own pictures and colors: `docs/packs.md`.
- **Changing how it works:** see `AGENTS.md`.
- **Remove it:** `node launch.mjs startup off`, then `node launch.mjs stop`. Then say that `private/` holds their settings, parked ideas and pasted pictures, and ask before you delete the folder. Orca, their projects and their agents stay.
