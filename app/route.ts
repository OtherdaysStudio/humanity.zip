import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CONTRIBUTORS } from "@/lib/file";
import { contributedLine } from "@/lib/page";

export const dynamic = "force-static";

// The home page is Lovish's design (site/index.html), served as it is apart from the live count.
export function GET() {
  const html = readFileSync(join(process.cwd(), "site", "index.html"), "utf8").replace("{{contributors}}", contributedLine(CONTRIBUTORS));
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
