import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
