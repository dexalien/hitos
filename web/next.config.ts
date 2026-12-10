import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["hitos-off-chain"],
  agentRules: false,
  experimental: { externalDir: true, agentUpgrade: false },
  webpack: (cfg) => {
    // Mesh ships WebAssembly for CBOR and address handling.
    cfg.experiments = { ...cfg.experiments, asyncWebAssembly: true, layers: true };
    return cfg;
  },
};

export default config;
