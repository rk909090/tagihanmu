"use client";

import { useEffect } from "react";

/** Mendaftarkan service worker (PWA). Di mode dev hanya aktif jika NEXT_PUBLIC_SW_DEV=1 agar tidak mengganggu hot reload. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const enabled = process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_SW_DEV === "1";
    if (!enabled) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((err) => {
      console.warn("Gagal mendaftarkan service worker:", err);
    });
  }, []);
  return null;
}
