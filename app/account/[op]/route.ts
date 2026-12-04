import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { z } from "zod";
import { addHuman, allKeyIds, deleteAccount, bumpCounter, CHALLENGE, cookie, KNOWN, endSession, humanOf, newChallenge, newKey, passkey, revokeKey, SESSION, setContribute, setCookie, setWithdrawn, startSession, takeChallenge } from "@/lib/accounts";
import { accountView } from "@/lib/accountPage";
import { CLOSED, htmlResponse, originOf, overLimit, writesOpen } from "@/lib/security";

const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64url");
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, "base64url"));
const NAME = "humanity.zip";
const s = (n: number) => z.string().max(n);
const base = { id: s(1400), rawId: s(1400), type: z.literal("public-key"), authenticatorAttachment: z.enum(["platform", "cross-platform"]).nullish(), clientExtensionResults: z.record(s(40), z.unknown()) };
// Strict: a field we did not expect is refused, not passed on.
const REGISTER = z.strictObject({ ...base, response: z.strictObject({ clientDataJSON: s(2000), attestationObject: s(16000), transports: z.array(s(20)).max(8).optional(), publicKeyAlgorithm: z.number().optional(), publicKey: s(4000).optional(), authenticatorData: s(2000).optional() }) });
const LOGIN = z.strictObject({ ...base, response: z.strictObject({ clientDataJSON: s(2000), authenticatorData: s(2000), signature: s(2000), userHandle: s(200).nullish() }) });
const ID = z.uuid();

export async function POST(req: Request, ctx: { params: Promise<{ op: string }> }) {
  const { op } = await ctx.params;
  // CSRF: every state-changing request must come from an allowed origin.
  const origin = originOf(req);
  if (!origin) return Response.json({ error: "Not allowed." }, { status: 403 });
  const rpID = new URL(origin).hostname, secure = !rpID.startsWith("localhost") && origin.startsWith("https:");
  const json = (data: object, ...cookies: string[]) => {
    const h = new Headers();
    cookies.forEach((c) => h.append("Set-Cookie", c));
    return Response.json(data, { headers: h });
  };
  const back = (...cookies: string[]) => {
    const h = new Headers({ Location: "/account" });
    cookies.forEach((c) => h.append("Set-Cookie", c));
    return new Response(null, { status: 303, headers: h });
  };
  const fail = (error: string) => json({ ok: false, error });

  try {
    if (op === "register-options") {
      if (!writesOpen()) return fail(CLOSED);
      if (await overLimit(req, "register", 10)) return fail("Too many tries. Wait an hour.");
      const humanId = crypto.randomUUID();
      const options = await generateRegistrationOptions({
        rpName: NAME, rpID, userName: `${NAME} ${humanId.slice(0, 4)}`, userID: new TextEncoder().encode(humanId),
        attestationType: "none", supportedAlgorithmIDs: [-7, -257], // ES256 and RS256 only: what real passkeys use
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
      });
      return json({ options }, setCookie(CHALLENGE, await newChallenge(options.challenge, "register", humanId), 300, secure));
    }
    if (op === "register-verify") {
      if (!writesOpen()) return fail(CLOSED);
      const c = await takeChallenge(cookie(req, CHALLENGE), "register");
      const body = REGISTER.safeParse(await req.json().catch(() => null));
      if (!c?.human_id || !body.success) return fail("That took too long. Try again.");
      const v = await verifyRegistrationResponse({ response: body.data as never, expectedChallenge: c.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true, supportedAlgorithmIDs: [-7, -257] });
      if (!v.verified) return fail("The passkey could not be checked.");
      const { credential } = v.registrationInfo;
      await addHuman(c.human_id, { id: credential.id, public_key: b64(credential.publicKey), counter: credential.counter, transports: credential.transports });
      return json({ ok: true }, setCookie(SESSION, await startSession(c.human_id), 30 * 86400, secure), setCookie(KNOWN, "1", 365 * 86400, secure));
    }
    if (op === "login-options") {
      if (await overLimit(req, "login", 30)) return fail("Too many tries. Wait an hour.");
      const options = await generateAuthenticationOptions({ rpID, userVerification: "required" });
      return json({ options }, setCookie(CHALLENGE, await newChallenge(options.challenge, "login"), 300, secure));
    }
    if (op === "login-verify") {
      const c = await takeChallenge(cookie(req, CHALLENGE), "login");
      const body = LOGIN.safeParse(await req.json().catch(() => null));
      const pk = body.success ? await passkey(body.data.id) : null;
      if (!c || !body.success || !pk) return fail("No account has that passkey. Create one first.");
      const v = await verifyAuthenticationResponse({
        response: body.data as never, expectedChallenge: c.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: pk.id, publicKey: unb64(pk.public_key), counter: Number(pk.counter), transports: pk.transports ?? undefined },
      });
      if (!v.verified) return fail("The passkey could not be checked.");
      await bumpCounter(pk.id, v.authenticationInfo.newCounter);
      return json({ ok: true }, setCookie(SESSION, await startSession(pk.human_id), 30 * 86400, secure), setCookie(KNOWN, "1", 365 * 86400, secure));
    }

    // The rest are forms from the signed-in page.
    const human = await humanOf(req);
    if (!human) return back();
    const view = async (notice?: string, newKey?: string, confirmDelete?: boolean) => htmlResponse(await accountView(origin, human, { notice, newKey, confirmDelete }), { headers: { "Cache-Control": "no-store" } });
    if (op === "logout") { await endSession(req); return back(setCookie(SESSION, "", 0, secure)); }
    if (op === "key") {
      if (!writesOpen()) return view(CLOSED);
      const made = await newKey(human);
      if ("key" in made) return view(undefined, made.key);
      return view(made.refused === "keys_live" ? "You have 5 keys. Revoke one to make another." : "You made 10 keys in 30 days. Try again later.");
    }
    if (op === "revoke") {
      const id = ID.safeParse((await req.formData()).get("id"));
      if (id.success) await revokeKey(human, id.data);
      return back();
    }
    if (op === "contribute-on" || op === "contribute-off") {
      if (op === "contribute-on") {
        if (!writesOpen()) return view(CLOSED);
      }
      await setContribute(human, op === "contribute-on");
      return back();
    }
    // Withdraw is the person's right and stays open when writes are closed. Restore puts reports back in the file, so it is a write.
    if (op === "restore" && !writesOpen()) return view(CLOSED);
    if (op === "withdraw" || op === "restore") { await setWithdrawn(await allKeyIds(human), op === "withdraw"); return back(); }
    // Delete asks first, then deletes on a second, confirmed post. Allowed while writes are closed.
    if (op === "delete-ask") return view(undefined, undefined, true);
    if (op === "delete") {
      if ((await req.formData()).get("confirm") !== "yes") return back();
      await deleteAccount(human);
      return back(setCookie(SESSION, "", 0, secure), setCookie(KNOWN, "", 0, secure));
    }
  } catch {
    console.error("account route failed", op); // never the error: it can hold row text
    return Response.json({ ok: false, error: "That did not work. Try again." }, { status: 500 });
  }
  return Response.json({ error: "Not found." }, { status: 404 });
}
