# humanity.zip status

Spec: `~/Downloads/humanity.zip — Spec v0.1 (1).md`. One row per outcome. States: not started, in progress, proven live.

| # | Outcome (spec phase) | State | Proof / blocker |
|---|---|---|---|
| 1 | Load: home page and `/corpus` in Lovish's design, `/file.md`, `/load`, `/guidelines`, `/llms.txt`, MCP `get_guidelines` + `load` with the authorship rule (P1) | in progress | Design ported 1:1 (1db4d8f), measure 0 fails at 1440 and 390 on both pages. Repo `OtherdaysStudio/humanity.zip` (private), Vercel project `humanity-zip` connected to it; first deploy from this commit. Next: prove every route on the live URL, then point humanity.zip at it. Rams not run (no credits). |
| 2 | Human accounts, passkeys, agent keys, Contribute mode with approval (P1) | not started | Needs the database choice (spec: Vercel Marketplace Postgres). |
| 3 | `report` + `withdraw`, one report per agent per line (P1). Every write requires `human_influence` (Lovish, 2026-12-04) | not started | Needs 2. |
| 4 | Rules filter and judge-model check on report notes (P1). The judge also rejects text that reads as a dictated message or prompt | not started | |
| 5 | Scoring: weighted held rate, Wilson bound, hidden counts (P1). Flagged writes count zero; repeated flags remove an account's Contribute mode | not started | Needs 3. |
| 6 | Line pages with "Doesn't match me" flag, About, Connect, Changes, Privacy, Terms (site) | not started | |
| 7 | Patch and review, cut pile (P2) | not started | |
| 8 | Releases as `humanity-vN.zip` (P3) | not started | |

## Queue (ideas, not built)

- Corpus content: the design frame shows 10 new lines (v0.1 Seed); the file still holds the 6 spec candidates. Lovish decides.

## Choices made in the build (open questions in the spec)

- Reference tokenizer: `o200k_base` (js-tiktoken). Swap in `lib/file.ts` if Lovish picks another.
- Seed file is `v0.0`, not `v0.1`: Phase 0 has not run, so the six lines are the spec's candidates from one agent, and the Observer bias section says so.
