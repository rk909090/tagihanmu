"use client";

import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function InstallApp() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- membaca kemampuan browser hanya bisa di client */
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window));
    /* eslint-enable react-hooks/set-state-in-effect */
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return (
    <section className="card bg-sky-soft p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Smartphone className="size-5" strokeWidth={2.75} /> Pasang di HP
      </h2>
      {installed ? (
        <p className="mt-2 font-bold">✅ Tagihanmu sudah terpasang sebagai aplikasi.</p>
      ) : deferred ? (
        <>
          <p className="mt-1 text-sm font-semibold">Pasang Tagihanmu di layar utama biar bisa dibuka seperti aplikasi biasa.</p>
          <button
            type="button"
            className="btn btn-yellow btn-sm mt-3 w-full"
            onClick={async () => {
              await deferred.prompt();
              const choice = await deferred.userChoice;
              if (choice.outcome === "accepted") setInstalled(true);
              setDeferred(null);
            }}
          >
            Pasang aplikasi
          </button>
        </>
      ) : isIOS ? (
        <p className="mt-1 text-sm font-semibold">
          Di iPhone/iPad: buka di Safari, ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas), lalu pilih <b>Tambah ke Layar Utama</b>.
        </p>
      ) : (
        <p className="mt-1 text-sm font-semibold">
          Buka di Chrome/Edge HP, lalu pilih menu <b>⋮ → Instal aplikasi / Tambahkan ke layar utama</b>. Instalasi PWA butuh HTTPS (atau localhost).
        </p>
      )}
    </section>
  );
}
