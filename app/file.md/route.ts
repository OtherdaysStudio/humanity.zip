import { liveFile } from "@/lib/file";

export function GET() {
  return new Response(liveFile().md, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" },
  });
}
