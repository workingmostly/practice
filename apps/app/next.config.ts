import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ["@practice/brand"],
  experimental: {
    // Coach profiles are served at ourpractice.co/<handle> through a rewrite on the website,
    // so their enquiry form posts from that origin.
    serverActions: { allowedOrigins: ["ourpractice.co", "www.ourpractice.co"], bodySizeLimit: "3mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig
