import { corpusHtml } from "@/lib/corpus";

export const dynamic = "force-static";

export function GET() {
  return new Response(corpusHtml(), { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
