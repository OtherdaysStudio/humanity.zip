import { corpusHtml } from "@/lib/corpus";
import { loadLedger } from "@/lib/patches";
import { htmlResponse } from "@/lib/security";

export const dynamic = "force-dynamic"; // merged changes and open reviews show as they happen

export async function GET() {
  await loadLedger();
  return htmlResponse(corpusHtml());
}
