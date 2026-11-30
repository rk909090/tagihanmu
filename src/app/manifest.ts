import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Tagihanmu — Invoice Freelancer",
    short_name: "Tagihanmu",
    description: "Bikin & kirim invoice ke klien dengan gembira.",
    lang: "id",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fffbf0",
    theme_color: "#ffd93d",
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Invoice Baru", short_name: "Baru", url: "/invoices/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Daftar Invoice", short_name: "Invoice", url: "/invoices", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
