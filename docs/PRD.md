# The Tower: what it should do for you

Combined business and product requirements. Sections marked **Built** can be tried now; the rest is proposed.

## The problem

You run many threads across many projects. When one stops, nothing tells you whether it needs a decision, needs you to do something, or is simply finished, so you have to open each one to find out.

Two things shape the design. Most finished threads need nothing from you, so they should not compete for attention. And looking for a question mark misses most of the ones that do need you: agents more often end with something for you to do than with a question.

## Goals

1. At a glance, know how many threads need you and which one to open first.
2. Never reopen a thread just to check whether you have read it.
3. Nothing you put off gets lost.
4. Quiet projects take no space, and come back by themselves.

Not goals: replacing Orca, running agents without you, or scoring how productive you are.

**How we will know it works** (targets are proposals)

- Threads that need you: typical wait under 4 minutes, and none unopened for more than an hour while you are at the desk.
- You move fewer than 1 in 20 threads to a different pile.
- You open the tower first, not Orca's thread list.

## What each thread needs. **Built**

When an agent finishes, Claude Haiku reads its last message and puts it in one pile, with a one-line headline, a reminder of what the thread is about, and up to three suggested replies. Press one and it is sent; if you have written something, it is added to that instead. A second look lists its questions and key points (see Handling a run of threads). It takes about 7 seconds instead of 3, so the pile does not wait for it.

| Pile | Meaning | Where the agent goes |
|---|---|---|
| Needs input | Paused mid-task until you answer | Penthouse |
| Failed | Stopped on an error and could not answer, such as a model it may not use. The reason is shown | Penthouse |
| Needs an answer | Cannot continue until you choose or approve | Penthouse |
| To do | You must do something: sign in, send, test, pay | Penthouse |
| Needs feedback | Finished, waiting for your feedback | Stays at the desk with a "Check" sign |
| Nothing needed | Finished, routine | Stays at the desk and settles by itself |

**"Working" means working.** Orca keeps calling an agent "working" while a background job of its is still running, even when the agent itself stopped days ago. The tower goes by the agent's own turn: once that ends, its last message is sorted like any other. If it needs nothing, it is listed under "Only a background job running".

People hold up a word (Input, Answer, To do, Read), not a symbol. A red dot means you have not opened the thread. It says nothing about importance: that is the word and its color. Each person wears their project's emblem, and the line has project names under it.

If a thread is in the wrong pile, one click moves it. Each correction is saved, so the sorting can be tuned to you later.

Borderline messages can land differently from one run to the next, so your corrections matter.

## The priority board. **Built**

The side panel and the board on the penthouse wall show the same thing in the same order. Every thread looks the same: the project first, then what the thread is about, then what it wants from you.

| Section | What is in it |
|---|---|
| Important | Reminders whose time has come, then agents that can't go on without you, and anything time-sensitive |
| Upcoming | Your own to-dos, then threads you set aside and reminders, with the time they come back |
| Needs feedback | Finished, waiting for your reply or Done |
| Parking lot | What you will act on later, with no set time. In the panel and below the street, not on the board |
| Working now | Running at this moment |

Within Important and Upcoming, fixed rules decide the order: time-sensitive first; then today's before anything open for more than a day, so old items don't bury new ones; then needs input and failed, needs an answer, to do; then starred projects; then whichever has waited longest. N opens the first one.

On the wall, each note is one thread, shown by its project's emblem. A red dot means you have not opened it. Click a note to open it. A clock is a reminder.

What a thread wants is shown on the board and inside that thread's own window, never in another thread's window.

## Read is not done. **Built**

These are two separate marks:

- **Read.** "New" and bold text mean you have not opened it. Tags look the same either way. Opening it in Orca counts too. "Mark not opened" puts it back.
- **Done.** A decision, to-do or report stays in line after you read it, until you reply, press Done, set it aside or park it. Opening a report marks it read, but it stays flagged for feedback until you act on it.

## Follow-ups. **Built**

**Later.** In an hour, tonight, tomorrow, or a time you type ("Monday 3 pm, to check the draft"). It works on any finished thread, including reports. When the time comes, the agent goes back up to the penthouse and the thread moves to Important, with your reason if you gave one. Done can be undone.

