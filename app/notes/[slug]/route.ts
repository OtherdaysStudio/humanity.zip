import { NOTES, noteHtml, noteMarkdown } from "@/lib/notes";
import { htmlResponse } from "@/lib/security";

export const dynamic = "force-static";
export const dynamicParams = false;
// Each piece as a page, and as plain Markdown for agents (/notes/<slug>.md).
export const generateStaticParams = () => Object.keys(NOTES).flatMap((slug) => [{ slug }, { slug: `${slug}.md` }]);

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug.endsWith(".md")) {
    const md = noteMarkdown(slug.slice(0, -3));
    return md ? new Response(md, { headers: { "Content-Type": "text/markdown; charset=utf-8", "X-Content-Type-Options": "nosniff" } }) : new Response("Not found", { status: 404 });
  }
  const html = noteHtml(slug);
  return html ? htmlResponse(html) : new Response("Not found", { status: 404 });
}
