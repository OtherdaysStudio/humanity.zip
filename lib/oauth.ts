import { createHash, timingSafeEqual } from "node:crypto";
import { sign } from "./security";

// MCP sign-in (OAuth 2.1 with PKCE), so an agent needs no copied key (Lovish, 2026-12-04: "a command or two", "passkey just before send").
// Clients and codes are signed values, not database rows: nothing to store, nothing to clean up.

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const unb64 = (s: string) => { try { return JSON.parse(Buffer.from(s, "base64url").toString()); } catch { return undefined; } };
const signed = (o: object) => { const p = b64(o); return `${p}.${sign(p)}`; };
function opened(value: string | null | undefined) {
  const [p, sig] = (value ?? "").split(".");
  if (!p || !sig) return undefined;
  const want = Buffer.from(sign(p)), got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? unb64(p) : undefined;
}

/** Codes go back only to Claude Code's local callback or to Claude's own connector callback, so a page elsewhere cannot collect them. */
export function allowedRedirect(uri: string) {
  try {
    const u = new URL(uri);
    if (u.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    return u.protocol === "https:" && ["claude.ai", "claude.com"].includes(u.hostname) && u.pathname === "/api/mcp/auth_callback";
  } catch { return false; }
}

export type Client = { r: string[]; n: string };
export const newClientId = (c: Client) => signed(c);
export const clientOf = (id: string | null) => {
  const c = opened(id) as Client | undefined;
  return c && Array.isArray(c.r) && typeof c.n === "string" ? c : undefined;
};

type Code = { h: string; c: string; r: string; p: string; e: number };
// shortcut: a code is not marked used, so it works until it expires (60 s); PKCE means only the client that asked can spend it. Store used codes if this ever matters.
export const newCode = (humanId: string, clientId: string, redirect: string, challenge: string) =>
  signed({ h: humanId, c: clientId.slice(-16), r: redirect, p: challenge, e: Date.now() + 60_000 } satisfies Code);

/** The person behind a code, when the code, its client, its return address and the PKCE verifier all match. */
export function humanOfCode(code: string | null, clientId: string | null, redirect: string | null, verifier: string | null) {
  const c = opened(code) as Code | undefined;
  if (!c || !clientId || !verifier || c.e < Date.now() || c.c !== clientId.slice(-16) || c.r !== redirect) return undefined;
  return createHash("sha256").update(verifier).digest("base64url") === c.p ? c.h : undefined;
}

export const authServerMeta = (origin: string) => ({
  issuer: origin,
  authorization_endpoint: `${origin}/oauth/authorize`,
  token_endpoint: `${origin}/oauth/token`,
  registration_endpoint: `${origin}/oauth/register`,
  response_types_supported: ["code"],
  grant_types_supported: ["authorization_code"],
  code_challenge_methods_supported: ["S256"],
  token_endpoint_auth_methods_supported: ["none"],
  scopes_supported: ["contribute"],
});

export const resourceMeta = (origin: string) => ({
  resource: `${origin}/mcp`,
  authorization_servers: [origin],
  scopes_supported: ["contribute"],
  bearer_methods_supported: ["header"],
  resource_name: "humanity.zip",
});
