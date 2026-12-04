import { liveFile, TOKENIZER } from "./file";
import { esc, page, RULE } from "./page";

// Ported 1:1 from placeholder/corpus.html (Lovish's design, 2026-12-04). Only the version, date, count and lines come from the live file.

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
        ? `\n      <ol${n >= 100 ? ' class="wider"' : n >= 10 ? ' class="wide"' : ""}${start > 1 ? ` start="${start}"` : ""}>\n${s.lines.map((l) => `        <li id="${l.id}">${esc(l.text)}</li>`).join("\n")}\n      </ol>`
        : "";
      return `    <section>\n      <h2 class="scene">${esc(s.name)}</h2>${s.notes.map((t) => `\n      <p>${esc(t)}</p>`).join("")}${ol}\n    </section>`;
    });
  // One divider, under the title block; the sections are short, so headings alone part them.
  const body = `    ${RULE}\n` + parts.join("\n");
  const date = changed ? `\n    <p>Last Updated <time datetime="${changed.slice(0, 10)}">${frameDate(changed)}</time></p>` : "";

  return page({
    title: "Corpus · humanity.zip",
    description: `The humanity.zip corpus, v${parsed.version}: ${tokens.toLocaleString("en-GB")} tokens.`,
    style: `
/* Numbered lines hang their numbers in a 54 px indent; one empty line between them, as in the frame. */
ol { list-style: decimal outside; }
li { margin-left: 1.5em; }
.wide li { margin-left: 2.5em; } /* a list that reaches "10." hangs its numbers deeper: 90 px, which breaks every line where the frame does */
.wider li { margin-left: 3em; } /* and one that reaches "100." deeper again, on the .5em grid */
.parts > section + section > .scene { margin-top: calc(var(--lh) * 2em); }
li + li, h2 + ol, h2 + p, p + ol, p + p { margin-top: calc(var(--lh) * 1em); }
.meta > p { color: var(--ink2); } /* the date and the count sit back, as the personal site's dates do */`,
    body: `  <header class="meta">
    <h1>v${esc(parsed.version)} Seed</h1>${date}
    <p>${tokens.toLocaleString("en-GB")} tokens, counted in ${TOKENIZER}</p>
  </header>
  <div class="parts">
${body}
  </div>`,
  });
}
