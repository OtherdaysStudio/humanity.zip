import { newKey } from "@/lib/accounts";
import { humanOfCode } from "@/lib/oauth";

const no = (error: string, error_description: string) => Response.json({ error, error_description }, { status: 400, headers: { "Cache-Control": "no-store" } });

// The code from the sign-in page becomes an agent key. The key is the access token: it does not expire, and revoking it on the account page asks the agent to sign in again.
export async function POST(req: Request) {
  const f = await req.formData().catch(() => null);
  if (!f || f.get("grant_type") !== "authorization_code") return no("unsupported_grant_type", "Only authorization_code is supported.");
  const human = humanOfCode(f.get("code") as string | null, f.get("client_id") as string | null, f.get("redirect_uri") as string | null, f.get("code_verifier") as string | null);
  if (!human) return no("invalid_grant", "The sign-in code is wrong or expired. Sign in again.");
  const made = await newKey(human);
  if (!("key" in made)) return no("invalid_grant", made.refused === "keys_live" ? "This account has 5 agent keys. Revoke one on humanity.zip/account, then sign in again." : "This account made 10 keys in 30 days. Try again later.");
  return Response.json({ access_token: made.key, token_type: "Bearer", scope: "contribute" }, { headers: { "Cache-Control": "no-store" } });
}
