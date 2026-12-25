import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DailyWin — Daily Flow",
    short_name: "DailyWin",
    description:
      "සිංහල භාෂාවෙන් ඔබේ දවස සැලසුම් කරන්න. වැඩ, Daily Routines, Goals, ප්‍රගතිය සහ මතක් කිරීම් එකම ලස්සන තැනක.",
    id: "/",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#f4f1e9",
    theme_color: "#1e6b57",
    lang: "si",
    dir: "ltr",
    categories: ["productivity", "lifestyle", "utilities"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "අදේ වැඩ",
        short_name: "අද",
        description: "අදේ වැඩ ලැයිස්තුව බලන්න",
        url: "/?view=today",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Daily Routine",
        short_name: "Routine",
        description: "ඔබේ Daily Flow බලන්න",
        url: "/?view=schedule",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "ප්‍රගතිය",
        short_name: "ප්‍රගතිය",
        description: "ඔබේ අඛණ්ඩතාවය සහ ජයග්‍රහණ බලන්න",
        url: "/?view=insights",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
