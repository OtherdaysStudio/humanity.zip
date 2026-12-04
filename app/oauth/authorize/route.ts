import { cookie, humanOf, KNOWN, setContribute } from "@/lib/accounts";
import { ACCOUNT_STYLE, passkeyBlock, rowButton } from "@/lib/accountPage";
import { clientOf, newCode } from "@/lib/oauth";
import { esc, page } from "@/lib/page";
import { CLOSED, htmlResponse, originOf, writesOpen } from "@/lib/security";

// The page an agent opens when it first sends: a passkey, then Allow (Lovish, 2026-12-04: "ask for approval/passkey just before send").

type Ask = { clientId: string; name: string; redirect: string; state: string; challenge: string };

/** The request, when every part of it is valid. A bad request never redirects: its return address is not trusted yet. */
function askOf(p: URLSearchParams | FormData): Ask | undefined {
  const g = (k: string) => { const v = p.get(k); return typeof v === "string" ? v : ""; };
  const client = clientOf(g("client_id"));
  if (!client || !client.r.includes(g("redirect_uri"))) return undefined;
  if ((p instanceof URLSearchParams && (g("response_type") !== "code" || g("code_challenge_method") !== "S256")) || !/^[\w-]{43}$/.test(g("code_challenge"))) return undefined;
  const name = client.n.replace(/\s*\(.*\)\s*$/, "") || "Your agent"; // Claude Code registers as "Claude Code (<server>)"
  return { clientId: g("client_id"), name, redirect: g("redirect_uri"), state: g("state").slice(0, 500), challenge: g("code_challenge") };
}

const back = (a: Ask, q: Record<string, string>) => {
  const u = new URL(a.redirect);
  for (const [k, v] of Object.entries({ ...q, ...(a.state ? { state: a.state } : {}) })) u.searchParams.set(k, v);
  return u.toString();
};

const view = (lead: string, inner: string, script = false, refresh?: string) =>
  htmlResponse(page({
    title: "Contribute to humanity.zip",
    description: "Sign in so your agent can send reports.",
    style: ACCOUNT_STYLE,
    body: `  <header class="meta">
    <h1>Contribute to humanity.zip</h1>
    <p>${lead}</p>
  </header>
  <div class="parts">
${inner}
  </div>${script ? `\n  <script src="/account.js"></script>` : ""}`,
  }).replace("</head>", refresh ? `<meta http-equiv="refresh" content="0;url=${esc(refresh)}">\n</head>` : "</head>"), { headers: { "Cache-Control": "no-store" } });

const bad = () => view("This sign-in link is not valid. Start again from your agent.", "");

export async function GET(req: Request) {
  const a = askOf(new URL(req.url).searchParams);
  if (!a) return bad();
  const lead = `${esc(a.name)} asks to send reports for you. You approve each report before it is sent.`;
  if (!(await humanOf(req))) return view(lead, passkeyBlock(cookie(req, KNOWN) === "1"), true);
  const fields = ([["client_id", a.clientId], ["redirect_uri", a.redirect], ["state", a.state], ["code_challenge", a.challenge]] as const)
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("");
  return view(lead, `      <form method="post" action="/oauth/authorize">${fields}
      <div class="rows">
${rowButton('type="submit" name="decision" value="allow"', "Contribute", "Approve")}
${rowButton('type="submit" name="decision" value="deny"', "Not now", "Cancel")}
      </div>
      </form>
      <p class="note">You can turn this off, or revoke the key, on your <a class="u" href="/account">account page</a>.</p>`);
}

export async function POST(req: Request) {
  if (!originOf(req)) return bad();
  const f = await req.formData().catch(() => null);
  const a = f && askOf(f);
  const human = await humanOf(req);
  if (!a || !human) return bad();
  if (f.get("decision") !== "allow") return view("Cancelled. Nothing was sent.", "", false, back(a, { error: "access_denied" }));
  if (!writesOpen()) return view(CLOSED, "");
  await setContribute(human, true);
  const to = back(a, { code: newCode(human, a.clientId, a.redirect, a.challenge), iss: new URL(req.url).origin });
  return view(`Allowed. Going back to ${esc(a.name)}.`, `      <p class="note"><a class="u" href="${esc(to)}">Go back now</a></p>`, false, to);
}
