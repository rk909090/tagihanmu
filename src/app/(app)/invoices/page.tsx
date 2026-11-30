import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings, listInvoices } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/server-ui";
import { InvoiceList } from "@/components/invoice-list";

export const metadata: Metadata = { title: "Invoice" };

const TABS = [
  { key: "", label: "Semua", color: "var(--c-yellow)" },
  { key: "draft", label: "✏️ Draft", color: "var(--c-cream)" },
  { key: "unpaid", label: "📨 Belum dibayar", color: "var(--c-sky)" },
  { key: "overdue", label: "⏰ Terlambat", color: "var(--c-pink)" },
  { key: "paid", label: "🎉 Lunas", color: "var(--c-mint)" },
  { key: "cancelled", label: "🚫 Batal", color: "var(--c-gray)" },
];

export default async function InvoicesPage({ searchParams }: PageProps<"/invoices">) {
  const user = await requireUser();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && TABS.some((t) => t.key === sp.status) ? sp.status : "";
  const q = typeof sp.q === "string" ? sp.q : "";
  const settings = await getSettings(user.id);
  const today = todayISO(settings.timezone);
  const rows = await listInvoices(user.id, { status, q, today });

  const href = (s: string) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (q) p.set("q", q);
    const qs = p.toString();
    return qs ? `/invoices?${qs}` : "/invoices";
  };

  return (
    <div>
      <PageHeader
        title="Invoice"
        subtitle="Semua tagihanmu di satu tempat 🧾"
        action={
          <Link href="/invoices/new" className="btn btn-pink">
            <Plus className="size-5" strokeWidth={3.5} /> Invoice baru
          </Link>
        }
      />

      {sp.deleted && (
        <p className="mb-4 rounded-2xl border-[3px] border-ink bg-mint-soft px-4 py-3 font-bold animate-pop">🗑️ Invoice sudah dihapus.</p>
      )}

      <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Filter status">
        {TABS.map((t) => {
          const active = t.key === status;
          return (
            <Link
              key={t.key}
              href={href(t.key)}
              aria-current={active ? "page" : undefined}
              className={`badge shrink-0 px-3.5 py-1.5 text-sm transition-transform ${active ? "-rotate-2 scale-105" : "bg-white hover:-rotate-1"}`}
              style={active ? { background: t.color } : undefined}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      <form className="mb-5 flex gap-2" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2" strokeWidth={2.75} />
          <input name="q" defaultValue={q} className="input pl-10" placeholder="Cari nomor, proyek, atau klien..." aria-label="Cari invoice" />
        </div>
        <button className="btn btn-yellow" type="submit">Cari</button>
      </form>

      {rows.length ? (
        <InvoiceList rows={rows} today={today} />
      ) : status || q ? (
        <EmptyState image="mascot" title="Kosong di sini" text="Tidak ada invoice yang cocok dengan filter ini." action={<Link href="/invoices" className="btn">Lihat semua</Link>} />
      ) : (
        <EmptyState
          image="empty-invoices"
          title="Belum ada invoice"
          text="Buat invoice pertamamu dan kirim ke klien dalam hitungan menit."
          action={
            <Link href="/invoices/new" className="btn btn-yellow">
              <Plus className="size-5" strokeWidth={3.5} /> Buat invoice
            </Link>
          }
        />
      )}
    </div>
  );
}
