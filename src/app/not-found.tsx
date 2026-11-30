import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Image src="/illustrations/empty-invoices.png" alt="" width={200} height={200} className="animate-floaty" />
      <h1 className="mt-4 text-3xl font-bold">Halaman tidak ditemukan 🤔</h1>
      <p className="mt-2 max-w-sm font-bold text-muted">Mungkin sudah dihapus, atau link-nya salah ketik.</p>
      <Link href="/dashboard" className="btn btn-yellow mt-6">Ke beranda</Link>
    </main>
  );
}
