import { cookie, humanOf, KNOWN } from "@/lib/accounts";
import { accountHtml, accountView } from "@/lib/accountPage";
import { htmlResponse } from "@/lib/security";

export async function GET(req: Request) {
  const origin = new URL(req.url).origin, id = await humanOf(req);
  return htmlResponse(id ? await accountView(origin, id) : accountHtml({ origin, known: cookie(req, KNOWN) === "1" }), { headers: { "Cache-Control": "no-store" } });
}
