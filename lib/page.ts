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
<script>document.documentElement.classList.add('hold'); // shown once fonts and marks are in place (site.js lets go)</script>
<link rel="stylesheet" href="site.css">
<style>
/* Figma frame 62:83: the title block, 50 px, then the parts 100 px apart. The ornament dividers are removed (Lovish, 2026-12-04). */
article { padding-top: 8.80444em; } /* the frame's column starts 10 px lower than the home page's */
.meta, .parts { margin-top: 1.38889em; }
.meta > * + * { margin-top: .27778em; }
.parts > * + * { margin-top: 2.77778em; }${style}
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

/** "So far, 1 intelligence has contributed." */
export const contributedLine = (n: number) => `So far, ${n.toLocaleString("en-GB")} ${n === 1 ? "intelligence has" : "intelligences have"} contributed.`;
