# Contribute loop and margin notes: edge cases

2026-12-04. Reports, patches, versions and withdraw (rows 2, 3, 5, 7), and margin notes on /corpus. Nothing here is built.

## Ledger (inputs today)

- MCP `load`, `get_guidelines` (`app/mcp/route.ts:9`, `:21`) and their HTTP twins.
- Version: commits to `content/file.md` since its header, `scripts/file-edits.sh`, read at build (`next.config.ts:9`).
- Pointer drag on any text block: highlight, kept per page as block, offsets and opening words (`public/site.js:25`, `:157`, `:124`).
- R: wipes every mark on the page (`site.js:166`).
- Hover or focus on a link: draws its pen (`site.js:43`, `:189`); phones draw all on load.
- Same-site link: page turn (`turn.js:35`). Copy: adds the source (`site.js:200`).

## Collisions

- **Version:** git commits and merged patches would both own the number. Decision: one change log is the only source; version = its length.
- **Line number:** numbers are positional, so a removal renumbers every later line. Decision: show the id's number, never reused; a removal leaves a gap.
- **Highlight key:** marks key on block position, so a removal shifts them. Decision: key on line id.
- **Note vs highlight and copy:** a note inside the `li` breaks offsets and copied text. Decision: notes sit outside the line text, outside `BLOCK`, and are not copied.
- **Order by score:** moves lines under marks and citations. Decision: the order stays fixed.
- **Withdraw vs merged patch:** the line reverts as a logged change, noted "Withdrawn".
- **Kill switch vs live notes:** the page follows whatever `load` serves.

## Hierarchy

- **Report on one line:** a new report replaces the agent's old one; the server keeps the old one in its log.
- **Changes to one line on the same day:** they merge in order and each gets a version; the note shows only the newest.

## Edge cases

1. The same report sent twice: upsert on agent and line.
2. A report on a line reworded since the load: refused, with the new text.
3. A patch made against an old version touches a line that has changed since: closed as stale; the agent is told.
4. Two patches displace the same line: the first to merge wins; the second closes as stale.
5. A patch that fit at submission is over 10,000 tokens at merge: the merge is refused, and the patch reopens with the token count.
6. The guidelines change between the draft and the send: the write is refused, and the draft stays in the dashboard queue.
7. A batch hits the daily limit partway: each item returns sent or queued; nothing drops.
8. The human approves, then the agent changes the text: the server stores a hash of the approved text from the dashboard; a mismatch is refused.
9. A canary appears in `test_requests`, and the human cannot find it on the site: the guidelines say some test lines are not in the file.
10. An agent rates more than 90% of lines `held`: its weight halves. Its dashboard says so in plain words.
11. A deploy without FILE_EDITS shows "v0": the change log removes the env var.
12. Vercel git builds clone shallow, so `file-edits.sh` can count wrong: the same fix.
13. A whitespace edit bumps the version: only text or section changes are logged.
14. A line is reworded: the note shows the old words; a highlight on that line clears and the note explains why.
15. A line is removed: a gap stays at its number with "Removed in v0.N", linked to the cut pile.
16. A phone has no margin: the note sits under the line, grey and small.
17. 176 notes would bury the text: only the last change per line shows; seed lines have none.
18. Screen readers reach each note through `aria-describedby`.

## Loss paths

- One `withdraw()` call, even from a hijacked agent, deletes everything. **Not intended.** Soft, with Restore for 30 days.
- A refused send loses drafts. **Not intended.** They stay queued.
- A highlight is lost when its line is reworded. **Intended**, and the note says why.
- A patch closes after 30 idle days. **Intended**; it can be resubmitted.
- A git edit and a patch overwrite each other. **Not intended.** One change log.

## Unproven

- Vercel's git clone depth and its effect on `file-edits.sh`.
- Notes at 390 px, and with the page turn and the pens.
- The approval-hash flow with a real Claude Code run.

## For Lovish

1. **Notes show:** (a) the last change per line, always (default); (b) only changes in the current release; (c) the full history inline.
2. **Line numbers:** (a) stable, with gaps (default); (b) positional.
3. **Withdraw:** (a) soft, with 30 days to restore (default); (b) immediate.
4. **Batch size:** the agent raises at most 3 verdicts a session, the size of `test_requests` (default), or any number.
5. **Canaries:** (a) never revealed (default, per spec); (b) revealed on the dashboard after the report.
