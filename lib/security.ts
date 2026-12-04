import { createHmac } from "node:crypto";
import { db } from "./db";

/** The only origins a state-changing request may come from. The dev origin exists only where HZ_DEV_ORIGIN is set (never on Vercel). */
export const origins = () => ["https://humanity.zip", process.env.HZ_DEV_ORIGIN].filter(Boolean) as string[];
export const originOf = (req: Request) => {
  const o = req.headers.get("origin");
  return o && origins().includes(o) ? o : undefined;
};

/** Kill switch: accounts are made and reports written only while WRITES_OPEN is exactly "true". Unset means closed. */
export const writesOpen = () => process.env.WRITES_OPEN === "true";
export const CLOSED = "Writes are closed.";

const SECRET = () => (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)!;
/** A keyed signature, for values the server hands out and must recognise later (sign-in clients and codes). */
export const sign = (value: string) => createHmac("sha256", SECRET()).update("oauth:" + value).digest("base64url");

/** An IPv4 address as it is; an IPv6 address as its /64 (a home gets a whole /64, so one address per request would dodge the limit). */
export function ipBucket(ip: string) {
  if (!ip.includes(":")) return ip;
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [], right = tail ? tail.split(":") : [];
  const all = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return all.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

/** Says whether the caller already made `max` attempts of this kind in the last hour. Only an attempt under the limit is written, so a refused request writes nothing. The IP is stored only as a keyed hash. */
export async function overLimit(req: Request, kind: string, max: number) {
  // Only x-real-ip: Vercel sets it, and humanity.zip has no proxy in front. x-forwarded-for can be forged. No trusted IP means no request (the route answers with its generic error).
  // Off Vercel (next start on a laptop) there is no proxy to set it, so every local request counts as one caller.
  const ip = req.headers.get("x-real-ip") ?? (process.env.VERCEL ? null : "127.0.0.1");
  if (!ip) throw new Error("no ip");
  const ip_hash = createHmac("sha256", SECRET()).update(ipBucket(ip)).digest("hex");
  // Count and record in one SQL call under a lock, so a burst of parallel requests cannot all pass.
  const r = await db().rpc("take_attempt", { p_kind: kind, p_ip_hash: ip_hash, p_max: max });
  return r.error ? true : r.data === true; // fail closed
}

/** An HTML response with the site's security headers. Scripts load from 'self' only: there are no inline scripts, so an injected one would not run. */
export function htmlResponse(html: string, init: { status?: number; headers?: HeadersInit } = {}) {
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // the pages carry their own <style> blocks
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const h = new Headers(init.headers);
  h.set("Content-Type", "text/html; charset=utf-8");
  h.set("Content-Security-Policy", csp);
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return new Response(html, { status: init.status, headers: h });
}
