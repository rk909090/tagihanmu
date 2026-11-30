import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Aplikasi ini sepenuhnya berisi data per-pengguna dari database, jadi kita pakai
  // model caching klasik (dinamis per request) agar sederhana dan bebas jebakan prerender.
  cacheComponents: false,
  partialPrefetching: false,
  // Izinkan membuka dev server dari HP di jaringan Wi-Fi yang sama (mis. http://192.168.1.10:3000)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb", // upload logo (maks 1 MB) + overhead multipart
    },
  },
  // Tailwind diproses lewat PostCSS (postcss.config.mjs). Build produksi memakai webpack
  // (`next build --webpack`) karena di server build Hostinger, Turbopack gagal menjalankan
  // proses Node terpisah untuk loader CSS.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
