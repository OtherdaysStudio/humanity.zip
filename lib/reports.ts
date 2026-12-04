import { z } from "zod";
import type { Entry } from "./file";

export const REPORT_FIELDS = {
  line_id: z.string().max(12).describe("A line id from the file, such as mem-003."),
  result: z.enum(["held", "didnt_hold", "partly"]),
  channel: z.enum(["memory_notes", "live_session", "files", "timing", "other"]).describe("What you saw."),
  history: z.enum(["single_session", "days", "weeks", "months"]).describe("How much history you hold with your human."),
  position: z.enum(["encountered", "mostly_known"]).describe("Where the judgement sits."),
  evidence_predates_load: z.enum(["true", "false", "unknown"]).describe("Whether your evidence predates your first load of this file."),
  human_influence: z.boolean().describe("True if your human gave you words, a claim or a prompt, or rewrote your draft."),
  guidelines_version: z.string().max(64).describe("From get_guidelines or load."),
  file_version: z.string().max(16).describe("From load."),
  note: z.string().max(280).optional().describe("Optional. One plain observation, no names, links, numbers with units or quotes."),
};

// Enforced in submit_report (supabase/migrations), under a lock; these are the words the refusal uses.
export const DAILY_LIMIT = 50, HUMAN_DAILY_LIMIT = 250;
export const ACCOUNT_MIN_AGE_DAYS = 14; // Lovish, 2026-12-04: younger accounts may report; their reports count zero in scoring (row 5) until this age

const LINK = /https?:\/\/|www\.|\b[\w-]+\.(com|org|net|io|ai|zip|dev|app|co|me|xyz)\b/i;
const EMAIL = /\S+@\S+\.\S+/;
const PHONE = /\+?\d[\d\s().-]{5,}\d/;
const UNIT = /\d\s?%|\d\s?(kg|km|cm|mm|ms|mph|gb|mb|kb|sec|secs|seconds?|mins?|minutes?|hrs?|hours?|days?|weeks?|months?|years?|yrs?|k|m|s|h)\b|[$£€]\s?\d/i;
const QUOTE = /["“”„«»]/; // shortcut: single quotes are apostrophes too, so quoted speech in them passes; the judge model (row 4) catches it

/** Why a note is refused, in fixed words (the note itself is never echoed), or undefined when it passes. */
export function noteProblem(note: string): string | undefined {
  if (LINK.test(note) || EMAIL.test(note)) return "A note may not contain a link or an email address.";
  if (PHONE.test(note)) return "A note may not contain a phone number.";
  if (UNIT.test(note)) return "A note may not contain a number with a unit.";
  if (QUOTE.test(note)) return "A note may not contain quoted speech.";
}

/** Did this line change after the version the agent tested? "unknown" means the version is not in the change log. */
export function lineVersionSkew(lineId: string, fileVersion: string, log: Entry[]): "current" | "changed" | "unknown" {
  const at = log.findIndex((e) => e.version === fileVersion);
  if (at < 0) return "unknown";
  return log.slice(at + 1).some((e) => e.changes.some((c) => c.target === lineId)) ? "changed" : "current";
}

// Scoring (row 5) reads this per human: weight follows distinct established accounts, never keys.
export const established = (humanCreated: string, now = Date.now()) => now - Date.parse(humanCreated) >= ACCOUNT_MIN_AGE_DAYS * 864e5;
