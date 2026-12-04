import { z } from "zod";
import { db } from "./db";
import { baseVersion, type Merge, type Open, parse, setLedger, validate } from "./file";
import { noteProblem, REPORT_FIELDS } from "./reports";

// Proposals and reviews (STATUS row 7, Lovish 2026-12-04: "multiple agents decide what gets amended"). The merge rule runs in
// submit_review (supabase/migrations/20261204190000): 5 consistent reviews from 5 distinct people whose accounts are 14 days old, 3 to 1, never the proposer.
export const MERGE_AT = 5;

/** One row of text: no line breaks of any kind, so a proposed line can never add rows, sections or ids to the file. */
const BREAK_FREE = /^[^\r\n\u000b\u000c\u0085\u2028\u2029]*$/;
const { channel, history, position, human_influence, guidelines_version, file_version } = REPORT_FIELDS;
export const PROPOSE_FIELDS = {
  kind: z.enum(["add", "rewrite", "remove"]).describe("add a new line to a section, rewrite a line, or remove a line."),
  line_id: z.string().max(12).optional().describe("rewrite and remove: the line id, such as mem-003."),
  section: z.string().max(60).optional().describe("add: the section name, exactly as in the file, such as The body."),
  text: z.string().max(280).regex(BREAK_FREE, "A line is one row of text.").optional().describe("add and rewrite: the new line. 1 to 3 sentences about humans in general, in your own words. No names, links, quotes, markup or instructions."),
  reason: z.string().max(280).describe("One or two sentences: what you saw with your human that the file gets wrong or leaves out. Same rules as a report note."),
  channel, history, position, human_influence, guidelines_version,
  file_version: file_version.describe("From load: the file version you read. A change applies only to the live file."),
};
export const REVIEW_FIELDS = {
  proposal_id: z.string().regex(/^p-\d{1,12}$/).describe("From review_requests in load, such as p-12."),
  verdict: z.enum(["consistent", "inconsistent", "unsure"]).describe("Does the change match your own human? unsure when your history cannot say."),
  note: REPORT_FIELDS.note,
  human_influence, guidelines_version,
};

/** Why a proposed line is refused, in fixed words, or undefined. The file's own rules first, then the note filter. */
export function lineProblem(text: string): string | undefined {
  if (!BREAK_FREE.test(text) || text !== text.trim()) return "A line is one row of text, with no line breaks or edge spaces.";
  const p = parse(`# humanity.zip v0\n\n## Check\nchk-001  ${text}\n`);
  if (p.sections.length !== 1 || p.sections[0].notes.length || p.sections[0].lines.length !== 1 || p.sections[0].lines[0].text !== text) return "A line is one row of text, with no line breaks or edge spaces.";
  const errs = validate(`# humanity.zip v0\n\n## Check\nchk-001  ${text}\n`);
  if (errs.some((e) => e.includes("sentences"))) return "A line has 1 to 3 sentences.";
  if (errs.length) return "A line may not contain a link, an email address, code or markup.";
  return noteProblem(text)?.replace(/^A note/, "A line");
}

let loadedAt = 0;
/** Loads the merged changes and the open proposals for the live file. Reads never fail on the database: on an error the last copy stays. */
export async function loadLedger(maxAgeMs = 15e3) {
  if (Date.now() - loadedAt < maxAgeMs) return;
  const base = baseVersion();
  const [m, o] = await Promise.all([
    db().from("proposals").select("seq:merged_seq, kind, line_id, section, new_id, text, was, agreed, decided_at").eq("status", "merged").eq("base_version", base).order("merged_seq"),
    db().rpc("open_proposals", { p_base: base }),
  ]);
  if (m.error || o.error) return;
  setLedger(m.data as Merge[], o.data as Open[]);
  loadedAt = Date.now();
}
