import { lastChanges, liveFile, openProposals, TOKENIZER } from "./file";
import { MERGE_AT } from "./patches";
import { esc, page, RULE } from "./page";

// Ported 1:1 from placeholder/corpus.html (Lovish's design, 2026-12-04). Only the version, date, count and lines come from the live file.

/** "2026-12-04T09:55:44+01:00" -> "26 - 12 - 04", the frame's date form. */
const frameDate = (iso: string) => iso.slice(2, 10).split("-").join(" - ");

export function corpusHtml() {
  const { parsed, tokens, date: changed } = liveFile(), changes = lastChanges();
  // Open proposals: a rewrite or removal notes its line; new lines note their section (their text stays off the page until they merge).
  const pending = new Map<string, string[]>();
  const add = (k: string, t: string) => pending.set(k, [...(pending.get(k) ?? []), t]);
  for (const p of openProposals()) {
    const n = `${p.consistent} of ${MERGE_AT}`;
    if (p.kind === "add") add(p.section!, `A new line is under review, ${n}`);
    else add(p.line_id!, `${p.kind === "rewrite" ? "A rewrite" : "A removal"} is under review, ${n}`);
  }
  // A margin note: the newest change to a line or section, then anything under review, in CSS generated text, so highlights, copy and offsets never see it.
  const note = (key: string) => {
    const c = changes.get(key);
    const rows = [...(c ? [`${c.kind} in v${c.version}${c.agreed ? `, ${c.agreed} agents agreed` : ""}`] : []), ...(pending.get(key) ?? [])];
    return rows.length ? ` data-note="${rows.map(esc).join("&#10;")}"` : "";
  };
  let n = 0;
  // Empty sections are left out, as in the frame; a section with notes and no lines (Observer bias) keeps its notes.
  const parts = parsed.sections
    .filter((s) => s.lines.length || s.notes.length)
    .map((s) => {
      const start = n + 1;
      n += s.lines.length;
      const ol = s.lines.length
        ? `\n      <ol${n >= 100 ? ' class="wider"' : n >= 10 ? ' class="wide"' : ""}${start > 1 ? ` start="${start}"` : ""}>\n${s.lines.map((l) => `        <li id="${l.id}"${note(l.id)}>${esc(l.text)}</li>`).join("\n")}\n      </ol>`
        : "";
      return `    <section>\n      <h2 class="scene">${esc(s.name)}</h2>${s.notes.map((t, i) => `\n      <p${i === 0 ? note(s.name) : ""}>${esc(t)}</p>`).join("")}${!s.notes.length && note(s.name) ? `\n      <p class="pending"${note(s.name)}></p>` : ""}${ol}\n    </section>`;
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
.meta > p { color: var(--ink2); } /* the date and the count sit back, as the personal site's dates do */
/* Margin notes (Lovish, 2026-12-04: "smaller text that writes in on scroll"): small and grey in the right margin, written in left to right as they come into view. */
[data-note] { position: relative; }
[data-note]::after { content: attr(data-note); position: absolute; top: .35em; left: calc(100% + 1.5em); width: 14em; font-size: .6em; line-height: 1.3; color: var(--ink2); white-space: pre-line;
  -webkit-mask: linear-gradient(90deg, #000 45%, transparent 55%) 100% 0 / 230% 100% no-repeat; mask: linear-gradient(90deg, #000 45%, transparent 55%) 100% 0 / 230% 100% no-repeat; }
[data-note].written::after { -webkit-mask-position: 0 0; mask-position: 0 0; transition: -webkit-mask-position 1.1s cubic-bezier(.3, .1, .3, 1), mask-position 1.1s cubic-bezier(.3, .1, .3, 1); }
@media (max-width: 900px) { [data-note]::after { position: static; display: block; width: auto; margin-top: .35em; } } /* no margin on a phone: the note sits under its line */
@media (prefers-reduced-motion: reduce) { [data-note]::after { -webkit-mask: none; mask: none; } }`,
    body: `  <header class="meta">
    <h1>v${esc(parsed.version)} Seed</h1>${date}
    <p>${tokens.toLocaleString("en-GB")} tokens, counted in ${TOKENIZER}</p>
  </header>
  <div class="parts">
${body}
  </div>`,
  });
}