**Dates found for you.** "The import runs tonight at 9" adds a button to the thread: come back at 9:15. It is only a suggestion, shown with the words it comes from. A time that is vague, over, or not in the message is left out.

**Reminders.** "Remind me Monday to check the draft", typed or spoken.

- **In a reply:** a finished thread is set aside until then. If the agent is still working, the reminder waits beside the thread. The agent gets nothing, and the button says "Remind me" instead of "Send" so you can see that. One click sends the words to the agent after all.
- **In the card for a new worker:** nobody starts. The reminder stands by itself, or belongs to the project you picked.
- **Where it is.** Upcoming until its time, then on top of Important, with a small clock on the wall board. Done ticks it off; Tomorrow asks again at 9.
- **Nothing gets lost.** If the agent says something new or is let go before the time, your reason stays as a reminder.
- **Limit:** once only. "Every Monday" is not understood, and the button stays "Send".

**The parking lot. Built.** Later needs a time. Often there is none: you have read it, and will act on it some day. Park is for that.

- **Park a thread (P).** They go back to their desk with a "Parked" sign, and the thread leaves the line. It never comes back up by itself. Their floor may fold after an hour, and the P stays with them.
- **Park one thing.** Agents often end with "want me to also…?". Park next to a question, a to-do or an offer keeps only that one, and the thread stays where it is.
- **Park an idea** of your own, from the card for a new worker. Nobody starts until you open it and press Start work.
- **Where it is.** A list in the panel, and a van for each in a lot below the street, oldest first in both. An empty lot stays in view and says how to use it.
- **Nothing gets lost.** What you parked is kept apart from the thread, so it stays when the agent says something new, is cleared or is let go. If the thread is gone, someone new can take it on.
- **It leaves the lot** when you answer it, press Done or set a time for it. Done can be undone.

## Alerts. **Built**

A message from your computer when someone starts to need you while you are looking at something else. Off until you press Alerts in the panel, because the browser has to ask you first.

- **What is told.** You choose: everyone who needs you and reminders (the default), only what can't wait, also when a report needs your feedback, or nothing. With or without a sound. Do Not Disturb on your computer holds them back.
- **Never a pile.** One alert at a time. If more comes in before you look, it becomes "3 things need you". It goes away when you come back to the tower or the thread is handled.
- **Never old news.** What was there when the page opened, and what you saw in the tower, is not told. While you look at the tower, nothing pops up.
- **Every project counts,** also when the tower shows only one. A click opens the thread.
- **Limit:** the tower has to be open in a browser tab. Alerts on your phone are not possible yet.

## Floors, lights and hiding. **Built**

- Three or more threads get their own floor. Smaller projects share one, two to a floor.
- Lights go off when nobody on that floor is working and nothing there needs you.
- Every thread stays in view until you let it go, however long it is quiet. Hiding the old ones made it easy to forget them; a floor of sleepers asks for a decision.
- If you would rather have them out of sight, `packAwayAfterDays` hides quiet threads after so many days, and their floor when it is empty. `packAwayOpenAfterDays` does that for what is unread, set aside or parked; the parking lot still lists it. Someone who needs you is never packed away: they stay in the penthouse until you answer, press Done, set it aside or park it.
- A background job alone does not keep the lights on.
- Packed-away threads stay listed with a count of open items, and return as soon as there is activity.
- `"keep": true` on a project stops it from being packed away. `"star": true` moves it up the line.

## Adding a worker. **Built**

Free agents, in plain shirts, wait in the kitchen. They belong to no project, and nothing runs or costs anything until you hire one. There are always at least three.

1. Drag one onto a floor, click one, press the + on a floor's sign, or press W.
2. A card asks what they should work on, which agent to use, and where: a new workspace with its own branch, or one that is already there.
3. Start work creates the workspace and agent in Orca. The desks move over, the new person sits down, and someone new comes in from the street if that leaves fewer than three.

You can leave the task empty. They sit at the new desk and wait for your first message.

## The elevator. **Built**

There is one car for the whole building, with room for four. People who change floor walk to the door and wait. The car keeps going the way it is headed and stops for anyone inside who wants off, and for anyone waiting who is going the same way. It turns round only when nobody further on needs it. It holds the door briefly for someone who is almost there.

## The penthouse. **Built**

The top floor is yours, because that is where things get decided. Agents who need you take the elevator up and line up at your desk, first in line nearest to you. Click the desk to open the next one.

