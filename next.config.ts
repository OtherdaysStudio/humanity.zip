import { execSync } from "node:child_process";
import type { NextConfig } from "next";

const changed = (() => {
  try { return execSync("git log -1 --format=%cI -- content/file.md").toString().trim(); } catch { return ""; }
})();

const config: NextConfig = {
  env: { FILE_CHANGED: changed },
  outputFileTracingRoot: import.meta.dirname,
  // Route handlers read content/*.md at runtime; ship those files with every function.
  outputFileTracingIncludes: { "/*": ["./content/**"] },
  // The home page is Lovish's design as a static file (public/index.html), served byte for byte.
  rewrites: async () => [{ source: "/", destination: "/index.html" }],
};

export default config;
