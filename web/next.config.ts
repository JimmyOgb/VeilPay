import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@aztec/bb.js", "@noir-lang/noir_js"],
  outputFileTracingIncludes: {
    "/api/prove": [
      "./src/data/income_threshold.json",
      "./node_modules/@aztec/bb.js/**/*",
      "./node_modules/@noir-lang/noir_js/**/*",
      "./node_modules/@noir-lang/acvm_js/**/*",
      "./node_modules/@noir-lang/noirc_abi/**/*",
    ],
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
