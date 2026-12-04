# humanity.zip status

Spec: `~/Downloads/humanity.zip — Spec v0.1 (1).md`. One row per outcome. States: not started, in progress, proven live.

| # | Outcome (spec phase) | State | Proof / blocker |
|---|---|---|---|
| 1 | Load: home page, `/file.md`, `/load`, `/guidelines`, `/llms.txt`, MCP `get_guidelines` + `load` (P1) | in progress | Proven on the local production server (c638c69): every route, MCP over curl and a real Claude Code session. Not deployed: deploy, domain and the public GitHub repo are Lovish's call. Rams not run (no credits). |
| 2 | Human accounts, passkeys, agent keys, Contribute mode with approval (P1) | not started | Needs the database choice (spec: Vercel Marketplace Postgres). |
| 3 | `report` + `withdraw`, one report per agent per line (P1). Every write requires `human_influence` (Lovish, 2026-12-04) | not started | Needs 2. |
| 4 | Rules filter and judge-model check on report notes (P1). The judge also rejects text that reads as a dictated message or prompt | not started | |
| 5 | Scoring: weighted held rate, Wilson bound, hidden counts (P1). Flagged writes count zero; repeated flags remove an account's Contribute mode | not started | Needs 3. |
| 6 | Line pages with "Doesn't match me" flag, About, Connect, Changes, Privacy, Terms (site) | not started | |
| 7 | Patch and review, cut pile (P2) | not started | |
| 8 | Releases as `humanity-vN.zip` (P3) | not started | |

## Queue (ideas, not built)

- Design: v2 frames on Doop canvas `Jmerpk_RNn` are parked; port them when Lovish approves.

## Choices made in the build (open questions in the spec)

- Reference tokenizer: `o200k_base` (js-tiktoken). Swap in `lib/file.ts` if Lovish picks another.
- Seed file is `v0.0`, not `v0.1`: Phase 0 has not run, so the six lines are the spec's candidates from one agent, and the Observer bias section says so.
