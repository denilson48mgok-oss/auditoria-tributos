import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["node:sqlite"],
  turbopack: {},
  webpack: (config, { isServer }) => {
    if (isServer) {
      if (Array.isArray(config.externals)) {
        config.externals.push("node:sqlite");
      } else if (config.externals) {
        config.externals = [config.externals, "node:sqlite"];
      } else {
        config.externals = ["node:sqlite"];
      }
    }
    return config;
  },
};

export default nextConfig;
