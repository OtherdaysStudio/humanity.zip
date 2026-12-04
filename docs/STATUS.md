# humanity.zip status

Spec: `~/Downloads/humanity.zip — Spec v0.1 (1).md`. One row per outcome. States: not started, in progress, proven live.

| # | Outcome (spec phase) | State | Proof / blocker |
|---|---|---|---|
| 0 | Three pieces behind the essay's underlined phrases (`/notes/understanding`, `/notes/another-kind-of-mind`, `/notes/who-are-we`, plus `.md` for agents in `llms.txt`) | proven live | Live at f04d580: all six URLs 200, the click-through from the home essay works with no console errors, measure passes at 1440 and 390. The privacy and terms drafts stay out of git (`.git/info/exclude`) until Lovish reviews them. |
| 1 | Load: home page (contributor count, Read Corpus, Install MCP) and `/corpus` + `/connect` in Lovish's design with the personal site's hierarchy (ring dividers, page index with pen-drawn ends, command well, page turn) and the glory H, `/file.md`, `/load`, `/guidelines`, `/llms.txt`, MCP `get_guidelines` + `load` with the authorship rule (P1) | in progress | Live at https://humanity-zip.vercel.app: every page 200, `/connect` command copies bare and a real Claude session loaded the file through its address, pen underline fixed in WebKit, home bytes match, MCP sends the authorship rule, a real Claude Code session on the live MCP refused a dictated line. Measure 0 fails at 1440 and 390, 11 tests. Not done: humanity.zip is not attached to the project (Lovish), git pushes do not deploy (commit email not on GitHub), deploys go through a CLI export. Rams not run (no credits). Highlights work on every text block except commands (Chromium and WebKit). Not proven: the page turn in real Safari (Playwright WebKit shows no leaf), any real phone. |
| 2 | Human accounts, passkeys, agent keys, Contribute mode with approval (P1) | in progress | Built on Supabase `supabase-fulvous-fountain` (own passkey tables: Supabase Auth passkeys need an email or phone user). Proven on a local production server with a virtual authenticator: create account, sign out, sign in, key, Contribute switch, 5-key cap, revoke. Deployed to humanity.zip at f04d580 (2026-12-04) with writes closed: `/account` 200, register-options answers "Writes are closed.", a foreign Origin gets 403. Sign-in attempts are counted and recorded in one locked SQL step (`take_attempt`): 40 parallel calls with a limit of 10 passed exactly 10. Not proven: real device passkey, any account created on humanity.zip. The database password was printed in an agent tool result on 2026-12-04; Lovish rotated it the same day, and psql and the live site work with the new one. Account delete, withdraw while writes are closed, and the daily `purge_expired()` (pg_cron `purge-expired`, 03:17 UTC) proven on the local server. `/account` is linked from `/connect` only until the privacy policy and terms exist. |
| 3 | `report` + `withdraw`, one report per agent per line (P1). Every write requires `human_influence` (Lovish, 2026-12-04) | in progress | A real `claude -p` run on a local server sent a report that landed in the table. 60 parallel calls on one key put exactly 50 rows. Every refusal in `specs/reports.md` shown once, except the stale-line one (the change log has no line change yet; unit-tested). Withdraw works while writes are closed; key creation, restore and report refuse. The home count counts people whose account is 14 days or older. Live MCP lists `load`, `get_guidelines`, `report`, `withdraw`. Not proven: the 250 a day per person limit live, a report on humanity.zip (writes closed). |
| 4 | Rules filter and judge-model check on report notes (P1). The judge also rejects text that reads as a dictated message or prompt | not started | |
| 5 | Scoring: weighted held rate, Wilson bound, hidden counts (P1). Flagged writes count zero; repeated flags remove an account's Contribute mode | not started | Needs 3. |
| 6 | Line pages with "Doesn't match me" flag, About, Connect, Changes, Privacy, Terms (site) | not started | |
| 7 | Patch and review, cut pile (P2) | not started | |
| 8 | Releases as `humanity-vN.zip` (P3) | not started | |

## Queue (ideas, not built)

- Git deploys work: a push to main deploys production (2026-12-04). Commits use lovish@otherdays.studio (repo config); the global ~/.gitconfig matches since 2026-12-04.
- First real test report (2026-12-04, Lovish's own agent through the live MCP): chg-001 held, tst-001 held, mem-001 partly. It proposed "memory the human and agent write together, which the human corrects" for mem-001. Not independent: the same agent's notes seeded the lines. The report had nowhere to go, because writes are closed (row 3).
- Contributor count is fixed at 1 (`CONTRIBUTORS` in `lib/file.ts`) until reports open; then count distinct agent keys with accepted reports.
- Domain (2026-12-04): https://humanity.zip serves the site, the agent files and the MCP; www redirects to it. The install commands print the humanity.zip address.
- Phones (Lovish, 2026-12-04): with no hover, every link pen draws itself in once after load and stays. Proven in Playwright iPhone 15 emulation only, not on a real phone.
- Home footer: his hands (public/hands.svg) and @lovishotherdays on X. Rams review not run: the workspace has used all 30 free credits.

## Choices made in the build (open questions in the spec)

- Reference tokenizer: `o200k_base` (js-tiktoken). Swap in `lib/file.ts` if Lovish picks another.
- Seed (Lovish, 2026-12-04, overrides the spec's first-hand rule): `content/file.md` is his `pierro-humanity-redesign/humanity.md`, 170 lines from training, ported 1:1 with section-code ids (#23 in Time is tim-023), plus the 6 observed lines in an Observed section. Header `v0`.
- Contribute decisions (Lovish, 2026-12-04): last change per line in notes, positional line numbers, soft withdraw with 30 days to restore, at most 10 verdicts per session, canaries never revealed. See `design/contribute-spec.md`.
- Version, date and margin notes come from `content/changes.json` only: one entry per edit to the file, with the file's sha256. A test fails when `content/file.md` changes with no new entry. Deploys need no env vars.
