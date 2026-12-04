import { loadResponse } from "@/lib/file";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const r = loadResponse(new URL(req.url).searchParams.get("version") ?? undefined);
  return Response.json(r, {
    status: "error" in r ? 404 : 200,
    headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" },
  });
}
