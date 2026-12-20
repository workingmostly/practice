import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ["@practice/brand"],
  // Programs became Plans, then Plans split into Training and Nutrition: keep old links and bookmarks working.
  // ourpractice.co/<handle> is a coach's profile (the website rewrites it to /p/<handle>). Do the
  // same here, so localhost:3000/<handle> shows it too. As a fallback, only when no page matches.
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/:handle([a-z0-9][a-z0-9-]{1,38}[a-z0-9])", destination: "/p/:handle" }] }
  },
  async redirects() {
    return [
      { source: "/programs", destination: "/training", permanent: true },
      { source: "/plans", destination: "/training", permanent: true },
      { source: "/:old(plans|programs)/nutrition/:path*", destination: "/nutrition/:path*", permanent: true },
      { source: "/:old(plans|programs)/nutrition", destination: "/nutrition", permanent: true },
      { source: "/:old(plans|programs)/integrations", destination: "/training", permanent: true },
      { source: "/:old(plans|programs)/:path*", destination: "/training/:path*", permanent: true },
    ]
  },
  experimental: {
    // Keep pages you've just seen for 30 seconds, so going back to one (Clients after a client's
    // page, say) shows it at once. Any change saved in the app clears this, so nothing goes stale.
    staleTimes: { dynamic: 30 },
    // Coach profiles are served at ourpractice.co/<handle> through a rewrite on the website,
    // so their enquiry form posts from that origin. 5 MB leaves room for a 4 MB certificate upload.
    serverActions: { allowedOrigins: ["ourpractice.co", "www.ourpractice.co"], bodySizeLimit: "5mb" },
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
