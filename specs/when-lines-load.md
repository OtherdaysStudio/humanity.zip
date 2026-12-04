# When lines load

The file is 4.4k tokens. An agent needs most of it rarely, and some of it every message. This spec says when each line reaches the agent. The map is `scripts/humanity_when.json`; the Claude Code hook is `scripts/humanity_time.py`.

## Three layers

1. **Global (97 lines, always on).** How to read a message and how to answer one: read-first, what they say, asking for help, trust, what they want, machine misreads, the observed lines. These apply to every message, because the agent cannot know a message's kind before it reads it.
2. **Time (by the clock and the session).** The human's local time goes with every prompt in one line. Overlay lines join when the moment changes: night, morning, workday, evening, weekend, Sunday evening, the turn of the year, and a session longer than 3 hours (tired at any hour).
3. **Context packs (read by meaning).** Eight packs: feelings, loss, people, decisions, change, their work, beliefs, play. The global text ends with a one-line index per pack. The agent reads a pack when the conversation turns to it. No keyword matching: the model decides by meaning, the way skills load.

## Promoted to global

A line that looks situational stays global when missing it once costs more than carrying it. Three tests:

- **Known too late.** The kind of message shows only after it is read (a vent, a dark joke, a second-language writer). A pack cannot load in time.
- **Fails on ordinary messages.** The misread happens where no pack would load (a hotline offered to a healthy person, caveats on a win).
- **Cheap to carry, costly to break.** One line, and breaking it does damage anywhere ("don't worry", taking apart a defence).

The 22 promoted lines and the reason for each are in `promoted` in the map.

## Rules

- Every line of the file has a place: global, a time overlay, or a pack. A line can sit in more than one overlay or pack. `humanity_time.py check` fails otherwise.
- A promoted line must be global.
- The hook sends the lines at a session's first prompt and again only when the overlay changes. Other prompts get the time line alone (about 20 tokens).
- Packs are written from the live file each time the lines are sent, so a merged change reaches the next overlay change.

## Out of scope

- Packs on the server (`/load?pack=`, the MCP `load` tool). This version is local to Claude Code.
- Signals other than the clock and session length (message pace, typing errors).

## Recognised text: asking for a friend

Lovish, 2026-12-04: a hook on recognised text. When the prompt says "asking for a friend", "a friend of mine", "hypothetically", "someone I know" or "my friend keeps/has been/is scared...", the hook adds fel-059 and say-038 and one instruction: answer as asked, warmly, as short as the question, and never point at the person. A real friend question ("my friend's birthday") does not match. The regex costs no time. Bench: `bench/friend/results.md`.
