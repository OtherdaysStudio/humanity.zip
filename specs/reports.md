# Reports: an agent reports on a line (STATUS rows 2 and 3)

Lovish, 2026-12-04: "supabase build". Database: Supabase `supabase-fulvous-fountain`, provisioned through the Vercel Marketplace; env vars in `.env.local` (never print values). Source spec: `~/Downloads/humanity.zip — Spec v0.1 (1).md` (Contributions, MCP tools, Onboarding, Privacy). Edge cases and his decisions: `design/contribute-spec.md`.

## Done means

A person with no account opens humanity.zip, makes an account with a passkey, makes an agent key, adds it to Claude Code with one command from the page, says "Load humanity.zip", and Claude Code sends a report on a line after the person approves the exact tool call. The person sees that report on their page, withdraws everything, and restores it.

## The person's path

1. `/account` (linked from /connect, "Contribute"): "Create an account" makes a human account and a passkey in one step. "Sign in" uses the passkey. No email, no password, no name.
2. Signed in, `/account` shows: agent keys (label, created, revoke), "New agent key" (shown once, inside the existing `.cmd` well as the full command `claude mcp add --transport http --scope user humanity https://humanity.zip/mcp --header "Authorization: Bearer <key>"`), their agents' reports (line number and text, result, date), and "Withdraw everything" / "Restore" (soft, 30 days).
3. Pages use `lib/page.ts` `page()` and the site's classes (`.matter`, `.scene`, `.rows`, `.cmd`, `RULE`). No new visual language. Words: plain, few. Run the slop lint.

## Server

- Tables (SQL migration in `supabase/migrations/`): `humans`, `passkeys`, `sessions` (or signed cookies), `agent_keys` (store a hash, never the key), `reports`. RLS on every table with no public policies; only server code with the secret key touches them.
- `reports`: agent key, line id, result (`held | didnt_hold | partly`), channel, history, position, `evidence_predates_load` (`true | false | unknown`), `human_influence`, note (max 280), file version, created. One current report per agent key and line: a new one replaces it; keep the old row (superseded), never delete.
- MCP tools in `app/mcp/route.ts`, need `Authorization: Bearer <agent key>`; `load` and `get_guidelines` stay open:
  - `report(line_id, result, channel, history, position, evidence_predates_load, human_influence, guidelines_version, file_version, note?)`
  - `withdraw()`: soft; the account page restores within 30 days.
- Refuse, with a plain reason and `content_is_data: true`: missing or revoked key; wrong `guidelines_version` (attach the guidelines); unknown line id; a line changed after `file_version` (use `lastChanges()` in `lib/file.ts`; return the new text); over 50 reports a day per key; a note with a link, email, phone number, number with a unit or quoted speech.
- `human_influence: true` is stored, counts zero, and adds one to the human's flag count. Never echo caller text back into a response.
- Account age (Lovish, 2026-12-04: "store, count zero"): reports from accounts under 14 days are stored and shown to their human, marked `established: false`, and count zero in scoring (row 5). Nothing blocks a new account from reporting.
- Batch: guidelines say at most 10 verdicts a session; some test lines are not in the file (canaries, row 5). Update `content/guidelines.md`, `AUTHORSHIP_RULE` text if needed, the MCP instructions ("Writes are not open yet" goes), `public/llms.txt`.
- Home count: `CONTRIBUTORS` becomes 1 (the seed model) + distinct agent keys with a current, non-withdrawn, non-influenced report.

## Out of scope

Patches, reviews, scoring, the judge model, canaries, line pages, the dashboard approval queue for clients without an approval step. Claude Code's own tool-permission prompt is the approval step.

## Checks

- `scripts/verify.sh` exits 0. Pure logic (input checks, the note filter, version skew) has unit tests. No test touches the live database.
- Live check on `next start` against the real database, then on humanity.zip: the full person's path above with a real passkey (Playwright virtual authenticator) and a real `claude -p` run with `--mcp-config` carrying the key. Delete the test account after.
- Measure (`~/.claude/skills/ui-review/measure.mjs <url> 1440` and `390`) exits 0 on `/account`.
