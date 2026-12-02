import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tailwind CSS v4 via its Turbopack loader (Next.js 16 default bundler).
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
  // The graft + its Hypertube SDK open a WebSocket to Graftcode Gateway and use Node APIs:
  // keep them out of the bundler and load them natively at runtime.
  serverExternalPackages: ["talent-graft", "hypertube-nodejs-sdk"],
};

export default nextConfig;
