import type { MetadataRoute } from "next";

/** Lets phones install Wasl on the home screen and open it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: "وصل · كل كاش بوصل",
    short_name: "وصل",
    description: "إيصال رقمي مؤكد لكل مبلغ نقدي بينك وبين الآخرين.",
    lang: "ar",
    dir: "rtl",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#4F46E5",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
