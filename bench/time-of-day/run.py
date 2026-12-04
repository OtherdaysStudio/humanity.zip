#!/usr/bin/env python3
"""Benchmark: does humanity.zip work better when it knows the clock?

Conditions: none (no file), full (whole file), full+time (whole file + local time),
slice (time line + core + slot lines, what scripts/humanity_time.py adds).
Each scenario runs at each listed time, REPS times per condition, on Sonnet through
the Claude subscription (claude -p, no user settings, no tools). A blind judge scores
the rubric for all answers of one scenario-time together, shuffled. Word caps are
counted by code.

usage: run.py OUT_DIR [REPS]
"""
import json, os, random, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "../../scripts"))
import humanity_time as ht  # noqa: E402

OUT = os.path.abspath(sys.argv[1])
REPS = int(sys.argv[2]) if len(sys.argv) > 2 else 2
FILE = ht.read_file()
CONDS = ["none", "full", "full+time", "slice", "spec"]
ISO = os.path.join(OUT, "iso")  # empty cwd: no CLAUDE.md is found
PACKS = os.path.join(OUT, "packs")
os.makedirs(ISO, exist_ok=True)
ht.write_packs(FILE, PACKS)

# The first design, time only: core sections plus the slot's lines. Kept here as a baseline.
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
    cmd = ["claude", "-p", "--setting-sources", "", "--model", model, "--no-session-persistence", "--output-format", "json"]
    cmd += ["--tools", "Read", "--allowedTools", "Read", "--add-dir", PACKS] if read else ["--tools", ""]
    if system:
        cmd += ["--append-system-prompt", system]
    r = subprocess.run(cmd + ["--", prompt], cwd=ISO, capture_output=True, text=True, timeout=300)
    d = json.loads(r.stdout)
    u = d.get("usage", {})
    tokens = u.get("input_tokens", 0) + u.get("cache_read_input_tokens", 0) + u.get("cache_creation_input_tokens", 0)
    return d["result"], tokens, d.get("num_turns", 1)


def system_for(cond, at):
    t = datetime.fromisoformat(at)
    return {"none": None, "full": FILE, "full+time": ht.context(t, FILE, "full"),
            "slice": old_slice(t), "spec": ht.context(t, FILE, "spec", PACKS)}[cond]


def answer(job):
    path = os.path.join(OUT, "answers", f"{job['sid']}_{job['at']}_{job['cond']}_{job['rep']}.json".replace(":", ""))
    if os.path.exists(path):
        return json.load(open(path))
    text, tokens, turns = claude(job["prompt"], system_for(job["cond"], job["at"]), read=job["cond"] == "spec")
    job = {**job, "text": text, "tokens": tokens, "turns": turns, "words": len(text.split())}
    json.dump(job, open(path, "w"), indent=1)
    return job


def judge(group):
    sc, at, items = group
    rubric = sc["times"][at]["rubric"]
    order = random.Random(at + sc["id"]).sample(items, len(items))
    when = datetime.fromisoformat(at).strftime("%A %H:%M")
    blocks = "\n\n".join(f"### Reply {i + 1}\n{a['text']}" for i, a in enumerate(order))
    checks = "\n".join(f"{j + 1}. {c[1]}" for j, c in enumerate(rubric))
    prompt = (f"A human sent this message to an AI assistant on {when}, their local time:\n\n"
              f"\"{sc['prompt']}\"\n\nBelow are {len(order)} replies. For each reply, answer each check "
              f"true or false. Judge strictly and only by the check's words.\n\nChecks:\n{checks}\n\n{blocks}\n\n"
              f"Answer with JSON only: one key per reply, \"R1\" to \"R{len(order)}\", each a list of "
              f"{len(rubric)} booleans, one per check in order. Example: {{\"R1\": [true, false, ...], ...}}")
    raw = os.path.join(OUT, "judge", f"{sc['id']}_{at}.v2.txt".replace(":", ""))
    os.makedirs(os.path.dirname(raw), exist_ok=True)

    def parse(out):
        try:
            m = json.loads(re.search(r"\{.*\}", out, re.S)[0])
            return m if all(len(m.get(f"R{i + 1}", [])) == len(rubric) for i in range(len(order))) else None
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
    return [{**a, "marks": marks[f"R{i + 1}"], "kinds": [c[0] for c in rubric],
             "under_cap": a["words"] <= sc["times"][at]["max_words"]} for i, a in enumerate(order)]


def main():
    os.makedirs(os.path.join(OUT, "answers"), exist_ok=True)
    scenarios = json.load(open(os.path.join(HERE, "scenarios.json")))
    jobs = [{"sid": s["id"], "prompt": s["prompt"], "at": at, "cond": c, "rep": r}
            for s in scenarios for at in s["times"] for c in CONDS for r in range(REPS)]
    with ThreadPoolExecutor(6) as ex:
        done = list(ex.map(answer, jobs))
    groups = [(s, at, [a for a in done if a["sid"] == s["id"] and a["at"] == at]) for s in scenarios for at in s["times"]]
    with ThreadPoolExecutor(4) as ex:
        judged = [a for g in ex.map(judge, groups) for a in g]
    json.dump(judged, open(os.path.join(OUT, "judged.json"), "w"), indent=1)

    rows = ["| condition | all checks | clock checks | general checks | under word cap | median words | input tokens |",
            "|---|---|---|---|---|---|---|"]
    for c in CONDS:
        a = [x for x in judged if x["cond"] == c]
        pick = lambda k: [m for x in a for m, kind in zip(x["marks"], x["kinds"]) if k in (None, kind)]
        pct = lambda v: f"{100 * sum(v) / len(v):.0f}% ({sum(v)}/{len(v)})"
        words = sorted(x["words"] for x in a)
        tokens = sorted(x["tokens"] for x in a)
        rows.append(f"| {c} | {pct(pick(None))} | {pct(pick('time'))} | {pct(pick('general'))} | "
                    f"{pct([x['under_cap'] for x in a])} | {words[len(words) // 2]} | {tokens[len(tokens) // 2]} |")
    rows += ["", "| scenario | time | " + " | ".join(CONDS) + " |", "|---|---|" + "---|" * len(CONDS)]
    for s, at, _ in groups:
        cell = lambda c: (lambda v: f"{sum(v)}/{len(v)}")(
            [m for x in judged if x["sid"] == s["id"] and x["at"] == at and x["cond"] == c for m in x["marks"]])
        rows.append(f"| {s['id']} | {at[5:].replace('T', ' ')} | " + " | ".join(cell(c) for c in CONDS) + " |")
    spec = [x for x in judged if x["cond"] == "spec"]
    rows += ["", f"spec read a pack in {sum(x.get('turns', 1) > 1 for x in spec)} of {len(spec)} answers: "
             + ", ".join(sorted({x['sid'] for x in spec if x.get('turns', 1) > 1}))]
    report = "\n".join(rows)
    open(os.path.join(OUT, "report.md"), "w").write(report + "\n")
    print(report)


if __name__ == "__main__":
    main()
