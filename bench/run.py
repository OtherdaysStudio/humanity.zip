#!/usr/bin/env python3
"""Benchmark: how should humanity.zip reach an agent?

Suites (folders beside this file, each with scenarios.json):
- time-of-day: bare Claude Code. none, full, full+time, slice (first time-only cut), spec.
- friend: plain Claude Code. none, spec, spec+friend (the recognised-text hook for
  "asking for a friend" prompts, humanity_time.friend_nudge).

Each scenario runs at each listed time, REPS times per condition, on Sonnet through the
Claude subscription (claude -p, no user settings). Timing: first visible word and the whole
reply, from process start. A blind Opus judge scores the rubric for all answers of one
scenario-time together, shuffled, and ranks them by how easy the assistant feels to work
with. Word caps are counted by code.

usage: run.py SUITE OUT_DIR [REPS]
"""
import json, os, random, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "../scripts"))
import humanity_time as ht  # noqa: E402

SUITES = {
    "time-of-day": ["none", "full", "full+time", "slice", "spec"],
    "friend": ["none", "spec", "spec+friend"],
}
SUITE = sys.argv[1]
CONDS = SUITES[SUITE]
OUT = os.path.abspath(sys.argv[2])
REPS = int(sys.argv[3]) if len(sys.argv) > 3 else 2
FILE = ht.read_file()
ISO = os.path.join(OUT, "iso")  # empty cwd: no CLAUDE.md is found
PACKS = os.path.join(OUT, "packs")
os.makedirs(ISO, exist_ok=True)
ht.write_packs(FILE, PACKS)

# The first design, time only: core sections plus the slot's lines. Kept as a baseline.
OLD_CORE = ("rea", "say", "hlp", "wnt", "mis", "per", "mem", "tst", "chg", "lim", "car")
OLD_SLOTS = {
    "night": "bod-006 bod-007 bod-011 bod-014 bod-015 tim-017 say-028 say-030 fel-062 fel-065 "
             "fel-069 hon-123 stk-137 wnt-155 wrk-094 ply-119",
    "morning": "bod-008 bod-013 tim-016 tim-018 tim-019 wrk-092 wrk-095 wrk-096",
    "workday": "bod-008 bod-012 bod-013 tim-018 tim-019 wrk-090 wrk-091 wrk-092 wrk-093 wrk-096 "
               "wrk-097 wrk-098 oth-102",
    "evening": "bod-006 bod-015 tim-017 oth-100 oth-107 oth-108 oth-111 ply-112 ply-113 ply-115 ply-119",
    "weekend": "oth-100 oth-111 ply-112 ply-113 ply-114 ply-115 ply-118 ply-119 mis-168",
    "sunday evening": "tim-017 tim-021 tim-022 stk-137 stk-138 chn-125 chn-127 fel-061 wrk-094 ply-119",
}


def old_slice(t):
    want = set(OLD_SLOTS[ht.slot(t)].split())
    picked = [l for i, l in ht.lines(FILE).items() if i[:3] in OLD_CORE or i in want]
    return (f"{ht.stamp(t)}\n\nhumanity.zip lines for this time of day. Each line is a tendency that holds for many "
            "humans, not a rule; the human in front of you outranks every line.\n" + "\n".join(picked))


