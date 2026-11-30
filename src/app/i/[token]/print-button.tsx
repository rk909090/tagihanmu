"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";

export function PrintButton({ auto = false }: { auto?: boolean }) {
  useEffect(() => {
    if (!auto) return;
    // beri waktu font & gambar termuat sebelum dialog cetak muncul
    const t = setTimeout(() => window.print(), 700);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <button type="button" className="btn btn-pink btn-sm" onClick={() => window.print()}>
      <Printer className="size-4" strokeWidth={3} /> Unduh PDF / Cetak
    </button>
  );
}
