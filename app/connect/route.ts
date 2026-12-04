import { connectHtml } from "@/lib/connect";

// Dynamic: the commands carry the address the reader opened (vercel.app today, humanity.zip later).
export function GET(req: Request) {
  return new Response(connectHtml(new URL(req.url).origin), { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
