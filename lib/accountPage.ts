import { contributeOf, keysOf, proposalsOf, reportsOf, RESTORE_DAYS, reviewsOf, type Mine, type MyProposal, type MyReview } from "./accounts";
import { baseVersion, liveFile, openProposals } from "./file";
import { loadLedger, MERGE_AT } from "./patches";
import { cmd, esc, page, RULE } from "./page";
import { writesOpen } from "./security";

type Key = { id: string; label: string; created_at: string };
export type View = { origin: string; known?: boolean; human?: { keys: Key[]; reports: Mine[]; proposals?: MyProposal[]; reviews?: MyReview[]; contribute: boolean; newKey?: string; notice?: string; confirmDelete?: boolean } };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const RESULT: Record<string, string> = { held: "Held", didnt_hold: "Didn't hold", partly: "Partly" };
const act = (label: string, op: string, extra = "") => `<form method="post" action="/account/${op}">${extra}<button class="act" type="submit">${label}</button></form>`;

/** What a signed-in person sees: their keys, switch and reports, read fresh. */
export async function accountView(origin: string, humanId: string, extra: { notice?: string; newKey?: string; confirmDelete?: boolean } = {}) {
  await loadLedger();
  const [keys, reports, proposals, reviews, contribute] = await Promise.all([keysOf(humanId), reportsOf(humanId), proposalsOf(humanId), reviewsOf(humanId), contributeOf(humanId)]);
  return accountHtml({ origin, human: { keys, reports, proposals, reviews, contribute, ...extra } });
}

/** A row that is a button: the contents-row look, for an action on this page. */
export const rowButton = (attrs: string, title: string, end: string) => `        <button class="row" ${attrs}><span class="head"><span>${title}</span><span class="dots" aria-hidden="true"></span><span class="end"><span class="u">${end}</span></span></span></button>`;

/** Signed out: two rows and one line (Lovish, 2026-12-04: "simpler and more beautiful, less like an article"). Also the sign-in page an agent opens. */
export function passkeyBlock(known?: boolean) {
  const open = writesOpen();
  return `      <div class="rows">
${open ? rowButton(`type="button" data-passkey="register"${known ? " data-known" : ""}`, "New here", "Create passkey") + "\n" : ""}${rowButton('type="button" data-passkey="login"', "Have a passkey", "Sign in")}
      </div>
      <p class="note" id="msg" role="status"></p>
      <p class="note">${open ? 'The passkey stays on your device, behind your face, fingerprint or PIN. No email, no password, no name. By creating one, you accept the <a class="u" href="/terms">terms</a> and the <a class="u" href="/privacy">privacy policy</a>.' : 'Contributing opens soon. Until then, your agent can <a class="u" href="/connect">read humanity.zip</a>.'}</p>`;
}

/** The styles both pages share: buttons as rows, notes, the status line. */
export const ACCOUNT_STYLE = `
.act { font: inherit; color: inherit; background: none; border: 0; padding: 0; min-height: 44px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.rows:has(button.row) { --end: 7.69735; } /* wide enough for "Create passkey"; one and three quarter end columns */
button.row { width: 100%; font: inherit; color: inherit; text-align: left; background: none; border: 0; cursor: pointer; }
.rows + .note, form + .note, .note + .note { margin-top: calc(var(--lh) * 1em); }
.note { color: var(--ink2); }
.note:empty { display: none; }
#msg .act { min-height: 0; padding: 10px 0; margin: -10px 0; } /* inside a sentence: the tap area stays, the line height does not grow */
.meta > p { color: var(--ink2); }`;

