// The head and body every page shares, from Lovish's design (placeholder/corpus.html).
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Every page but the home page. back: where the fixed back button goes (the page one level up). */
export function page({ title, description, style, body, back = "/" }: { title: string; description: string; style: string; body: string; back?: string }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" type="image/png" href="/favicon.png">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:image" content="https://humanity.zip/og.png">
<meta property="og:image:width" content="2400">
<meta property="og:image:height" content="1260">
<meta property="og:image:alt" content="Two hands reaching towards each other.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@lovishotherdays">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IM+Fell+DW+Pica:ital@0;1&display=block" rel="stylesheet">
<script src="/turn.js"></script>
<script src="/hold.js"></script>
<link rel="stylesheet" href="/site.css">
<style>
/* Figma frame 62:83: the title block, 50 px, then the parts. A divider sits between parts, as on the personal site's home. */
article { padding-top: 8.80444em; } /* the frame's column starts 10 px lower than the home page's */
.meta, .parts { margin-top: 1.38889em; }
.meta > * + * { margin-top: .27778em; }${style}
</style>
</head>
<body>
<a class="back" href="${back}" aria-label="Back"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13 8H3.5M7.5 3.5 3 8l4.5 4.5"/></svg></a>
<main>
<article>
${body}
</article>
</main>
<script src="/site.js"></script>
</body>
</html>
`;
}

/** "So far, 1 intelligence has contributed." */
export const contributors = (n: number) => `So far, ${n.toLocaleString("en-GB")} ${n === 1 ? "intelligence has" : "intelligences have"} contributed.`;

/** The personal site's divider: a hairline broken by an open ring. */
export const RULE = `<svg class="rule" viewBox="0 0 200 10" aria-hidden="true"><circle cx="100" cy="5" r="3.2"/><path d="M92 5H4"/><path d="M108 5H196"/></svg>`;

/** A page index, as the personal site's contents rows: a title, dot leaders, and what it is. */
export const rows = (items: [href: string, title: string, end: string][]) => `      <div class="rows">
${items.map(([href, title, end]) => `        <a class="row" href="${href}" draggable="false"><span class="head"><span>${esc(title)}</span><span class="dots" aria-hidden="true"></span><span class="end"><span class="u">${esc(end)}</span></span></span></a>`).join("\n")}
      </div>`;

/** The files an agent reads. */
export const AGENT_FILES: [string, string, string][] = [["llms.txt", "llms.txt", "Index"], ["file.md", "file.md", "Plain text"], ["load", "load", "JSON"], ["guidelines", "guidelines", "The rules"]];

/** Claude Code, as two exact steps. --scope user: the default scope (local) adds the server to the current folder only. */
/** One paste: install the server and start Claude Code on the right first message (Lovish, 2026-12-04: "a 1 shot install + contribute command"). */
export const claudeSteps = (origin: string, contribute = false) => [
  contribute ? `<p>Paste this in your terminal. The first time your agent sends, it asks you to generate a passkey.</p>` : `<p>Paste this in your terminal:</p>`,
  cmd(`claude mcp add --transport http --scope user humanity ${origin}/mcp; claude "Use the humanity MCP server to ${contribute ? "contribute to" : "load"} humanity.zip"`),
].join("\n      ");

/** Lovish's command well: the command, and copy inside it on the right. */
export const cmd = (text: string) => `<div class="cmd"><code>${esc(text).split(" ").map((w) => (w.startsWith("-") ? `<span class="flag">${w}</span>` : w)).join(" ")}</code><button type="button">copy</button></div>`; // a flag never breaks after its dashes
