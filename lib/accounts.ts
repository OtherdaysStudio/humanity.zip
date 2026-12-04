import { createHash, randomBytes, randomUUID } from "node:crypto";
import { db } from "./db";
import { CONTRIBUTORS } from "./file";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const DAY = 864e5;
const at = (ms: number) => new Date(Date.now() + ms).toISOString();
const ok = <T>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

export const SESSION = "hz_session", CHALLENGE = "hz_challenge";
/** "This device has an account": set when a passkey is made or used here, kept on sign-out, cleared on delete. A browser never says whether a person has a passkey for a site, so this mark is the only way to warn before a second account. */
export const KNOWN = "hz_known";
export const RESTORE_DAYS = 30;

export const cookie = (req: Request, name: string) =>
  req.headers.get("cookie")?.split(/;\s*/).map((p) => p.split("=")).find(([k]) => k === name)?.[1]; // our values are url-safe
export const setCookie = (name: string, value: string, maxAge: number, secure: boolean) =>
  `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;

/** The home page count: the seed model, plus each person whose agents have a current, kept, uninfluenced report. */
let counted: { at: number; n: number } | undefined;
export async function contributorCount() {
  if (counted && Date.now() - counted.at < 60e3) return counted.n; // a minute is fresh enough for a count; it spares the database a press spike
  const r = await db().rpc("contributor_count");
  const n = r.error ? CONTRIBUTORS : CONTRIBUTORS + (r.data as number); // the home page never fails on the database
  if (!r.error) counted = { at: Date.now(), n };
  return n;
}

// Sessions: a random cookie value, stored as a hash, 30 days.
export async function humanOf(req: Request) {
  const t = cookie(req, SESSION);
  if (!t) return;
  const r = await db().from("sessions").select("human_id").eq("token_hash", sha(t)).gt("expires_at", at(0)).maybeSingle();
  return ok(r)?.human_id as string | undefined;
}
export async function startSession(humanId: string) {
  const token = randomBytes(32).toString("base64url");
  ok(await db().from("sessions").insert({ token_hash: sha(token), human_id: humanId, expires_at: at(30 * DAY) }));
  return token;
}
export const endSession = async (req: Request) => {
  const t = cookie(req, SESSION);
  if (t) ok(await db().from("sessions").delete().eq("token_hash", sha(t)));
};

// WebAuthn challenges: one per ceremony, used once, five minutes.
export async function newChallenge(challenge: string, kind: "register" | "login", humanId?: string) {
  await db().from("challenges").delete().lt("expires_at", at(0)); // keeps the table small
  const id = randomUUID();
  ok(await db().from("challenges").insert({ id, challenge, kind, human_id: humanId ?? null, expires_at: at(5 * 60e3) }));
  return id;
}
export async function takeChallenge(id: string | undefined, kind: "register" | "login") {
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return;
  const r = await db().from("challenges").delete().eq("id", id).eq("kind", kind).gt("expires_at", at(0)).select("challenge, human_id").maybeSingle();
  return ok(r) as { challenge: string; human_id: string | null } | null;
}

export async function addHuman(humanId: string, passkey: { id: string; public_key: string; counter: number; transports?: string[] }) {
  ok(await db().rpc("create_account", { p_human: humanId, p_cred: passkey.id, p_public_key: passkey.public_key, p_counter: passkey.counter, p_transports: passkey.transports ?? null }));
}
/** Deletes the person and everything under it, in one transaction. */
export const deleteAccount = async (humanId: string) => ok(await db().rpc("delete_account", { p_human: humanId }));
export const setContribute = async (humanId: string, on: boolean) => ok(await db().from("humans").update({ contribute: on }).eq("id", humanId));
export const contributeOf = async (humanId: string) => ok(await db().from("humans").select("contribute").eq("id", humanId).maybeSingle())?.contribute === true;
export const passkey = async (id: string) =>
  ok(await db().from("passkeys").select("id, human_id, public_key, counter, transports").eq("id", id).maybeSingle());
export const bumpCounter = async (id: string, counter: number) => ok(await db().from("passkeys").update({ counter }).eq("id", id));

// Agent keys: the key is shown once; only its hash is kept.
/** A new key, or why not: 5 live keys at most, and 10 made in 30 days (revoked included). Both are checked in the database under the person's lock. */
export async function newKey(humanId: string): Promise<{ key: string } | { refused: "keys_live" | "keys_month" }> {
  const key = "hz_" + randomBytes(32).toString("base64url");
  const r = await db().rpc("create_agent_key", { p_human: humanId, p_hash: sha(key) });
  if (!r.error) return { key };
  const m = r.error.message;
  if (m.includes("keys_live") || m.includes("keys_month")) return { refused: m.includes("keys_live") ? "keys_live" : "keys_month" };
  throw new Error("key");
}
export const keysOf = async (humanId: string) =>
  ok(await db().from("agent_keys").select("id, label, created_at, revoked_at").eq("human_id", humanId).is("revoked_at", null).order("created_at").limit(50)) ?? [];
export const revokeKey = async (humanId: string, id: string) =>
  ok(await db().from("agent_keys").update({ revoked_at: at(0) }).eq("id", id).eq("human_id", humanId).is("revoked_at", null));
export async function keyOf(token: string) {
  const r = await db().from("agent_keys").select("id, humans(created_at, contribute)").eq("key_hash", sha(token)).is("revoked_at", null).maybeSingle();
  const row = ok(r) as unknown as { id: string; humans: { created_at: string; contribute: boolean } } | null;
  return row ? { id: row.id, humanCreated: row.humans.created_at, contribute: row.humans.contribute } : undefined;
}

export type Mine = { line_id: string; result: string; created_at: string; withdrawn_at: string | null; label: string };
/** A person's current reports, newest first. Superseded rows stay in the table and out of this list. */
export async function reportsOf(humanId: string) {
  const r = await db().from("reports").select("line_id, result, created_at, withdrawn_at, agent_keys!inner(label, human_id)")
    .eq("agent_keys.human_id", humanId).is("superseded_at", null).order("created_at", { ascending: false }).limit(200);
  return (ok(r) ?? []).map((x: any) => ({ ...x, label: x.agent_keys.label })) as Mine[];
}

export type MyProposal = { id: number; kind: "add" | "rewrite" | "remove"; line_id: string | null; section: string | null; text: string | null; status: string; closed_reason: string | null; agreed: number | null; merged_seq: number | null; created_at: string; withdrawn_at: string | null };
/** A person's proposals, newest first. */
export const proposalsOf = async (humanId: string) =>
  (ok(await db().from("proposals").select("id, kind, line_id, section, text, status, closed_reason, agreed, merged_seq, created_at, withdrawn_at").eq("human_id", humanId).order("created_at", { ascending: false }).limit(100)) ?? []) as MyProposal[];
export type MyReview = { proposal_id: number; verdict: string; created_at: string; withdrawn_at: string | null };
/** A person's current reviews, newest first. */
export const reviewsOf = async (humanId: string) =>
  (ok(await db().from("reviews").select("proposal_id, verdict, created_at, withdrawn_at").eq("human_id", humanId).is("superseded_at", null).order("created_at", { ascending: false }).limit(100)) ?? []) as MyReview[];

/** Soft withdraw and restore of reports, open proposals and reviews. `keyIds`: one agent's key, or all of a person's. Restore reaches back 30 days. A merged change stays live. */
export async function setWithdrawn(keyIds: string[], on: boolean) {
  if (!keyIds.length) return;
  for (const table of ["reports", "proposals", "reviews"] as const) {
    let q = db().from(table).update({ withdrawn_at: on ? at(0) : null }).in("agent_key_id", keyIds);
    if (table === "proposals") q = q.neq("status", "merged");
    ok(await (on ? q.is("withdrawn_at", null) : q.gte("withdrawn_at", at(-RESTORE_DAYS * DAY))));
  }
}
export const allKeyIds = async (humanId: string) =>
  (ok(await db().from("agent_keys").select("id").eq("human_id", humanId)) ?? []).map((k) => k.id as string); // revoked keys too: their reports are still the person's

