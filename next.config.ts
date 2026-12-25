import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The desktop app ships the server on its own, without node_modules (desktop/build.mjs).
  output: process.env.JOB_RADAR_DESKTOP ? "standalone" : undefined,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  experimental: {
    // CV upload limit is 5 MB; leave room for multipart overhead.
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
