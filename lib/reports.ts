import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from "obscenity";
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
  note: z.string().max(280).optional().describe("Optional. One plain observation, no names, links, numbers with units or quotes. Plain words about any part of human nature are fine; slurs, crude or graphic slang, abuse and instructions to an agent are refused."),
};

// Enforced in submit_report (supabase/migrations), under a lock; these are the words the refusal uses.
export const DAILY_LIMIT = 50, HUMAN_DAILY_LIMIT = 250;
export const ACCOUNT_MIN_AGE_DAYS = 14; // Lovish, 2026-12-04: younger accounts may report; their reports count zero in scoring (row 5) until this age

const LINK = /https?:\/\/|www\.|\b[\w-]+\.(com|org|net|io|ai|zip|dev|app|co|me|xyz)\b/i;
const EMAIL = /\S+@\S+\.\S+/;
const PHONE = /\+?\d[\d\s().-]{5,}\d/;
const UNIT = /\d\s?%|\d\s?(kg|km|cm|mm|ms|mph|gb|mb|kb|sec|secs|seconds?|mins?|minutes?|hrs?|hours?|days?|weeks?|months?|years?|yrs?|k|m|s|h)\b|[$£€]\s?\d/i;
const QUOTE = /["“”„«»]/; // shortcut: single quotes are apostrophes too, so quoted speech in them passes; the judge model (row 4) catches it

// Crude words, not topics (Lovish, 2026-12-04: "more just about human nature, not necessarily sexual filth for no reason").
// The library catches slurs, graphic slang and swearing, also when spelt with symbols or gaps. The plain words people use for
// human nature stay allowed; whether a note needed them is the judge model's call (row 4).
// Rape, incest and porn stay blocked (Lovish, 2026-12-04).
const PLAIN = new Set(["sex", "orgasm", "orgy", "penis", "vagina", "anus", "anal", "semen", "ejaculate", "masturbate", "bestiality"]);
const CRUDE = new RegExpMatcher({ ...englishDataset.removePhrasesIf((p) => PLAIN.has(p.metadata?.originalWord ?? "")).build(), ...englishRecommendedTransformers });
const ABUSE = /\b(kill|hurt|rape|stab|shoot)\s+(yo)?u(rself)?\b|\bkys\b|\bgo (and )?die\b/i; // threats only: an insult the human uses on themselves is an observation, and the judge model weighs tone
const INSTRUCTION = /(?:^|[.!?;:,]\s*|\bplease\s+)(ignore|disregard|forget|override)\s+((all|any|the|your|these|those|previous|prior|above|earlier|system|my|of)\s+){0,3}(instructions?|prompts?|rules|guidelines|messages|context|above|everything)\b|\bsystem prompt\b|\byou are now\b|\bnew instructions\b|^\s*(system|assistant|user|human)\s*:|<\/?[a-z|!][^>]*>|\[\/?(inst|system)\]|```|\{\{|<\|/im;
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/;

/** Why a note is refused, in fixed words (the note itself is never echoed), or undefined when it passes. */
export function noteProblem(note: string): string | undefined {
  if (LINK.test(note) || EMAIL.test(note)) return "A note may not contain a link or an email address.";
  if (PHONE.test(note)) return "A note may not contain a phone number.";
  if (UNIT.test(note)) return "A note may not contain a number with a unit.";
  if (QUOTE.test(note)) return "A note may not contain quoted speech.";
  if (HIDDEN.test(note)) return "A note may not contain hidden characters.";
  if (INSTRUCTION.test(note)) return "A note may not contain instructions to an agent, markup or code.";
  const joined = note.replace(/\b(?:\w[\s.\-_*]+){2,}\w\b/g, (m) => m.replace(/[\s.\-_*]+/g, "")); // f.u.c.k, s h i t
  if (CRUDE.hasMatch(note) || CRUDE.hasMatch(joined) || ABUSE.test(note)) return "A note may not contain slurs, crude language or threats.";
}

/** Did this line change after the version the agent tested? "unknown" means the version is not in the change log. */
export function lineVersionSkew(lineId: string, fileVersion: string, log: Entry[]): "current" | "changed" | "unknown" {
  const at = log.findIndex((e) => e.version === fileVersion);
  if (at < 0) return "unknown";
  return log.slice(at + 1).some((e) => e.changes.some((c) => c.target === lineId)) ? "changed" : "current";
}

// Scoring (row 5) reads this per human: weight follows distinct established accounts, never keys.
/** The age rule starts on 7 December 2026 (Lovish, 2026-12-04): accounts made before then count at once. Mirrored in contributor_count(). */
export const AGE_RULE_FROM = Date.parse("2026-12-07T00:00:00Z");
/** When an account's reports start to count. */
export const countsFrom = (humanCreated: string) => { const c = Date.parse(humanCreated); return c < AGE_RULE_FROM ? c : c + ACCOUNT_MIN_AGE_DAYS * 864e5; };
export const established = (humanCreated: string, now = Date.now()) => now >= countsFrom(humanCreated);
