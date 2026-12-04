import { createHash, createHmac } from "node:crypto";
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

/** Counts this attempt, and says whether the caller is over `max` in the last hour. The IP is stored only as a keyed hash. */
export async function overLimit(req: Request, kind: string, max: number) {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "none";
  const ip_hash = createHmac("sha256", SECRET()).update(ip).digest("hex");
  await db().from("attempts").insert({ kind, ip_hash });
  const r = await db().from("attempts").select("id", { count: "exact", head: true }).eq("kind", kind).eq("ip_hash", ip_hash).gte("at", new Date(Date.now() - 36e5).toISOString());
  return (r.count ?? 0) > max;
}

/** An HTML response with the site's security headers. Inline scripts are allowed by hash, so an injected script would not run. */
export function htmlResponse(html: string, init: { status?: number; headers?: HeadersInit } = {}) {
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(" ")}`.trim(),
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