## Floors. **Built**

- **Automatic.** A project gets a floor with its first thread: a readable name, the color least like the ones in use, its first letter as a logo, and furniture chosen from words in its name. It keeps that look from then on. Only projects marked as loose go to the kitchen.
- **Your own look.** The three dots on a sign, or the Floors button: name, color, furniture, logo, star, or no floor. Changes show in the tower while you choose. There are 25 rooms, shown as small pictures: lab, bank, newsroom, garage, shop, clinic, classroom, greenhouse, gym, film set, law office, warehouse, beach and more.
- **Quiet floors fold** to a strip with the name and whoever is asleep. Quiet means nobody working, nothing waiting for you, nothing finished in the last hour and nobody walking there. It opens when something happens, when someone is dropped on it, or when you click it. One floor at a time stays open by hand. Projects keep their order, so nothing jumps around.
- **The penthouse stays in view** while the rest scrolls, and still takes clicks and drags.
- **Everyone has a desk,** also whoever has nothing open. Nobody leaves the picture because a room is full or because they are quiet.
- **Busy desks are by the elevator.** On each floor, whoever is awake with something going on sits nearest to it, in the order they came. After them come those asleep, parked or cleared, the longest quiet at the far end. So the distance from the elevator says how long ago something happened, and people who go up to you have a short walk. A reply moves nobody: people change desks only when they fall asleep, are cleared, or start again. Kitchen tables have no such order.
- **Another look for the whole tower.** A folder with pictures and colors, in the private folder or in the project, chosen in the panel. It changes the building, the penthouse, the kitchen, furniture, people and the city; floors keep their project's color. Whatever a pack leaves out stays as in the original, and nothing in it is ever run. A space station and a medieval castle come with the tower; people keep their faces and change clothes. Names stay the same in every look (penthouse, kitchen), so nobody has to learn them again. See [packs.md](packs.md).
- **Later:** separate buildings for work, clients and personal, once there are 20 or more active projects.

## One project. **Built**

- **A room for each idea.** With one project, floors by project would leave a single floor. So each workspace is a room, and each thread in the main folder too. Everything else works the same: the queue, folding, looks, sleeping.
- **Names follow the work.** A room is called after its workspace, or its thread in the main folder, until you name it yourself. It keeps its color and its place.
- **Someone cleared keeps their room** until you let them go. The room goes when nobody is left in it, and has the same look if it comes back.
- **Either way at any time.** Show, in the side panel, puts one of several projects in the whole tower and says how many threads need you elsewhere. Ideas stay in the kitchen in every view.

## Adding a project. **Built**

You never need Orca to begin something new. Press Add project (A), or choose "Add a project…" in the card for a new worker or for an idea that moves.

- **Choose a folder, or name a new one.** The list opens where most of your projects are. What you made today is on top and already chosen, and projects the tower has are marked.
- **Straight to work.** The card for a new worker opens next, with the project filled in. What you had written in that card stays.
- **Git, in plain words.** An empty folder can get Git, so each worker has a copy of their own. A folder with files is never changed: with Git it is used as it is, without Git its workers share it.
- **Not too much.** Your home folder or a whole disk can't be a project, because agents could then change everything in it.

## The kitchen. **Built**

The kitchen is for everyone without a project. Loose threads and ideas sit at its tables. Free agents stand by the counter, ready to be hired. It is the ground floor, with the street door, and never folds. When there are more threads than chairs, people sit closer together.

- Someone taken off a project joins the free agents and keeps their face, also after a reload. The kitchen holds eight; after that, whoever waited longest leaves.
- Drag a free agent to a floor to hire them, or to the street door to send them away.

- **Ideas.** Click a free agent, type or say the idea, and they sit down at a table and start, with no project to choose. You can still pick one. All ideas share one folder outside your projects, and each keeps its files in a folder of its own inside it.

**An idea that turns into work moves to a floor.** Press "Move to a floor" in its thread, or drag its person to a floor, and say what they should do there. An agent's session can't change project, so a new worker starts there with the same face and takes the idea over.

