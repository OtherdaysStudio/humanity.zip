import { readFileSync } from "node:fs";
import { join } from "node:path";
import { esc, page, RULE } from "./page";

/** The three pieces behind the essay's underlined phrases (Lovish, 2026-12-04). Linked from the essay and llms.txt only, never from the index. */
/** A Linejig drawing placed after the first paragraph under the heading `after`, wider than the text (the personal site's figures). */
type Figure = { after: string; src: string; title: string };
export const NOTES: Record<string, { phrase: string; form: string; date: string; figure?: Figure }> = {
  understanding: { phrase: "intelligence understands humanity", form: "Working paper", date: "2026-12-04", figure: { after: "How a line is tested", src: "/fig/card-drawer.html", title: "A card-catalogue drawer full of index cards. Hover a card; click it and it lifts out to be read." } },
  "another-kind-of-mind": { phrase: "another kind of mind", form: "Essay", date: "2026-12-04", figure: { after: "It meets us through a slot", src: "/fig/letterbox.html", title: "A front door with a letterbox. Hover the flap; click it and a sheet pushes out through the slot." } },
  "who-are-we": { phrase: "Who are we?", form: "Essay", date: "2026-12-04", figure: { after: "A view from outside", src: "/fig/fish-tank.html", title: "A glass fish tank, seen from outside. Hover the water to ripple it; click it and bubbles rise." } },
};

export const noteMarkdown = (slug: string) => (slug in NOTES ? readFileSync(join(process.cwd(), "content", "notes", `${slug}.md`), "utf8") : null);

/** The small Markdown these pieces use: # title, ## headings, paragraphs and - lists. Nothing else is needed or parsed. */
export function noteHtml(slug: string) {
  const md = noteMarkdown(slug);
  return md ? mdPage(md, NOTES[slug]) : null;
}

/** A Markdown file in the notes layout: the notes, and the privacy and terms pages. */
export function mdPage(md: string, { form, date, figure }: { form: string; date: string; figure?: Figure }) {
  const blocks = md.trim().split(/\n{2,}/);
  const title = blocks.shift()!.replace(/^# /, "");
  const lede = blocks[0] && !/^(## |- )/.test(blocks[0]) ? blocks.shift()! : "";
  const sections: string[] = [];
  let cur: string[] = [];
  let figureDue = false;
  const flush = () => { if (cur.length) sections.push(`    <section>\n${cur.join("\n")}\n    </section>`); cur = []; };
  for (const b of blocks) {
    if (b.startsWith("## ")) { flush(); cur.push(`      <h2 class="scene">${esc(b.slice(3))}</h2>`); figureDue = b.slice(3) === figure?.after; continue; }
    else if (b.startsWith("- ")) cur.push(`      <ul>\n${b.split(/\n(?=- )/).map((i) => `        <li>${esc(i.slice(2).replace(/\n/g, " "))}</li>`).join("\n")}\n      </ul>`);
    else cur.push(`      <p>${esc(b.replace(/\n/g, " "))}</p>`);
    if (figureDue && figure) { cur.push(`      <figure class="drawing-figure"><iframe src="${figure.src}?embed=1&amp;theme=light&amp;plate=ffffff,ffffff" title="${esc(figure.title)}" loading="lazy"></iframe></figure>`); figureDue = false; }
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
.drawing-figure { width: min(600px, calc(100vw - 48px)); aspect-ratio: 5 / 4; margin: calc(var(--lh) * 2em) 0 0 50%; transform: translateX(-50%); }
.drawing-figure iframe { display: block; width: 100%; height: 100%; border: 0; }
.drawing-figure + p { margin-top: calc(var(--lh) * 2em); }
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
