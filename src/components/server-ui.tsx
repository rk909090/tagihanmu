import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Illustration } from "./ui";

export function Logo({ className = "", height = 44 }: { className?: string; height?: number }) {
  // logo.png beraspek 3:1
  return (
    <Image
      src="/illustrations/logo.png"
      alt="Tagihanmu"
      width={height * 3}
      height={height}
      priority
      className={`select-none ${className}`}
      draggable={false}
    />
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-1 inline-flex items-center gap-1 text-sm font-bold text-muted hover:text-ink">
            ← {back.label}
          </Link>
        )}
        <h1 className="text-[1.75rem] font-bold leading-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 font-semibold text-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function EmptyState({
  image,
  title,
  text,
  action,
}: {
  image: Illustration;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center animate-pop">
      <Image src={`/illustrations/${image}.png`} alt="" width={190} height={190} className="animate-floaty" />
      <h2 className="mt-3 text-2xl font-bold">{title}</h2>
      <p className="mt-1 max-w-sm font-semibold text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  children,
  color,
  icon,
  href,
}: {
  label: string;
  children: ReactNode;
  color: string;
  icon: ReactNode;
  href?: string;
}) {
  const inner = (
    <div className={`card h-full p-4 transition-transform ${href ? "hover:-translate-y-1" : ""}`} style={{ background: color }}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-sm font-semibold sm:text-base">{label}</span>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border-[2.5px] border-ink bg-white">{icon}</span>
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {inner}
    </Link>
  ) : (
    inner
  );
}
