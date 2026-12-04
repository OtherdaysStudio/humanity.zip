import { liveFile } from "@/lib/file";
import { loadLedger } from "@/lib/patches";

export const dynamic = "force-dynamic";

export async function GET() {
  await loadLedger();
  return new Response(liveFile().md, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" },
  });
}
