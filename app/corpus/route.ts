import { corpusHtml } from "@/lib/corpus";
import { htmlResponse } from "@/lib/security";

export const dynamic = "force-static";

export function GET() {
  return htmlResponse(corpusHtml());
}
