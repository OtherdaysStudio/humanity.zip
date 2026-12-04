import { connectHtml } from "@/lib/connect";
import { htmlResponse } from "@/lib/security";

// Dynamic: the commands carry the address the reader opened (vercel.app today, humanity.zip later).
export function GET(req: Request) {
  return htmlResponse(connectHtml(new URL(req.url).origin));
}