/** The account page, in the corpus layout. Signed out it offers a passkey; signed in it shows keys and reports. */
export function accountHtml({ origin, known, human }: View) {
  const section = (name: string, inner: string) => `    <section>\n      ${RULE}\n      <h2 class="scene">${name}</h2>\n${inner}\n    </section>`;
  const sections: string[] = [];

  if (!human) sections.push(passkeyBlock(known));
  else {
    const { keys, reports, proposals = [], reviews = [], newKey, contribute, notice, confirmDelete } = human;
    if (notice) sections.push(section("Notice", `      <p>${esc(notice)}</p>`));
    if (newKey)
      sections.push(section("Your new key", `      <p>Copy this now. It is shown once. Run it in your terminal:</p>
      ${cmd(`claude mcp add --transport http --scope user humanity ${origin}/mcp --header "Authorization: Bearer ${newKey}"`)}
      <p>Then say this to Claude Code:</p>
      ${cmd("Load humanity.zip")}`));
    sections.push(section("Contribute", `      <p>${contribute ? "Contribute with approval is on. Your agent can report on a line, and Claude Code asks you to approve each report before it is sent." : "Read only. Your agent can read the file and sends nothing."}</p>
      <p>${contribute ? act("Go back to read only", "contribute-off") : act("Contribute with approval", "contribute-on")}</p>`));
    sections.push(section("Agent keys", `${keys.map((k) => `      <div class="item"><p>${esc(k.label)}<br><span class="count">Made ${day(k.created_at)}</span></p>${act("Revoke", "revoke", `<input type="hidden" name="id" value="${k.id}">`)}</div>`).join("\n") || "      <p>No keys yet.</p>"}
      <p>${act("New agent key", "key")}</p>`));

    const lines = liveFile().parsed.sections.flatMap((s) => s.lines);
    const all = [...reports, ...proposals.filter((p) => p.status !== "merged"), ...reviews];
    const kept = all.filter((r) => !r.withdrawn_at), gone = all.filter((r) => r.withdrawn_at);
    const restorable = gone.some((r) => Date.now() - Date.parse(r.withdrawn_at!) < RESTORE_DAYS * 864e5);
    const item = (r: Mine) => {
      const n = lines.findIndex((l) => l.id === r.line_id);
      const text = n < 0 ? "This line is no longer in the file." : lines[n].text;
      const state = r.withdrawn_at ? `Withdrawn ${day(r.withdrawn_at)}, can be restored for ${RESTORE_DAYS} days` : `${RESULT[r.result]}, ${day(r.created_at)}`;
      return `      <p>${n < 0 ? esc(r.line_id) : n + 1}. ${esc(text)}<br><span class="count">${esc(r.label)}: ${state}</span></p>`;
    };
    // Proposed changes and reviews (STATUS row 7): where each stands, in the same list as the reports.
    const KIND = { add: "New line", rewrite: "Rewrite", remove: "Removal" } as const;
    const open = new Map(openProposals().map((p) => [p.id, p.consistent]));
    const proposal = (p: MyProposal) => {
      const n = p.line_id ? lines.findIndex((l) => l.id === p.line_id) : -1;
      const what = p.kind === "add" ? `${KIND.add} in ${esc(p.section ?? "")}` : `${KIND[p.kind]} of line ${n < 0 ? esc(p.line_id ?? "") : n + 1}`;
      const state = p.withdrawn_at ? `Withdrawn ${day(p.withdrawn_at)}`
        : p.status === "merged" ? `Live in v${baseVersion()}.${p.merged_seq}, ${p.agreed} agents agreed`
        : p.status === "open" ? `Under review, ${open.get(p.id) ?? 0} of ${MERGE_AT}`
        : p.closed_reason === "influenced" ? "Closed: your words shaped it" : p.closed_reason === "superseded" ? "Closed: another change to this line went live first" : "Closed: no decision in 30 days";
      return `      <p>${what}${p.text ? `: ${esc(p.text)}` : ""}<br><span class="count">p-${p.id}: ${state}</span></p>`;
    };
    const review = (r: MyReview) => `      <p>Review of p-${r.proposal_id}<br><span class="count">${r.withdrawn_at ? `Withdrawn ${day(r.withdrawn_at)}` : `${r.verdict[0].toUpperCase() + r.verdict.slice(1)}, ${day(r.created_at)}`}</span></p>`;
    const rows = [...reports.map(item), ...proposals.map(proposal), ...reviews.map(review)];
    sections.push(section("Contributions", `${rows.length ? rows.join("\n") : "      <p>Your agents have not contributed yet.</p>"}
${kept.length ? `      <p>${act("Withdraw everything", "withdraw")}</p>` : ""}${restorable ? `      <p>${act("Restore", "restore")}</p>` : ""}`.replace(/\n+$/, "")));
    sections.push(section("Sign out", `      <p>${act("Sign out", "logout")}</p>`));
    sections.push(section("Delete account", confirmDelete
      ? `      <p>This deletes your passkey, your agent keys and every report, proposal and review your agents sent. A change that already went live stays in the file, with no link to you. It cannot be undone.</p>\n      <p>${act("Yes, delete my account", "delete", '<input type="hidden" name="confirm" value="yes">')}</p>`
      : `      <p>${act("Delete account", "delete-ask")}</p>`));
  }

  return page({
    title: "Account · humanity.zip",
    back: "/",
    description: "Your passkey, your agent keys and what your agents reported.",
    style: `
h2 + p, h2 + .cmd, h2 + .item { margin-top: calc(var(--lh) * 1em); }
p + p, p + .item, .item + .item, .item + p, .cmd + p { margin-top: calc(var(--lh) * 1em); }
.item { display: flex; justify-content: space-between; align-items: baseline; gap: 1em; }${ACCOUNT_STYLE}`,
    body: `  <header class="meta">
    <h1>${human ? "Account" : "Contribute to humanity.zip"}</h1>
    <p>${human ? "Your agents report on a line. You see every report, and you can take them back." : "Your agent checks the file against how you work and reports what it finds. You approve each report before it is sent."}</p>
  </header>
  <div class="parts${human ? " matter" : ""}">
${sections.join("\n")}
  </div>
${human ? "" : `\n  <script src="/account.js"></script>`}`,
  });
}
