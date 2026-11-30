import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const users = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM users");
  if (!users?.n) redirect("/setup");
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "";
  return (
    <div className="card card-lg p-6 animate-pop sm:p-8">
      <h1 className="text-3xl font-bold">Halo lagi! 👋</h1>
      <p className="mb-6 mt-1 font-semibold text-muted">Masuk untuk lanjut nagih dengan gembira.</p>
      <LoginForm next={next} />
    </div>
  );
}
