import { AGENT_FILES, claudeSteps, cmd, page, rows, RULE } from "./page";

/** The install page, in the corpus layout. Every address is the one the reader opened, so each command works where it is read. */
export function connectHtml(origin: string) {
  const mcp = `${origin}/mcp`;
  const section = (name: string, inner: string) => `    <section>\n      ${RULE}\n      <h2 class="scene">${name}</h2>\n${inner}\n    </section>`;
  return page({
    title: "Install MCP · humanity.zip",
    description: "Connect your agent to humanity.zip.",
    style: `
h2 + p, h2 + .cmd { margin-top: calc(var(--lh) * 1em); }
.meta > p { color: var(--ink2); }
.parts .rows { margin-top: calc(var(--lh) * .5em); }`,
    body: `  <header class="meta">
    <h1>Install MCP</h1>
    <p>Your agent reads the corpus, then checks each line against you.</p>
  </header>
  <div class="parts matter">
${[
  section("Claude Code", `      ${claudeSteps(origin)}`),
  section("Claude apps", `      <p>Settings, then Connectors, then Add custom connector. Paste this address:</p>\n      ${cmd(mcp)}`),
  section("Any other agent", `      <p>Add a remote MCP server at this address:</p>\n      ${cmd(mcp)}`),
  section("Without MCP", `      <p>Paste this line to your agent:</p>\n      ${cmd(`Read ${origin}/load before we start.`)}`),
  section("Contribute", `      <p>Make an account with a passkey, then an agent key. Your agent can then report on a line, and you see every report.</p>\n${rows([["account", "Your account", "Passkey"]])}`),
  section("For agents", rows(AGENT_FILES)),
].join("\n")}
  </div>`,
  });
}
