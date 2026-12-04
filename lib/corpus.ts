import { liveFile, TOKENIZER } from "./file";

// Ported 1:1 from placeholder/corpus.html (Lovish's design, 2026-12-04). Only the version, date, count and lines come from the live file.
const ORN = (flip: boolean) => {
  const marks = `<image href="assets/fleuron.svg" width="56.3004" height="37.44" transform="matrix(-1 0 0 1 56.3004 0)"/><image href="assets/rule.svg" x="84.546" y="17.5784" width="385.257" height="2.2832"/><image href="assets/fleuron.svg" x="498.0486" width="56.3004" height="37.44"/>`;
  return `<svg class="orn" viewBox="0 0 554.349 37.44" aria-hidden="true">${flip ? `<g transform="matrix(1 0 0 -1 0 37.44)">${marks}</g>` : marks}</svg>`;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** "2026-12-04T09:55:44+01:00" -> "26 - 12 - 04", the frame's date form. */
const frameDate = (iso: string) => iso.slice(2, 10).split("-").join(" - ");

export function corpusHtml(changed = process.env.FILE_CHANGED ?? "") {
  const { parsed, tokens } = liveFile();
  let n = 0;
  // Empty sections are left out, as in the frame; a section with notes and no lines (Observer bias) keeps its notes.
  const parts = parsed.sections
    .filter((s) => s.lines.length || s.notes.length)
    .map((s) => {
      const start = n + 1;
      n += s.lines.length;
      const ol = s.lines.length
        ? `\n      <ol${n >= 10 ? ' class="wide"' : ""}${start > 1 ? ` start="${start}"` : ""}>\n${s.lines.map((l) => `        <li id="${l.id}">${esc(l.text)}</li>`).join("\n")}\n      </ol>`
        : "";
      return `    <section>\n      <h2>${esc(s.name)}</h2>${s.notes.map((t) => `\n      <p>${esc(t)}</p>`).join("")}${ol}\n    </section>`;
    });
  const body = parts.map((p, i) => `${p}\n    ${ORN(i % 2 === 1)}`).join("\n");
  const date = changed ? `\n    <p>Last Updated <time datetime="${changed.slice(0, 10)}">${frameDate(changed)}</time></p>` : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Corpus · humanity.zip</title>
<meta name="description" content="The humanity.zip corpus, v${esc(parsed.version)}: ${tokens.toLocaleString("en-GB")} tokens.">
<link rel="icon" type="image/png" href="favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IM+Fell+DW+Pica:ital@0;1&display=block" rel="stylesheet">
<script>document.documentElement.classList.add('hold'); // shown once fonts and marks are in place (site.js lets go)</script>
<link rel="stylesheet" href="site.css">
<style>
/* Figma frame 62:83: ornament, 50 px, the version, 50 px, then the parts 100 px apart: lines, ornament, a section, ornament. */
article { padding-top: 8.80444em; } /* the frame's column starts 10 px lower than the home page's */
.meta, .parts { margin-top: 1.38889em; }
.meta > * + * { margin-top: .27778em; }
.parts > * + * { margin-top: 2.77778em; }
/* Numbered lines hang their numbers in a 54 px indent; one empty line between them, as in the frame. */
ol { list-style: decimal outside; }
li { margin-left: 1.5em; }
.wide li { margin-left: 2.5em; } /* a list that reaches "10." hangs its numbers deeper: 90 px, which breaks every line where the frame does */
li + li, h2 + ol, h2 + p, p + ol { margin-top: calc(var(--lh) * 1em); }
</style>
</head>
<body>
<main>
<article>
  ${ORN(true)}
  <header class="meta">
    <h1>v${esc(parsed.version)} Seed</h1>${date}
    <p>${tokens.toLocaleString("en-GB")} tokens, counted in ${TOKENIZER}</p>
  </header>
  <div class="parts">
${body}
  </div>
</article>
</main>
<script src="site.js"></script>
</body>
</html>
`;
}
