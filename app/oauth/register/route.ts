import { allowedRedirect, newClientId } from "@/lib/oauth";

// Dynamic client registration (RFC 7591), as Claude Code does it on first sign-in. Nothing is stored: the client id is the signed request.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const r: unknown = body?.redirect_uris;
  if (!Array.isArray(r) || !r.length || r.length > 5 || !r.every((u) => typeof u === "string" && u.length < 300 && allowedRedirect(u)))
    return Response.json({ error: "invalid_redirect_uri", error_description: "Only Claude Code and Claude can sign in to humanity.zip." }, { status: 400 });
  const n = typeof body.client_name === "string" ? body.client_name.slice(0, 40) : "Your agent";
  return Response.json({
    client_id: newClientId({ r, n }), client_name: n, redirect_uris: r,
    token_endpoint_auth_method: "none", grant_types: ["authorization_code"], response_types: ["code"],
  }, { status: 201 });
}
