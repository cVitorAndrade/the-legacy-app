import type { NextConfig } from "next";
import dotenv from "dotenv";
import path from "path";

const monorepoRoot = path.resolve(import.meta.dirname, "../..");

dotenv.config({ path: path.resolve(monorepoRoot, ".env"), quiet: true });

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: monorepoRoot,
};

export default nextConfig;
