import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Logo } from "@/components/server-ui";
import { BottomNav, SideNav } from "@/components/nav";
import { logout } from "@/app/actions/auth";
import { LogOut } from "lucide-react";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const initial = user.name.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="flex min-h-dvh">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r-[3px] border-ink bg-white p-5 lg:flex">
        <Link href="/dashboard" className="mb-8 block">
          <Logo height={50} />
        </Link>
        <SideNav />
        <div className="mt-auto rounded-2xl border-[3px] border-ink bg-cream p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full border-[3px] border-ink bg-pink font-display text-lg font-bold">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display font-semibold">{user.name}</p>
              <p className="truncate text-xs font-semibold text-muted">{user.email}</p>
            </div>
          </div>
          <form action={logout} className="mt-3">
            <button className="btn btn-sm w-full" type="submit">
              <LogOut className="size-4" strokeWidth={3} /> Keluar
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header mobile */}
        <header className="pt-safe sticky top-0 z-30 border-b-[3px] border-ink bg-white lg:hidden">
          <div className="flex h-16 items-center justify-between px-4">
            <Link href="/dashboard" aria-label="Beranda">
              <Logo height={40} />
            </Link>
            <Link
              href="/settings"
              aria-label="Pengaturan"
              className="grid size-10 place-items-center rounded-full border-[3px] border-ink bg-pink font-display text-lg font-bold shadow-[2px_2px_0_var(--c-ink)]"
            >
              {initial}
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">{children}</main>
      </div>

      <BottomNav />
    </div>
  );
}
