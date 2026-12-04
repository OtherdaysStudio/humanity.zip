import { execSync } from "node:child_process";
import type { NextConfig } from "next";

// A build without .git (a CLI deploy of an export) passes the date in FILE_CHANGED.
const changed = process.env.FILE_CHANGED || (() => {
  try { return execSync("git log -1 --format=%cI -- content/file.md", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; }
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
