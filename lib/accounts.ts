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
export const RESTORE_DAYS = 30;

export const cookie = (req: Request, name: string) =>
  req.headers.get("cookie")?.split(/;\s*/).map((p) => p.split("=")).find(([k]) => k === name)?.[1]; // our values are url-safe
export const setCookie = (name: string, value: string, maxAge: number, secure: boolean) =>
  `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;

/** The home page count: the seed model, plus each agent key with a current, kept, uninfluenced report. */
export async function contributorCount() {
  const r = await db().rpc("contributor_count");
  return r.error ? CONTRIBUTORS : CONTRIBUTORS + (r.data as number); // the home page never fails on the database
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
  ok(await db().from("humans").insert({ id: humanId }));
  ok(await db().from("passkeys").insert({ ...passkey, human_id: humanId }));
}
export const setContribute = async (humanId: string, on: boolean) => ok(await db().from("humans").update({ contribute: on }).eq("id", humanId));
export const contributeOf = async (humanId: string) => ok(await db().from("humans").select("contribute").eq("id", humanId).maybeSingle())?.contribute === true;
export const passkey = async (id: string) =>
  ok(await db().from("passkeys").select("id, human_id, public_key, counter, transports").eq("id", id).maybeSingle());
export const bumpCounter = async (id: string, counter: number) => ok(await db().from("passkeys").update({ counter }).eq("id", id));

// Agent keys: the key is shown once; only its hash is kept.
export const MAX_KEYS = 5;
/** Undefined when the person already holds 5 live keys. */
export async function newKey(humanId: string) {
  if ((await keysOf(humanId)).length >= MAX_KEYS) return;
  const key = "hz_" + randomBytes(32).toString("base64url");
  const count = (await db().from("agent_keys").select("id", { count: "exact", head: true }).eq("human_id", humanId)).count ?? 0;
  ok(await db().from("agent_keys").insert({ human_id: humanId, label: `Key ${count + 1}`, key_hash: sha(key) }));
  return key;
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

/** Soft withdraw and restore. `keyIds`: one agent's key, or all of a person's. Restore reaches back 30 days from the withdrawal. */
export async function setWithdrawn(keyIds: string[], on: boolean) {
  if (!keyIds.length) return;
  const q = db().from("reports").update({ withdrawn_at: on ? at(0) : null }).in("agent_key_id", keyIds);
  ok(await (on ? q.is("withdrawn_at", null) : q.gte("withdrawn_at", at(-RESTORE_DAYS * DAY))));
}
export const allKeyIds = async (humanId: string) =>
  (ok(await db().from("agent_keys").select("id").eq("human_id", humanId)) ?? []).map((k) => k.id as string); // revoked keys too: their reports are still the person's

export const reportsToday = async (keyId: string) =>
  (await db().from("reports").select("id", { count: "exact", head: true }).eq("agent_key_id", keyId).gte("created_at", at(-DAY))).count ?? 0;