- The new worker gets your words first, then a short summary (the goal, what is decided, made and still open), the last answer, and where to find the whole conversation and the idea's files. Without a summary, your own last messages take its place.
- If you say nothing, they read up, tell you their plan and wait. Nothing is built by accident.
- The files stay in the ideas folder. The new worker copies what belongs in the project, so nothing lands in a project's Git history that you did not ask for.
- You choose the project, unless there is only one or you dropped them on a floor. The tower does not guess, because a wrong guess starts work in the wrong place.
- The idea's thread closes only after the new worker has started, and only if its conversation can be brought back. If the start fails, everything stays as it was.
- An idea that is still working moves when it has stopped.

## Asleep at the desk. **Built**

Someone with nothing open falls asleep at their desk, snoring: nothing you need to answer, read or come back to, no background job, and no activity for an hour (`sleepAfterHours`). Nothing is closed. Asleep means that there is a conversation here, on hold, for example because you are waiting for something yourself. A message wakes them.

**You decide who stays.** Sleepers stay in view, however long it takes, so they are a reminder to go on, clear or let go. Someone you cleared has nothing to sleep on: they sit there awake, ready for new work.

Until December 2026 they went to a staff room on the ground floor. It held six, and everyone after that went home and out of sight, so threads got lost.

## Faces. **Built**

There are eleven people, and everyone on a project wears the same shirt. So a face is not used twice on one project while there are others left: two alike look like one person in two places. A free agent keeps their face when you hire them, unless someone on that project has it already. Other kinds of agent are all the same robot.

## Clearing and letting go. **Built**

- **Done** ticks off what a thread wants from you. The conversation stays.
- **Clear** ends the conversation, and nothing else. The same person stays at the same desk, the window stays open for your next message, and what you had typed is still in the box. Sending `/clear` does the same, and so does typing it in the terminal or in Orca. If nothing comes for an hour, their floor may fold. Undo brings the conversation back. There used to be a "New thread" button beside it that did nearly the same; it is gone.
- **Let go** closes the worker's session. They leave by the street door. The workspace, its files and its branch stay in Orca. You can also drag someone to the door.
- **Drag someone outside the building** to take them off their project. They parachute down in a plain shirt and walk to the kitchen as a free agent, and their desk goes. An agent can't move between projects, because its session runs inside one workspace, so this closes the session just as Let go does. Undo sends the same person back with their conversation. If you are asked first and do nothing, they walk back to their desk.
- **Manage workers (M)** lists everyone, quietest first, to let go or clear several at once. "Let go earlier" there brings people back with their conversation.
- **Update** starts a worker again on the newest model of its kind (Opus stays Opus), at the same desk, with the same face and conversation. Neither `/clear` nor `/model` does this in a Claude Code that was already running. The new one is up before the old one closes, so if anything is in the way, nothing has changed. If only the conversation does not open, it waits under "Let go earlier". Nobody is updated by itself or while busy. The tower asks first when there are words in the terminal that were not sent. When it can't tell which model someone is on, it says nothing.

These act at once because they can be undone. The tower asks first when someone is working, has a background job running, or could not be brought back. Chats can only be closed in Orca.

A thread names itself after its work, and again after a clear, so desks show the thread's name. A workspace keeps the name you gave it.

## Voice. **Built**

Tap ` or the button, talk, and tap again, the same as in Claude Code. If the box already has words in it, ` is just a character. It stops by itself after 10 minutes. The words appear in the reply box while you talk, and a more careful pass tidies them when you stop. You can edit around them as you go. They are never sent unless you say so (see below); pressing Enter while talking stops, waits for the finished words and sends them.

It runs on this computer, so audio never leaves it. With an NVIDIA card, a 7-second sentence takes under half a second once loaded, and about 7 seconds the first time. It uses about 1.3 GB of the card and lets go after 10 idle minutes. Without one it runs on the processor, which is slower. It listens for your project names.

**Telling the tower what to do.** Tap ` with nothing open, or Ctrl+` anywhere, and say it: "next", "done", "later, tomorrow at 9", "open Pizza Corner", "new worker for Pizza Corner to fix the menu", "remind me Monday to call the bank", "read it to me". It stops listening by itself when you pause. Typing works too, so nobody needs a microphone for it.

