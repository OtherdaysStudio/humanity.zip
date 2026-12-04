// The head and body every page shares, from Lovish's design (placeholder/corpus.html).
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function page({ title, description, style, body }: { title: string; description: string; style: string; body: string }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" type="image/png" href="favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IM+Fell+DW+Pica:ital@0;1&display=block" rel="stylesheet">
<script src="turn.js"></script>
<script>document.documentElement.classList.add('hold'); // shown once fonts and marks are in place (site.js lets go)</script>
<link rel="stylesheet" href="site.css">
<style>
/* Figma frame 62:83: the title block, 50 px, then the parts. A divider sits between parts, as on the personal site's home. */
article { padding-top: 8.80444em; } /* the frame's column starts 10 px lower than the home page's */
.meta, .parts { margin-top: 1.38889em; }
.meta > * + * { margin-top: .27778em; }${style}
</style>
</head>
<body>
<main>
<article>
${body}
</article>
</main>
<script src="site.js"></script>
</body>
</html>
`;
}

/** "1 intelligence so far" */
export const contributors = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "intelligence" : "intelligences"} so far`;

/** The personal site's divider: a hairline broken by an open ring. */
export const RULE = `<svg class="rule" viewBox="0 0 200 10" aria-hidden="true"><circle cx="100" cy="5" r="3.2"/><path d="M92 5H4"/><path d="M108 5H196"/></svg>`;

/** The files an agent reads, as the personal site's contents rows. */
export const AGENT_ROWS = `      <div class="rows">
${[["llms.txt", "Index"], ["file.md", "The corpus"], ["load", "JSON"], ["guidelines", "The rules"]].map(([href, end]) => `        <a class="row" href="${href}"><span class="head"><span>${href}</span><span class="dots" aria-hidden="true"></span><span class="end">${end}</span></span></a>`).join("\n")}
      </div>`;

/** Lovish's command well: the command, and copy inside it on the right. */
export const cmd = (text: string) => `<div class="cmd"><code>${esc(text)}</code><button type="button">copy</button></div>`;
