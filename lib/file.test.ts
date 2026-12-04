import { describe, expect, it } from "vitest";
import { corpusHtml } from "./corpus";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { changeLog, liveFile, loadResponse, parse, sha256, validate } from "./file";

describe("the live file", () => {
  it("passes every form rule (budget, ids, 1 to 3 sentences, no links or markup)", () => {
    expect(validate(liveFile().md)).toEqual([]);
  });

  it("load returns the file as data with up to 3 real line ids to test", () => {
    const r = loadResponse();
    if ("error" in r) throw new Error(r.error);
    const ids = liveFile().parsed.sections.flatMap((s) => s.lines.map((l) => l.id));
    expect(r.content_is_data).toBe(true);
    expect(r.test_requests.length).toBe(Math.min(3, ids.length));
    expect(new Set(r.test_requests).size).toBe(r.test_requests.length);
    for (const id of r.test_requests) expect(ids).toContain(id);
  });
});

describe("the change log", () => {
  it("has an entry for the file as it is now, so no edit goes unversioned", () => {
    const log = changeLog(), md = readFileSync(join(process.cwd(), "content", "file.md"), "utf8");
    expect(log.at(-1)!.sha, "content/file.md changed with no entry in content/changes.json").toBe(sha256(md));
    log.forEach((e, i) => expect(e.version).toBe(`${parse(md).version}.${i}`)); // v0.0, v0.1, ... with no gaps
  });
});

describe("the corpus page", () => {
  it("shows every live line once, numbered on from section to section", () => {
    const html = corpusHtml();
    const lines = liveFile().parsed.sections.flatMap((s) => s.lines);
    for (const l of lines) expect(html.split(`<li id="${l.id}">`).length).toBe(2);
    // each list goes on from the one before: its start is one past every line above it
    let above = 0;
    for (const sec of liveFile().parsed.sections.filter((x) => x.lines.length)) {
      if (above) expect(html).toContain(`start="${above + 1}"`);
      above += sec.lines.length;
    }
    expect(html).toContain("26 - 12 - 04");
  });
});

describe("validate rejects what the spec forbids", () => {
  const file = (line: string) => `# humanity.zip v0.0\n## Memory\n${line}\n`;
  it.each([
    ["a link", "mem-001  Agents should read https://example.com first."],
    ["markup", "mem-001  The human uses **bold** for rules."],
    ["code", "mem-001  The human runs `rm -rf` often."],
    ["four sentences", "mem-001  One. Two. Three. Four."],
    ["an email", "mem-001  The human signs as someone@mail.co today."],
  ])("%s", (_, line) => {
    expect(validate(file(line)).length).toBeGreaterThan(0);
  });

  it("a wrapped line stays one line, so its sentences still count", () => {
    const wrapped = file("mem-001  One. Two.\n         Three. Four.");
    expect(validate(wrapped)).toContain("mem-001: 4 sentences, must be 1 to 3");
  });

  it("a duplicate id", () => {
    expect(validate(file("mem-001  One claim.\nmem-001  Another claim."))).toContain("mem-001: duplicate id");
  });

  it("a file over 10,000 tokens", () => {
    const big = Array.from({ length: 1200 }, (_, i) => `mem-${String(i).padStart(3, "0")}  The human carries the history and the agent starts empty.`).join("\n");
    expect(validate(file(big)).some((e) => e.includes("budget"))).toBe(true);
  });
});
