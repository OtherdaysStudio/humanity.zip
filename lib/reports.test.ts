import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { Entry } from "./file";
import { established, lineVersionSkew, noteProblem, REPORT_FIELDS } from "./reports";

describe("the note filter", () => {
  it.each([
    ["a link", "See https://example.com for more"],
    ["a bare domain", "I read it on example.org"],
    ["an email", "mail me at a@b.co"],
    ["a phone number", "call 020 7946 0958"],
    ["a number with a unit", "It took 20 minutes"],
    ["a percentage", "about 80% of the time"],
    ["a price", "it cost $5"],
    ["quoted speech", 'They said "not now" twice'],
    ["curly quoted speech", "They said “not now” twice"],
  ])("refuses %s", (_name, note) => expect(noteProblem(note)).toBeTypeOf("string"));

  it("passes a plain observation, and never repeats the note", () => {
    expect(noteProblem("The human corrected the same habit across many sessions.")).toBeUndefined();
    for (const n of ["see https://x.com", "call 020 7946 0958"]) expect(noteProblem(n)).not.toContain(n);
  });
});

describe("version skew", () => {
  const log: Entry[] = [
    { version: "0.0", date: "", sha: "", changes: [] },
    { version: "0.1", date: "", sha: "", changes: [{ target: "mem-001", kind: "Reworded" }] },
    { version: "0.2", date: "", sha: "", changes: [] },
  ];
  it("refuses a line changed after the tested version", () => expect(lineVersionSkew("mem-001", "0.0", log)).toBe("changed"));
  it("accepts a line unchanged since the tested version", () => {
    expect(lineVersionSkew("mem-001", "0.1", log)).toBe("current");
    expect(lineVersionSkew("mem-002", "0.0", log)).toBe("current");
  });
  it("flags a version the log does not hold", () => expect(lineVersionSkew("mem-001", "9.9", log)).toBe("unknown"));
});

describe("the report input", () => {
  const ok = { line_id: "mem-001", result: "held", channel: "files", history: "days", position: "encountered", evidence_predates_load: "unknown", human_influence: false, guidelines_version: "abc", file_version: "0.1" };
  const schema = z.object(REPORT_FIELDS);
  it("accepts a full report with no note", () => expect(schema.safeParse(ok).success).toBe(true));
  it("requires human_influence", () => expect(schema.safeParse({ ...ok, human_influence: undefined }).success).toBe(false));
  it("refuses a note over 280 characters and a result outside the three", () => {
    expect(schema.safeParse({ ...ok, note: "x".repeat(281) }).success).toBe(false);
    expect(schema.safeParse({ ...ok, result: "yes" }).success).toBe(false);
  });
});

describe("account age", () => {
  const now = Date.parse("2026-12-20T00:00:00Z");
  it("marks an account under 14 days as not established", () => {
    expect(established("2026-12-10T00:00:00Z", now)).toBe(false);
    expect(established("2026-12-06T00:00:00Z", now)).toBe(true);
  });
});
