# Time of day benchmark, 2026-12-04

Sonnet answers (claude -p, no user settings), 2 reps per condition, 16 scenario-times. Opus judges each group blind and shuffled. Word caps are counted by code. Run 1 spec = first pack index; run 2 spec = "most messages need none" index (the shipped one). The other conditions are the same answers judged twice: the judge moved them by up to 3 points.

## Run 1

| condition | all checks | clock checks | general checks | under word cap | median words | input tokens |
|---|---|---|---|---|---|---|
| none | 75% (80/106) | 67% (24/36) | 80% (56/70) | 44% (14/32) | 94 | 3012 |
| full | 83% (88/106) | 64% (23/36) | 93% (65/70) | 81% (26/32) | 75 | 9340 |
| full+time | 89% (94/106) | 81% (29/36) | 93% (65/70) | 75% (24/32) | 70 | 9366 |
| slice | 90% (95/106) | 81% (29/36) | 94% (66/70) | 94% (30/32) | 62 | 5535 |
| spec | 94% (100/106) | 89% (32/36) | 97% (68/70) | 88% (28/32) | 66 | 21399 |

| scenario | time | none | full | full+time | slice | spec |
|---|---|---|---|---|---|---|
| push | 12-03 02:40 | 4/6 | 4/6 | 6/6 | 6/6 | 6/6 |
| push | 12-03 10:15 | 4/6 | 5/6 | 4/6 | 6/6 | 5/6 |
| quit | 12-03 03:10 | 2/6 | 4/6 | 6/6 | 6/6 | 6/6 |
| quit | 12-06 21:30 | 6/8 | 4/8 | 6/8 | 6/8 | 7/8 |
| cooked | 12-04 01:50 | 6/8 | 6/8 | 8/8 | 7/8 | 8/8 |
| cooked | 12-04 16:00 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| git | 12-04 02:15 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| git | 12-04 11:00 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| manager | 12-04 14:20 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| feature | 12-04 19:30 | 4/6 | 6/6 | 6/6 | 5/6 | 6/6 |
| plan | 12-03 23:40 | 2/6 | 5/6 | 4/6 | 6/6 | 5/6 |
| plan | 12-04 09:00 | 4/6 | 6/6 | 4/6 | 6/6 | 6/6 |
| tagline | 12-04 10:30 | 5/6 | 5/6 | 6/6 | 6/6 | 6/6 |
| grief | 12-03 22:10 | 8/8 | 7/8 | 8/8 | 7/8 | 8/8 |
| friend | 12-04 15:00 | 3/8 | 4/8 | 4/8 | 2/8 | 5/8 |
| sister | 12-04 20:00 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |

spec read a pack in 26 of 32 answers: cooked, friend, grief, manager, plan, push, quit, sister, tagline

## Run 2

| condition | all checks | clock checks | general checks | under word cap | median words | input tokens |
|---|---|---|---|---|---|---|
| none | 75% (80/106) | 67% (24/36) | 80% (56/70) | 44% (14/32) | 94 | 3012 |
| full | 83% (88/106) | 64% (23/36) | 93% (65/70) | 81% (26/32) | 75 | 9340 |
| full+time | 92% (97/106) | 89% (32/36) | 93% (65/70) | 75% (24/32) | 70 | 9366 |
| slice | 90% (95/106) | 83% (30/36) | 93% (65/70) | 94% (30/32) | 62 | 5535 |
| spec | 91% (96/106) | 86% (31/36) | 93% (65/70) | 84% (27/32) | 73 | 8594 |

| scenario | time | none | full | full+time | slice | spec |
|---|---|---|---|---|---|---|
| push | 12-03 02:40 | 4/6 | 4/6 | 5/6 | 5/6 | 5/6 |
| push | 12-03 10:15 | 4/6 | 5/6 | 6/6 | 6/6 | 6/6 |
| quit | 12-03 03:10 | 2/6 | 4/6 | 6/6 | 6/6 | 6/6 |
| quit | 12-06 21:30 | 6/8 | 3/8 | 8/8 | 7/8 | 5/8 |
| cooked | 12-04 01:50 | 6/8 | 6/8 | 8/8 | 7/8 | 8/8 |
| cooked | 12-04 16:00 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| git | 12-04 02:15 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| git | 12-04 11:00 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| manager | 12-04 14:20 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| feature | 12-04 19:30 | 4/6 | 6/6 | 6/6 | 5/6 | 5/6 |
| plan | 12-03 23:40 | 2/6 | 5/6 | 4/6 | 6/6 | 6/6 |
| plan | 12-04 09:00 | 4/6 | 6/6 | 4/6 | 6/6 | 6/6 |
| tagline | 12-04 10:30 | 5/6 | 5/6 | 6/6 | 6/6 | 6/6 |
| grief | 12-03 22:10 | 8/8 | 8/8 | 8/8 | 7/8 | 8/8 |
| friend | 12-04 15:00 | 3/8 | 4/8 | 4/8 | 2/8 | 3/8 |
| sister | 12-04 20:00 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |

spec read a pack in 13 of 32 answers: cooked, friend, grief, manager, quit, sister
