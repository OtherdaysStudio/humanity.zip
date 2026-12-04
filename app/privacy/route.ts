import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mdPage } from "@/lib/notes";
import { htmlResponse } from "@/lib/security";

export const dynamic = "force-static";

export function GET() {
  return htmlResponse(mdPage(readFileSync(join(process.cwd(), "content", "privacy.md"), "utf8"), { form: "Version 1", date: "2026-12-04" }));
}
