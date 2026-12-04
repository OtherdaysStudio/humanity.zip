import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { accountHtml } from "./accountPage";
import { connectHtml } from "./connect";
import { corpusHtml } from "./corpus";
import { htmlResponse } from "./security";

describe("the content security policy", () => {
  const pages = { corpus: corpusHtml(), connect: connectHtml("https://humanity.zip"), account: accountHtml({ origin: "https://humanity.zip" }), home: readFileSync(join(process.cwd(), "site", "index.html"), "utf8") };
  it.each(Object.entries(pages))("%s has no inline script, so script-src can be 'self' alone", (_n, html) => {
    expect(html.match(/<script(?![^>]*\bsrc=)/g)).toBeNull();
  });
  it("allows scripts from the site only, and no framing", () => {
    const csp = htmlResponse("<p>x</p>").headers.get("content-security-policy")!;
    expect(csp).toContain("script-src 'self';");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
