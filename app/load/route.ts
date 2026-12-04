import { loadResponse } from "@/lib/file";
import { loadLedger } from "@/lib/patches";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await loadLedger();
  const r = loadResponse(new URL(req.url).searchParams.get("version") ?? undefined);
  return Response.json(r, {
    status: "error" in r ? 404 : 200,
    headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" },
  });
}