- **In a reply.** End with the word Tower: "Use the quick one. Tower, send it." The first sentence is the reply, the second is done. Without "Tower" the words stay words, because "Done." and "Next." can just as well be your answer to an agent.
- **All or nothing.** The whole sentence has to be a command. "Next week we ship" does nothing, and says so.
- **Names.** A thread is found by its project, workspace, title or subject, also when a letter is heard wrong. If several projects fit, it asks which one. If one project has several threads, it opens the one that needs you, or else the latest.
- **Nothing you can't take back.** Done, Later, Park and Clear come with Undo, and "undo" works too. "Send it" is the exception. A new worker's card is filled in, but nobody starts until you say "start work". Letting people go takes a click.
- **Reading aloud** gives the headline, the key points and the questions, or the list of who needs you. It uses the computer's own voice; one that sends the words to a server is never used.
- **Limit:** English only, and it does not listen in the background.

## Handling a run of threads. **Built**

A thread opens as a large window over the tower, with your list still beside it.

- **Conversation** is the readable view: what you asked, what the agent said, and its steps counted rather than listed. It opens at the end of the latest answer, where "In short" is, or at its start if it has none. Numbered items each get their own line, also when they were typed on one.
- **Your last message** stays at the top of both views, in one or two lines, because an answer makes little sense without its question. A message with a list shows up to five lines. A short reply also shows what it answered. Q or the link opens the whole message and the few before it, and the choice is remembered.
- **What it needs from you.** Long answers hide their questions, so each one is listed above the reply box, next to where you answer: questions, things only you can do, and optional offers, at most five. Each question has its likely answers as buttons. With more than one question, every answer goes in the reply on its own line with its question. The same places are numbered and marked in the message, each at the start of its own line. The list can be hidden, and comes back with the next thread. In the panel, "and 2 more" says there is more than the headline.
- **In short.** A long answer ends with two to four key points: the result, then what failed, was not checked or carries a risk. They are right above what it needs from you, so you can read them and answer. The full message is above them, for when you want to know more.
- **Terminal** is the agent's real screen, with the type sized so its full width fits. Click it and your keys go straight to it, pasted text and pictures included. What you type shows at once, and Claude's own suggestion is dimmed so it does not look typed.
- **Pictures.** Paste one or press Alt+V in a reply or a new worker's task. You see a thumbnail; the agent gets the file's path. After sending, the thumbnail stays with your message. Press it to see it large, or to open it in a tab of its own. Pictures you pasted straight into a terminal show too, for as long as the computer keeps the file.
- **Conversation, Both or Terminal** are the three buttons at the top (T switches between the two, B shows both). Both fits any window: side by side, or above each other when it is narrow. Drag the divider for more of either, or to an edge to hide that side.
- **Full screen** (F) starts with both. It remembers its own choice, apart from the smaller window.
- **Snap back** (Esc) shrinks the window into the agent, even while you are typing in its terminal. "Send Esc to agent" is a button, so closing the window can't interrupt anyone. An unsent reply is kept and marked on the thread in the panel. O reopens the last thread.

After you send, the window snaps back. You can choose "Open the next one" to run through the line without stopping, or "Stay here". Done, Later and Park follow the same choice, except that "Stay here" still closes a finished thread. N opens the next one at any time.

## Limits

- The page works only on this computer, and only in a browser with your key, because it can type into your agents.
- Message text goes only to Claude, through your existing login. Nothing goes to OpenAI except descriptions of the artwork.
- Sorting costs about $0.0006 a message, and picking out its questions and key points about $0.0013: about 7 cents for 35 messages. Very short messages are not looked at twice.
- If sorting fails, the tower falls back to looking for a question and tries again a minute later.

## Private area. **Built**

The shared code names nobody's projects. Your settings, logos, thread notes, parking lot, hires and pictures are in `private/`, which git ignores. The demo has made-up projects of its own, so it is safe to show or record.

## Starting and staying on. **Built**

- **No window to keep open.** The tower runs out of sight, comes back if it falls over, and starts when you sign in if you ask it to. It then opens Orca if that is closed, and one browser tab, unless the browser brought its own back.
- **The key.** Each browser is let in once. The launcher uses a code that works one time, so the key never shows in a list of running programs. The page and the launcher send the key only to a server that proves it already knows it.
- **Limit:** while the tower is stopped, another person with an account on the same computer could put a page of their own at its address. Leaving it running prevents that.

## Order of work

1. **Next:** theme packs.
2. **Later:** agents outside Orca, alerts on your phone, sorting tuned from your corrections.
