import type { MetadataRoute } from "next";

/**
 * NOTE: display is intentionally "browser" — NOT "standalone". WebKit bug breaks
 * getUserMedia for PWAs launched from the iOS home screen. See
 * docs/implementation/mobile-web.md and docs/risks/RISK_REGISTER.md (M1).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TIKI: tactical co-watcher",
    short_name: "TIKI",
    description:
      "Watch football with tactics drawn live and voice commentary in the style you pick.",
    start_url: "/watch",
    scope: "/",
    display: "browser",
    background_color: "#F0ECE0",
    theme_color: "#D97757",
    orientation: "any",
    categories: ["sports", "entertainment", "utilities"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
