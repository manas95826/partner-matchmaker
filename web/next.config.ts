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
  // Static showcase deploys (e.g. Vercel) have no Qdrant or Gateway behind them:
  // open on the blog; /blog and /tutorial are fully static.
  async redirects() {
    return process.env.SHOWCASE_ONLY === "1" ? [{ source: "/", destination: "/blog", permanent: false }] : [];
  },
};

export default nextConfig;
