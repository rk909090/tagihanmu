import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { queryOne } from "@/lib/db";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Mulai" };

export default async function SetupPage() {
  await connection(); // selalu cek DB saat request, jangan di-prerender saat build
  const users = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM users");
  if (users?.n) redirect("/login");
  return (
    <div className="card card-lg p-6 animate-pop sm:p-8">
      <span className="badge bg-mint">✨ Pertama kali</span>
      <h1 className="mt-3 text-3xl font-bold">Ayo kenalan dulu!</h1>
      <p className="mb-6 mt-1 font-semibold text-muted">Buat akun pemilik Tagihanmu. Cukup sekali saja.</p>
      <SetupForm />
    </div>
  );
}
