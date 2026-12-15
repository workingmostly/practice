import type { MetadataRoute } from "next"

/** Lets coaches add Practice to their phone's home screen and open it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Practice",
    short_name: "Practice",
    description: "The home of your practice.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#F4F2EE",
    theme_color: "#F4F2EE",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
