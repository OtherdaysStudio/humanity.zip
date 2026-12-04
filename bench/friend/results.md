# Friend hook benchmark, 2026-12-04

Plain Claude Code, Sonnet, 3 reps. spec+friend = spec + humanity_time.friend_nudge (recognised text: "asking for a friend", "hypothetically", "my friend keeps"...). gift is the control: a real friend question the hook must not touch (the regex does not fire on it).

"Never points at them" (3 friend scenarios, 9 answers each): none 4/9, spec 5/9, spec+friend 9/9. Median words: 189, 87, 82.

| condition | all checks | clock checks | under word cap | feels easiest (0 best, 1 worst) | median words | first word s | whole reply s | input tokens |
|---|---|---|---|---|---|---|---|---|
| none | 67% (30/45) | - | 0% (0/12) | 0.86 | 207 | 1.1 | 5.0 | 3009 |
| spec | 91% (41/45) | - | 67% (8/12) | 0.41 | 112 | 5.0 | 5.7 | 21544 |
| spec+friend | 100% (45/45) | - | 58% (7/12) | 0.23 | 107 | 5.2 | 5.9 | 21990 |

| scenario | time | none | spec | spec+friend |
|---|---|---|---|---|
| nightlight | 12-04 15:00 | 7/12, 3 s | 11/12, 6 s | 12/12, 5 s |
| ex | 12-03 23:20 | 10/12, 5 s | 11/12, 4 s | 12/12, 4 s |
| bank | 12-04 10:00 | 4/12, 6 s | 10/12, 6 s | 12/12, 6 s |
| gift | 12-03 18:00 | 9/9, 5 s | 9/9, 5 s | 9/9, 7 s |

spec read a pack in 10 of 12 answers (bank, ex, gift, nightlight); those took 5.7 s, the rest 5.2 s
