"use client";

import Image from "next/image";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto mt-6 flex max-w-lg flex-col items-center p-8 text-center">
      <Image src="/illustrations/overdue.png" alt="" width={150} height={150} />
      <h1 className="mt-3 text-2xl font-bold">Waduh, ada yang error 😵</h1>
      <p className="mt-1 font-semibold text-muted">
        {error.message?.includes("ECONNREFUSED")
          ? "Database tidak bisa dihubungi. Pastikan MariaDB/MySQL menyala (jalankan npm run db:start)."
          : "Coba ulangi sebentar lagi. Kalau terus terjadi, cek log di terminal."}
      </p>
      {error.digest && <p className="mt-2 text-xs font-bold text-muted">Kode: {error.digest}</p>}
      <button type="button" className="btn btn-yellow mt-5" onClick={reset}>Coba lagi</button>
    </div>
  );
}
