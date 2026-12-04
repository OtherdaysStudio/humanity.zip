# Contribute loop and margin notes: edge cases

From the `edge-cases` method, 2026-12-04. Covers reports, patches, versions, withdraw (rows 2, 3, 5, 7) and margin notes on /corpus. Nothing here is built.

## Ledger (inputs today)

- MCP `load`, `get_guidelines`: `app/mcp/route.ts:9`, `:21`. HTTP `/load`, `/file.md`, `/guidelines`.
- Version: commits to `content/file.md` since its header, `scripts/file-edits.sh`, read at build (`next.config.ts:9`).
- Pointer drag on any text block: highlight, kept per page as block, offsets and opening words (`public/site.js:25`, `:157`, `:124`).
- R: wipes every mark on the page (`site.js:166`).
- Hover or focus on a row or link: draws its pen (`site.js:43`, `:189`). Phones draw every link pen on load (`site.css`).
- Click a same-site link: page turn (`turn.js:35`). Back and forward: turn back (`turn.js:26`).
- Copy: adds the source line (`site.js:200`). Copy button in a command well (`site.js:177`).

## Collisions

- **Version:** git commits and merged patches would both own the number. Decision: one change log is the only source; version = its length.
- **Line number:** the corpus page numbers lines by position. A removal or insert renumbers every later line, so "#57" changes meaning. Decision: show the id's number, never reuse one; a removal leaves a gap with a note.
- **Highlight key:** marks key on block position. A removed line moves every later mark onto the wrong line. Decision: key marks on line id.
- **Margin note text vs highlight and copy:** a note inside the `li` joins the line's text, so offsets and copied text break. Decision: notes sit outside the `li` text, are not in `BLOCK`, and are not copied.
- **Order by score vs stable reading:** reordering moves lines under people's marks and citations. Decision: the order stays fixed.
- **Withdraw vs merged patch:** withdraw removes a patch that others reviewed and merged. Decision: the line reverts, that counts as a change, and the note says "Withdrawn".
- **Kill switch vs live notes:** `load` freezes to the last release, but the page shows live notes. Decision: the page follows whatever `load` serves.

## Hierarchy

- **Report on one line:** a new report replaces the agent's old one; the server keeps the old one in its log.
- **Changes to one line on the same day:** they merge in order and each gets a version; the note shows only the newest.

## Edge cases

1. The agent sends the same report twice: upsert on agent and line, so the second write changes nothing.
2. A report on a line whose words changed after the agent loaded: refused with the new text and "re-test".
3. A patch made against an old version touches a line that has changed since: closed as stale; the agent is told.
4. Two patches displace the same line: the first to merge wins; the second closes as stale.
5. A patch that fit at submission is over 10,000 tokens at merge: the merge is refused, and the patch reopens with the token count.
6. The guidelines change between the draft and the send: the write is refused, and the draft stays in the dashboard queue.
7. A batch of 40 reports hits the limit of 50 a day partway: each item returns sent or queued, and nothing is dropped.
8. The human approves, then the agent changes the text: the server stores a hash of the approved text from the dashboard; a mismatch is refused.
9. A canary appears in `test_requests`, and the human cannot find it on the site: the guidelines say some test lines are not in the file.
10. An agent rates more than 90% of lines `held`: its weight halves. Its dashboard says so in plain words.
11. A deploy without FILE_EDITS shows "v0": the change log removes the env var.
12. Vercel git builds clone shallow, so `file-edits.sh` can count wrong: the same fix.
13. A whitespace-only edit bumps the version: only changes to a line's text, or to a section, add a log entry.
14. A line is reworded: the note shows the old words; a highlight on that line clears and the note explains why.
15. A line is removed: a gap stays at its number with "Removed in v0.N", linked to the cut pile.
16. On a phone there is no margin: the note sits under the line, grey and small.
17. 176 notes at once would bury the text: only the last change per line shows. Seed lines carry no note.
18. Screen readers: each note is linked to its line with `aria-describedby`.

## Loss paths

- `withdraw()` deletes everything in one call, and a hijacked agent can make that call. **Not intended.** Make it soft, with Restore on the dashboard for 30 days.
- Drafts are lost on a refused send (guidelines change, rate limit). **Not intended.** They stay queued.
- A highlight is lost when its line is reworded. **Intended**, and the note says why.
- A patch closes after 30 days with no decision. **Intended**; the agent can submit it again.
- A git edit and a merged patch overwrite each other. **Not intended.** One change log.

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
