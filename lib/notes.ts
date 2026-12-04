import { readFileSync } from "node:fs";
import { join } from "node:path";
import { esc, page, RULE } from "./page";

/** The three pieces behind the essay's underlined phrases (Lovish, 2026-12-04). Linked from the essay and llms.txt only, never from the index. */
export const NOTES: Record<string, { phrase: string; form: string; date: string }> = {
  understanding: { phrase: "intelligence understands humanity", form: "Working paper", date: "2026-12-04" },
  "another-kind-of-mind": { phrase: "another kind of mind", form: "Essay", date: "2026-12-04" },
  "who-are-we": { phrase: "Who are we?", form: "Essay", date: "2026-12-04" },
};

export const noteMarkdown = (slug: string) => (slug in NOTES ? readFileSync(join(process.cwd(), "content", "notes", `${slug}.md`), "utf8") : null);

/** The small Markdown these pieces use: # title, ## headings, paragraphs and - lists. Nothing else is needed or parsed. */
export function noteHtml(slug: string) {
  const md = noteMarkdown(slug);
  if (!md) return null;
  const { form, date } = NOTES[slug];
  const blocks = md.trim().split(/\n{2,}/);
  const title = blocks.shift()!.replace(/^# /, "");
  const lede = blocks[0] && !/^(## |- )/.test(blocks[0]) ? blocks.shift()! : "";
  const sections: string[] = [];
  let cur: string[] = [];
  const flush = () => { if (cur.length) sections.push(`    <section>\n${cur.join("\n")}\n    </section>`); cur = []; };
  for (const b of blocks) {
    if (b.startsWith("## ")) { flush(); cur.push(`      <h2 class="scene">${esc(b.slice(3))}</h2>`); }
    else if (b.startsWith("- ")) cur.push(`      <ul>\n${b.split(/\n(?=- )/).map((i) => `        <li>${esc(i.slice(2).replace(/\n/g, " "))}</li>`).join("\n")}\n      </ul>`);
    else cur.push(`      <p>${esc(b.replace(/\n/g, " "))}</p>`);
  }
  flush();
  const when = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return page({
    title: `${title} · humanity.zip`,
    description: lede || title,
    style: `
.parts > section + section > .scene, .rule + section { margin-top: calc(var(--lh) * 2em); }
h2 + p, h2 + ul, p + p, p + ul, ul + p, li + li { margin-top: calc(var(--lh) * 1em); }
ul { list-style: disc outside; }
ul li { margin-left: 1.5em; }
.meta > p { color: var(--ink2); }
.meta > p.lede { color: var(--ink); margin-top: calc(var(--lh) * 1em); }`,
    body: `  <header class="meta">
    <h1>${esc(title)}</h1>
    <p>${form}, <time datetime="${date}">${when}</time></p>${lede ? `\n    <p class="lede">${esc(lede)}</p>` : ""}
  </header>
  <div class="parts">
    ${RULE}
${sections.join("\n")}
  </div>`,
  });
}
