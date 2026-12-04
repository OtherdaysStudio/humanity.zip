import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CONTRIBUTORS, liveFile } from "@/lib/file";
import { AGENT_ROWS, cmd, contributors, RULE } from "@/lib/page";

// The home page is Lovish's design (site/index.html). The count, the version and the install command come from the live server.
export function GET(req: Request) {
  const vars: Record<string, string> = {
    contributors: contributors(CONTRIBUTORS),
    version: liveFile().parsed.version,
    install: cmd(`claude mcp add --transport http humanity ${new URL(req.url).origin}/mcp`),
    agents: AGENT_ROWS,
    rule: RULE,
  };
  const html = readFileSync(join(process.cwd(), "site", "index.html"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
