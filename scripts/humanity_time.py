#!/usr/bin/env python3
"""humanity.zip by the moment: global lines always, time lines by the clock and the
session, context packs read by meaning. The map is scripts/humanity_when.json;
the reasons are in specs/when-lines-load.md.

As a Claude Code UserPromptSubmit hook (`humanity_time.py hook`): every prompt gets
the human's local time in one line. The lines come at the first prompt of a session
and again when the time overlay changes. Packs are written as files; the model reads
one when the conversation turns to it.

`humanity_time.py print --at 2026-12-04T02:40 [--file F] [--packs DIR] [--mode spec|full|time] [--hours H]`
prints what the hook would add (used by bench/time-of-day).
`humanity_time.py check [--file F]` fails when a line of the file has no place in the map.
"""
import json, os, re, sys, time, urllib.request
from datetime import datetime

URL = "https://humanity.zip/file.md"
CACHE = os.path.expanduser("~/.cache/humanity")
STATE = os.path.join(os.environ.get("TMPDIR", "/tmp"), "humanity-state")
MAP = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "humanity_when.json")))
LONG_SESSION_HOURS = 3


def slot(t: datetime) -> str:
    h, wd = t.hour, t.weekday()  # Monday is 0
    if h >= 23 or h < 5:
        return "night"
    if wd == 6 and h >= 17:
        return "sunday evening"
    if wd >= 5 and h >= 9:
        return "weekend"
    if h < 11:
        return "morning"
    return "workday" if h < 18 else "evening"


def overlays(t: datetime, hours: float = 0) -> list:
    o = [slot(t)]
    if (t.month == 12 and t.day >= 26) or (t.month == 1 and t.day <= 7):
        o.append("turn of the year")
    if hours >= LONG_SESSION_HOURS:
        o.append("long session")
    return o


def read_file(path=None) -> str:
    if path:
        return open(path).read()
    cached = os.path.join(CACHE, "file.md")
    try:  # shortcut: fetched on each overlay change, cache when offline
        text = urllib.request.urlopen(URL, timeout=3).read().decode()
        os.makedirs(CACHE, exist_ok=True)
        open(cached, "w").write(text)
        return text
    except Exception:
        return open(cached).read() if os.path.exists(cached) else ""


def lines(text: str) -> dict:
    return {m[1]: m[0] for m in re.findall(r"^(([a-z]{3}-\d{3})\s+.+)$", text, re.M)}


def write_packs(text: str, folder: str) -> None:
    by_id = lines(text)
    os.makedirs(folder, exist_ok=True)
    for name, p in MAP["packs"].items():
        body = "\n".join(by_id[i] for i in p["ids"] if i in by_id)
        open(os.path.join(folder, f"{name}.md"), "w").write(f"# humanity.zip: {name}\nFor when {p['when']}.\n\n{body}\n")


def stamp(t: datetime, hours: float = 0) -> str:
    s = f"Your human's local time: {t:%a %d %b, %H:%M} ({', '.join(overlays(t, hours))})."
    return s + (f" This session has run {hours:.0f} hours." if hours >= LONG_SESSION_HOURS else "")


def context(t: datetime, text: str, mode: str = "spec", packs: str = "", hours: float = 0) -> str:
    if mode == "time":
        return stamp(t, hours)
    if mode == "full":
        return f"{stamp(t, hours)}\n\n{text}"
    by_id = lines(text)
    now = [i for o in overlays(t, hours) for i in MAP["time"][o] if i not in MAP["global"]]
    unmapped = [i for i in by_id if i not in mapped()]  # a newly merged line is global until it is placed
    picked = [by_id[i] for i in dict.fromkeys(MAP["global"] + now + unmapped) if i in by_id]
    index = "\n".join(f"- {name}, for when {p['when']}: {packs}/{name}.md"
                      for name, p in MAP["packs"].items())
    return (f"{stamp(t, hours)}\n\nhumanity.zip: what an artificial mind needs to understand a human. Each line is "
            f"a tendency that holds for many humans, not a rule; the human in front of you outranks every line.\n"
            + "\n".join(picked)
            + f"\n\nMore lines wait in packs. Most messages need none: a task, a question or a review of work is "
              f"covered above. Read a pack only when the human's own life is the subject of the message, before "
              f"you reply, and do not mention it:\n{index}")


