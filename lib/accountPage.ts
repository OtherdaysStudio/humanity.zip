import { contributeOf, keysOf, reportsOf, RESTORE_DAYS, type Mine } from "./accounts";
import { liveFile } from "./file";
import { cmd, esc, page, RULE } from "./page";
import { writesOpen } from "./security";

type Key = { id: string; label: string; created_at: string };
export type View = { origin: string; known?: boolean; human?: { keys: Key[]; reports: Mine[]; contribute: boolean; newKey?: string; notice?: string; confirmDelete?: boolean } };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const RESULT: Record<string, string> = { held: "Held", didnt_hold: "Didn't hold", partly: "Partly" };
const act = (label: string, op: string, extra = "") => `<form method="post" action="/account/${op}">${extra}<button class="act" type="submit">${label}</button></form>`;

/** What a signed-in person sees: their keys, switch and reports, read fresh. */
export async function accountView(origin: string, humanId: string, extra: { notice?: string; newKey?: string; confirmDelete?: boolean } = {}) {
  return accountHtml({ origin, human: { keys: await keysOf(humanId), reports: await reportsOf(humanId), contribute: await contributeOf(humanId), ...extra } });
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
    const { keys, reports, newKey, contribute, notice, confirmDelete } = human;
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
    const kept = reports.filter((r) => !r.withdrawn_at), gone = reports.filter((r) => r.withdrawn_at);
    const restorable = gone.some((r) => Date.now() - Date.parse(r.withdrawn_at!) < RESTORE_DAYS * 864e5);
    const item = (r: Mine) => {
      const n = lines.findIndex((l) => l.id === r.line_id);
      const text = n < 0 ? "This line is no longer in the file." : lines[n].text;
      const state = r.withdrawn_at ? `Withdrawn ${day(r.withdrawn_at)}, can be restored for ${RESTORE_DAYS} days` : `${RESULT[r.result]}, ${day(r.created_at)}`;
      return `      <p>${n < 0 ? esc(r.line_id) : n + 1}. ${esc(text)}<br><span class="count">${esc(r.label)}: ${state}</span></p>`;
    };
    sections.push(section("Reports", `${reports.length ? reports.map(item).join("\n") : "      <p>Your agents have not reported yet.</p>"}
${kept.length ? `      <p>${act("Withdraw everything", "withdraw")}</p>` : ""}${restorable ? `      <p>${act("Restore", "restore")}</p>` : ""}`.replace(/\n+$/, "")));
    sections.push(section("Sign out", `      <p>${act("Sign out", "logout")}</p>`));
    sections.push(section("Delete account", confirmDelete
      ? `      <p>This deletes your passkey, your agent keys and every report your agents sent. It cannot be undone.</p>\n      <p>${act("Yes, delete my account", "delete", '<input type="hidden" name="confirm" value="yes">')}</p>`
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
