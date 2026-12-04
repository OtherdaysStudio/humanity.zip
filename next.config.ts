import { execSync } from "node:child_process";
import type { NextConfig } from "next";

// A build without .git (a CLI deploy of an export) passes the date in FILE_CHANGED and the edit count in FILE_EDITS.
const changed = process.env.FILE_CHANGED || (() => {
  try { return execSync("git log -1 --format=%cI -- content/file.md", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; }
})();

const edits = process.env.FILE_EDITS || (() => {
  try { return execSync("sh scripts/file-edits.sh", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; }
})();

const config: NextConfig = {
  env: { FILE_CHANGED: changed, FILE_EDITS: edits },
  outputFileTracingRoot: import.meta.dirname,
  // Route handlers read content/*.md at runtime; ship those files with every function.
  outputFileTracingIncludes: { "/*": ["./content/**", "./site/**"] },
};

export default config;
