import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { accountHtml } from "./accountPage";
import { connectHtml } from "./connect";
import { corpusHtml } from "./corpus";
import { htmlResponse, ipBucket } from "./security";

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

describe("the IP bucket", () => {
  it("leaves IPv4 alone and maps IPv4-in-IPv6 to it", () => {
    expect(ipBucket("203.0.113.7")).toBe("203.0.113.7");
    expect(ipBucket("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });
  it("gives every address in one IPv6 /64 the same bucket, and another /64 another", () => {
    const a = ipBucket("2001:db8:abcd:12:1:2:3:4"), b = ipBucket("2001:0db8:abcd:0012:ffff::9");
    expect(a).toBe(b);
    expect(ipBucket("2001:db8:abcd:13::1")).not.toBe(a);
  });
  it("expands :: before it cuts", () => expect(ipBucket("2001:db8::1")).toBe(ipBucket("2001:db8:0:0:0:0:0:99")));
});
