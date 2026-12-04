import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingRoot: import.meta.dirname,
  // Route handlers read content/*.md at runtime; ship those files with every function.
  outputFileTracingIncludes: { "/*": ["./content/**", "./site/**"] },
};

export default config;