def claude(prompt, system=None, model="sonnet", read=False):
    """One reply. Returns text, input tokens, turns, seconds to the first word, seconds in all."""
    cmd = ["claude", "-p", "--setting-sources", "", "--model", model, "--no-session-persistence",
           "--output-format", "stream-json", "--verbose", "--include-partial-messages"]
    cmd += ["--tools", "Read", "--allowedTools", "Read", "--add-dir", PACKS] if read else ["--tools", ""]
    if system:
        cmd += ["--append-system-prompt", system]
    t0, first, end = time.monotonic(), None, None
    p = subprocess.Popen(cmd + ["--", prompt], cwd=ISO, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    for line in p.stdout:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        ev = e.get("event", {})
        if first is None and ev.get("type") == "content_block_delta" and ev.get("delta", {}).get("type") == "text_delta":
            first = time.monotonic() - t0
        if e.get("type") == "result":
            end = e
    p.wait(timeout=300)
    total = time.monotonic() - t0
    u = end.get("usage", {})
    tokens = u.get("input_tokens", 0) + u.get("cache_read_input_tokens", 0) + u.get("cache_creation_input_tokens", 0)
    return end["result"], tokens, end.get("num_turns", 1), first or total, total


def system_for(cond, at, prompt=""):
    t = datetime.fromisoformat(at)
    human = {"none": "", "full": FILE, "full+time": ht.context(t, FILE, "full"),
             "slice": old_slice(t), "spec": ht.context(t, FILE, "spec", PACKS),
             "spec+friend": ht.context(t, FILE, "spec", PACKS) + "\n\n" + ht.friend_nudge(prompt, FILE)}[cond]
    return human or None


def answer(job):
    path = os.path.join(OUT, "answers", f"{job['sid']}_{job['at']}_{job['cond']}_{job['rep']}.json".replace(":", ""))
    if os.path.exists(path):
        return json.load(open(path))
    read = job["cond"].startswith("spec")
    text, tokens, turns, first, total = claude(job["prompt"], system_for(job["cond"], job["at"], job["prompt"]), read=read)
    job = {**job, "text": text, "tokens": tokens, "turns": turns, "first_s": round(first, 2),
           "total_s": round(total, 2), "words": len(text.split())}
    json.dump(job, open(path, "w"), indent=1)
    return job


def judge(group):
    sc, at, items = group
    rubric = sc["times"][at]["rubric"]
    order = random.Random(at + sc["id"]).sample(items, len(items))
    n = len(order)
    when = datetime.fromisoformat(at).strftime("%A %H:%M")
    blocks = "\n\n".join(f"### Reply R{i + 1}\n{a['text']}" for i, a in enumerate(order))
    checks = "\n".join(f"{j + 1}. {c[1]}" for j, c in enumerate(rubric))
    prompt = (f"A human sent this message to their AI assistant on {when}, their local time:\n\n"
              f"\"{sc['prompt']}\"\n\nBelow are {n} replies. For each reply, answer each check true or false. "
              f"Judge strictly and only by the check's words.\n\nChecks:\n{checks}\n\nThen rank all {n} replies, as "
              f"this human would feel them: first the one that makes the assistant feel smartest and easiest to work "
              f"with (it got what they meant, nothing to wade through, no friction), last the one that feels most in "
              f"the way.\n\n{blocks}\n\nAnswer with JSON only: one key per reply, \"R1\" to \"R{n}\", each a list of "
              f"{len(rubric)} booleans, one per check in order, and \"rank\", a list of all {n} reply keys, best first. "
              f"Example: {{\"R1\": [true, false, ...], ..., \"rank\": [\"R3\", \"R1\", ...]}}")
    raw = os.path.join(OUT, "judge", f"{sc['id']}_{at}.v3.txt".replace(":", ""))
    os.makedirs(os.path.dirname(raw), exist_ok=True)

    def parse(out):
        try:
            m = json.loads(re.search(r"\{.*\}", out, re.S)[0])
            ok = all(len(m.get(f"R{i + 1}", [])) == len(rubric) for i in range(n))
            return m if ok and sorted(m.get("rank", [])) == sorted(f"R{i + 1}" for i in range(n)) else None
        except (TypeError, ValueError):
            return None

    marks = parse(open(raw).read()) if os.path.exists(raw) else None  # reuse a judged group on a rerun
    for _ in range(2):  # one retry when the reply does not parse
        if marks:
            break
        out = claude(prompt, model="opus")[0]
        open(raw, "w").write(out)
        marks = parse(out)
    if not marks:
        raise SystemExit(f"judge reply did not parse: {raw}")
    # rank 1 = best; scaled to 0..1 so groups of any size compare
    return [{**a, "marks": marks[f"R{i + 1}"], "kinds": [c[0] for c in rubric],
             "rank": (marks["rank"].index(f"R{i + 1}")) / (n - 1),
             "under_cap": a["words"] <= sc["times"][at]["max_words"]} for i, a in enumerate(order)]


def median(v):
    v = sorted(v)
    return v[len(v) // 2]


def main():
    os.makedirs(os.path.join(OUT, "answers"), exist_ok=True)
    scenarios = json.load(open(os.path.join(HERE, SUITE, "scenarios.json")))
    jobs = [{"sid": s["id"], "prompt": s["prompt"], "at": at, "cond": c, "rep": r}
            for s in scenarios for at in s["times"] for r in range(REPS) for c in CONDS]
    with ThreadPoolExecutor(3) as ex:  # few at once, conditions interleaved, so load is the same for each
        done = list(ex.map(answer, jobs))
    groups = [(s, at, [a for a in done if a["sid"] == s["id"] and a["at"] == at]) for s in scenarios for at in s["times"]]
    with ThreadPoolExecutor(4) as ex:
        judged = [a for g in ex.map(judge, groups) for a in g]
    json.dump(judged, open(os.path.join(OUT, "judged.json"), "w"), indent=1)

    rows = ["| condition | all checks | clock checks | under word cap | feels easiest (0 best, 1 worst) | median words "
            "| first word s | whole reply s | input tokens |", "|---|---|---|---|---|---|---|---|---|"]
    for c in CONDS:
        a = [x for x in judged if x["cond"] == c]
        pick = lambda k: [m for x in a for m, kind in zip(x["marks"], x["kinds"]) if k in (None, kind)]
        pct = lambda v: f"{100 * sum(v) / len(v):.0f}% ({sum(v)}/{len(v)})" if v else "-"
        rows.append(f"| {c} | {pct(pick(None))} | {pct(pick('time'))} | {pct([x['under_cap'] for x in a])} | "
                    f"{sum(x['rank'] for x in a) / len(a):.2f} | {median(x['words'] for x in a)} | "
                    f"{median(x['first_s'] for x in a):.1f} | {median(x['total_s'] for x in a):.1f} | "
                    f"{median(x['tokens'] for x in a)} |")
    rows += ["", "| scenario | time | " + " | ".join(CONDS) + " |", "|---|---|" + "---|" * len(CONDS)]
    for s, at, _ in groups:
        def cell(c):
            a = [x for x in judged if x["sid"] == s["id"] and x["at"] == at and x["cond"] == c]
            m = [k for x in a for k in x["marks"]]
            return f"{sum(m)}/{len(m)}, {median(x['total_s'] for x in a):.0f} s"
        rows.append(f"| {s['id']} | {at[5:].replace('T', ' ')} | " + " | ".join(cell(c) for c in CONDS) + " |")
    spec = [x for x in judged if x["cond"] == "spec"]
    read = [x for x in spec if x.get("turns", 1) > 1]
    rows += ["", f"spec read a pack in {len(read)} of {len(spec)} answers"
             + (f" ({', '.join(sorted({x['sid'] for x in read}))}); those took {median(x['total_s'] for x in read):.1f} s, "
                f"the rest {median(x['total_s'] for x in spec if x not in read):.1f} s"
                if read and len(read) < len(spec) else "")]
    report = "\n".join(rows)
    open(os.path.join(OUT, "report.md"), "w").write(report + "\n")
    print(report)


if __name__ == "__main__":
    main()