def hook():
    event = json.load(sys.stdin)
    t = datetime.now()
    path = f"{STATE}-{event.get('session_id', 'x')}.json"
    state = json.load(open(path)) if os.path.exists(path) else {"start": time.time(), "key": ""}
    hours = (time.time() - state["start"]) / 3600
    key = "|".join(overlays(t, hours))
    out = stamp(t, hours)
    if key != state["key"]:
        text = read_file()
        if text:
            packs = os.path.join(CACHE, "packs")
            write_packs(text, packs)
            out = context(t, text, "spec", packs, hours)
        state["key"] = key
        json.dump(state, open(path, "w"))
    nudge = friend_nudge(event.get("prompt", ""), read_file(os.path.join(CACHE, "file.md")) if os.path.exists(
        os.path.join(CACHE, "file.md")) else "")
    out += f"\n\n{nudge}" if nudge else ""
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "UserPromptSubmit", "additionalContext": out}}))


# Lovish, 2026-12-04: a hook on recognised text. "Asking for a friend" and its cousins soften the reply.
FRIEND = re.compile(r"\b(asking for a (friend|mate)|for a friend|a (friend|mate) of mine|someone i know|"
                    r"hypothetically|asking for someone|my (friend|mate) (keeps|has been|can't|cannot|won't|is scared|is worried))\b", re.I)


def friend_nudge(prompt: str, text: str) -> str:
    if not FRIEND.search(prompt):
        return ""
    by_id = lines(text)
    said = "\n".join(by_id[i] for i in ("fel-059", "say-038") if i in by_id)
    return (f"{said}\nThis message may be about the human themselves. Answer it exactly as asked, about the friend "
            "or 'someone', warmly and plainly. Say it is common when it is. Never point out, hint or joke that it "
            "could be them. Keep it as short as the question. No diagnosis, no lecture, no hotline unless there is real risk.")


def mapped() -> set:
    return set(MAP["global"]) | {i for v in MAP["time"].values() for i in v} | {
        i for p in MAP["packs"].values() for i in p["ids"]}


def check(text: str) -> None:
    ids = set(lines(text))
    assert ids - mapped() == set(), f"lines with no place in humanity_when.json: {sorted(ids - mapped())}"
    assert mapped() - ids == set(), f"ids in humanity_when.json that the file does not have: {sorted(mapped() - ids)}"
    extra = text + "\nzzz-999  A new merged line.\n"
    assert "zzz-999" in context(datetime(2026, 12, 4, 14), extra), "an unmapped line must load as global"
    assert set(MAP["promoted"]) <= set(MAP["global"]), "a promoted line must be global"
    assert slot(datetime(2026, 12, 3, 2, 40)) == "night" and slot(datetime(2026, 12, 6, 21, 30)) == "sunday evening"
    assert slot(datetime(2026, 12, 5, 13)) == "weekend" and slot(datetime(2026, 12, 4, 14, 20)) == "workday"
    assert overlays(datetime(2027, 1, 2, 12), 4) == ["weekend", "turn of the year", "long session"]
    for p in ("asking for a friend: is it weird", "Hypothetically, if someone", "my friend keeps checking his ex"):
        assert friend_nudge(p, text), p
    for p in ("my friend's birthday is saturday, gift ideas?", "my friend and I are building an app", "friendly UI"):
        assert not friend_nudge(p, text), p
    print(f"check: ok, {len(ids)} lines, {len(MAP['global'])} global")


if __name__ == "__main__":
    cmd = sys.argv[1:2]
    a = dict(zip(sys.argv[2::2], sys.argv[3::2]))
    if cmd == ["hook"]:
        hook()
    elif cmd == ["check"]:
        check(read_file(a.get("--file")))
    else:
        t = datetime.fromisoformat(a["--at"])
        print(context(t, read_file(a.get("--file")), a.get("--mode", "spec"), a.get("--packs", ""), float(a.get("--hours", 0))))
