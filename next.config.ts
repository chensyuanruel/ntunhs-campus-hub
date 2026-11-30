import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep browser-test compilation separate from the running local site.
  distDir: process.env.APP_ENV === "test" ? ".next-test" : ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
