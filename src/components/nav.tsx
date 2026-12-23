"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlarmClock, FileText, House, Package, Plus, Settings, Users } from "lucide-react";

const ITEMS = [
  { href: "/dashboard", label: "Beranda", icon: House, color: "var(--c-yellow)" },
  { href: "/invoices", label: "Invoice", icon: FileText, color: "var(--c-sky)" },
  { href: "/clients", label: "Klien", icon: Users, color: "var(--c-pink)" },
  { href: "/services", label: "Layanan", icon: Package, color: "var(--c-mint)" },
  { href: "/reminders", label: "Pengingat", icon: AlarmClock, color: "var(--c-orange)" },
  { href: "/settings", label: "Pengaturan", icon: Settings, color: "var(--c-lavender)" },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

export function SideNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-2" aria-label="Navigasi utama">
      <Link href="/invoices/new" className="btn btn-pink mb-4 w-full text-lg">
        <Plus className="size-5" strokeWidth={3.5} /> Invoice Baru
      </Link>
      {ITEMS.map(({ href, label, icon: Icon, color }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-2xl border-[3px] px-3 py-2.5 font-display text-lg font-semibold transition-all ${
              active ? "border-ink shadow-[3px_3px_0_var(--c-ink)]" : "border-transparent hover:border-ink hover:bg-cream"
            }`}
            style={active ? { background: color } : undefined}
          >
            <Icon className="size-5" strokeWidth={2.75} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const left = ITEMS.slice(0, 2);
  const right = [ITEMS[2], ITEMS[3]];
  const tab = ({ href, label, icon: Icon, color }: (typeof ITEMS)[number]) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className="flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-extrabold"
      >
        <span
          className={`grid h-8 w-12 place-items-center rounded-full border-[2.5px] transition-all ${active ? "border-ink" : "border-transparent"}`}
          style={active ? { background: color } : undefined}
        >
          <Icon className="size-5" strokeWidth={2.75} />
        </span>
        {label}
      </Link>
    );
  };
  return (
    <nav
      aria-label="Navigasi bawah"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-ink bg-white lg:hidden"
    >
      <div className="mx-auto flex max-w-lg items-end px-2 pt-1">
        {left.map(tab)}
        <div className="flex flex-1 justify-center">
          <Link
            href="/invoices/new"
            aria-label="Buat invoice baru"
            className="-mt-7 grid size-16 place-items-center rounded-full border-[3px] border-ink bg-pink shadow-[3px_3px_0_var(--c-ink)] transition-transform active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
          >
            <Plus className="size-8" strokeWidth={3.5} />
          </Link>
        </div>
        {right.map(tab)}
      </div>
    </nav>
  );
}
