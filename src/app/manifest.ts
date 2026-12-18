import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Phi Dara",
    short_name: "Phi Dara",
    description: "A calm planner for your day: tasks, calendar, self-care and habits.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7f2",
    theme_color: "#4f6f58",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
