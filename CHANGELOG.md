# What is new

## Next

- Drag a floor up or down to put it where you want it, by its sign or its wall. It stays there, whatever its size, and Undo puts it back. New projects come in below.
- Much quicker: opening a conversation, reading and typing in the terminal, sending a reply and seeing what changed no longer wait for Orca's command to start each time. The tower keeps it loaded, and starts it anew only if that does not work. It also draws less while everyone sits still.
- **Update**: when a newer model is out, workers who are still on an older one can move to it with one press, all together or one by one. They keep their desk, their face and their conversation, so you no longer have to let them go and start again. A thread also says which model it is on.
- **Add project** (A): choose a folder in the tower, or make a new one, and go straight on to its first worker. You no longer need Orca for that. An empty folder can get Git, so each worker has a copy of their own. It is also at the end of the project list for a new worker, and for an idea that moves to a floor.
- Set up by your own agent: copy the text in the README, paste it, and answer a few questions. `SETUP.md` is what the agent follows.
- `npm run check` says what is set up and what is not. The port is a setting, and `"askClaude": false` stops the tower from sending anything to Claude.
- Whoever has nothing open now sleeps at their own desk, snoring, until you send something, clear them or let them go. The staff room is gone, and so is its limit of six: after that people went home, and their threads were easy to forget. The kitchen is the ground floor now. `sleepAfterHours` is 1 instead of 12; `staffRoomAfterHours` and `staffRoomHolds` no longer do anything.
- Everyone stays in view until you clear them or let them go. Threads are no longer hidden after 3 quiet days; set `packAwayAfterDays` and `packAwayOpenAfterDays` if you want that back.
- Busy desks are by the elevator. Whoever falls asleep moves behind those who are awake, and the longest asleep are at the far end.
- Point at someone in the tower to see what they are doing right now, or what they need from you: each question with its answers, also the one on the screen of an agent that stopped halfway.
- What someone is busy with is now a word or two: Coding, Testing, Reading, Searching, Using Git. The command they run is no longer shown, and the panel no longer says "Using Bash".
- Your own words no longer show the tags Claude Code puts around what you paste, or half the name of a picture.
- Looks for the whole tower. Choose **Look** in the panel: a space station, a medieval castle, or the original. Add your own as a folder with pictures and colors; `docs/packs.md` says how.
- Twelve more rooms for a floor: clinic, classroom, greenhouse, garage, shop, gym, film set, law office, warehouse, space mission, castle and beach. You now choose a room by its picture. Floors you already have keep theirs.
- One **Clear**: it ends the conversation and leaves the person at their desk, with the window open for your next message. "New thread" did nearly the same, so that button is gone. Say "clear" or "new thread" to the tower for it.
- A microphone on every button you can talk to, and a bell on Alerts, crossed out while they are off.
- Web addresses in the conversation are links. They open in a new tab.
- "In short" is now at the end of an answer, right above what you can answer, and a thread opens there. Scroll up for the full message.
- A finished report says "Check" and waits for your feedback: it stays flagged after you open it, until you reply or press Done. Whoever can take new work says "Ready", and a thread with nothing open says "Quiet".
- Clear shows at once that it is busy, waits for a background job to finish, and does nothing if the conversation has changed in the meantime.
- Press a suggested reply, such as "yes, do it", and it is sent. If you have written something, it is added to that instead, and you send it.
- Answers in the conversation look the way the agent meant them: tables also right below a line of text, lists inside lists, code inside a list, *leaning* words, and tables drawn with characters.
- A cleared worker no longer shows "Your last message" from the thread you had open before.

## 1.0.0

The first version meant for everyone.

- Every project is a floor, and agents who need you line up in the penthouse. With one project, every thread gets a room.
- Read, answer and type in the terminal from one window, with the conversation and the terminal side by side in any split.
- What an agent wants from you, picked out of its message, with answers to press.
- Done, later, or parked. Ideas without a project, which can move to a floor when they turn into work.
- Reminders in your own words, dates found in answers, and alerts from your computer when someone needs you.
- Hire, clear and let go, all with a way back. Start a new thread at the same desk.
- Tell the tower what to do, by voice or by typing. Speech becomes text on your own computer.
- A list of every key: press ?.
