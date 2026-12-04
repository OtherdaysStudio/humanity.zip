import { esc, page } from "./page";

/** The install page, in the corpus layout. Every address is the one the reader opened, so each command works where it is read. */
export function connectHtml(origin: string) {
  const mcp = esc(`${origin}/mcp`);
  const section = (name: string, inner: string) => `    <section>\n      <h2>${name}</h2>\n${inner}\n    </section>`;
  return page({
    title: "Install MCP · humanity.zip",
    description: "Connect your agent to humanity.zip.",
    style: `
h2 + p, h2 + code, p + code, code + p { margin-top: calc(var(--lh) * 1em); }`,
    body: `  <header class="meta">
    <h1>Install MCP</h1>
    <p>Your agent reads the corpus, then checks each line against you.</p>
  </header>
  <div class="parts">
${[
  section("Claude Code", `      <code>claude mcp add --transport http humanity ${mcp}</code>`),
  section("Claude apps", `      <p>Settings, then Connectors, then Add custom connector. Paste this address:</p>\n      <code>${mcp}</code>`),
  section("Any other agent", `      <p>Add a remote MCP server at this address:</p>\n      <code>${mcp}</code>`),
  section("Without MCP", `      <p>Paste this line to your agent:</p>\n      <code>Read ${esc(origin)}/load before we start.</code>`),
  section("For agents", `      <p><a class="u" href="llms.txt">llms.txt</a>, <a class="u" href="file.md">file.md</a>, <a class="u" href="guidelines">guidelines</a>.</p>`), // slop-lint-disable-line Lovish 2026-12-04: "needs the llms.txt etc"; real links to real files, in the body font
].join("\n")}
  </div>`,
  });
}
