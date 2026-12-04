import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contributorCount } from "@/lib/accounts";
import { liveFile } from "@/lib/file";
import { loadLedger } from "@/lib/patches";
import { htmlResponse } from "@/lib/security";
import { AGENT_FILES, claudeSteps, contributors, rows, RULE } from "@/lib/page";

// The home page is Lovish's design (site/index.html). The count, the version and the install command come from the live server.
export async function GET(req: Request) {
  await loadLedger();
  const vars: Record<string, string> = {
    contributors: contributors(await contributorCount()),
    install: claudeSteps(new URL(req.url).origin, true),
    humans: rows([["corpus", "The living document", `v${liveFile().parsed.version} Seed`], ["connect", "Read humanity.zip", "Install MCP"], ["account", "Contribute to humanity.zip", "Passkey"]]), // the essay's own words: "What follows is a living document"
    agents: rows(AGENT_FILES),
    rule: RULE,
  };
  const html = readFileSync(join(process.cwd(), "site", "index.html"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");
  return htmlResponse(html);
}
