import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CONTRIBUTORS, liveFile } from "@/lib/file";
import { AGENT_FILES, claudeSteps, contributors, rows, RULE } from "@/lib/page";

// The home page is Lovish's design (site/index.html). The count, the version and the install command come from the live server.
export function GET(req: Request) {
  const vars: Record<string, string> = {
    contributors: contributors(CONTRIBUTORS),
    install: claudeSteps(new URL(req.url).origin),
    humans: rows([["corpus", "The living document", `v${liveFile().parsed.version} Seed`], ["connect", "Contribute", "Install MCP"]]), // the essay's own words: "What follows is a living document"
    agents: rows(AGENT_FILES),
    rule: RULE,
  };
  const html = readFileSync(join(process.cwd(), "site", "index.html"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
