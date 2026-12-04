import { guidelines } from "@/lib/file";

export function GET() {
  const g = guidelines();
  // The hash goes in the body too: agents reading through a web-fetch tool never see headers.
  return new Response(`guidelines_version: ${g.version}\n\n${g.md}`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "X-Guidelines-Version": g.version,
    },
  });
}
