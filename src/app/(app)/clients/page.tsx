import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Phone, Plus, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listClients } from "@/lib/data";
import { EmptyState, PageHeader } from "@/components/server-ui";

export const metadata: Metadata = { title: "Klien" };

const COLORS = ["var(--c-pink)", "var(--c-sky)", "var(--c-mint)", "var(--c-lavender)", "var(--c-orange)", "var(--c-yellow)"];

export default async function ClientsPage({ searchParams }: PageProps<"/clients">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const clients = await listClients(user.id, q);

  return (
    <div>
      <PageHeader
        title="Klien"
        subtitle="Orang-orang baik yang membayar tagihanmu 💖"
        action={
          <Link href="/clients/new" className="btn btn-pink">
            <Plus className="size-5" strokeWidth={3.5} /> Tambah klien
          </Link>
        }
      />

      {(clients.length > 0 || q) && (
        <form className="mb-5 flex gap-2" role="search">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2" strokeWidth={2.75} />
            <input name="q" defaultValue={q} className="input pl-10" placeholder="Cari nama, perusahaan, email..." aria-label="Cari klien" />
          </div>
          <button className="btn btn-yellow" type="submit">Cari</button>
        </form>
      )}

      {clients.length === 0 ? (
        q ? (
          <EmptyState image="empty-clients" title="Tidak ketemu" text={`Tidak ada klien yang cocok dengan "${q}".`} action={<Link href="/clients" className="btn">Reset pencarian</Link>} />
        ) : (
          <EmptyState
            image="empty-clients"
            title="Belum ada klien"
            text="Tambahkan klien pertamamu supaya bisa langsung dibuatkan invoice."
            action={
              <Link href="/clients/new" className="btn btn-yellow">
                <Plus className="size-5" strokeWidth={3.5} /> Tambah klien
              </Link>
            }
          />
        )
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {clients.map((c, i) => (
            <li key={c.id} className="animate-pop" style={{ animationDelay: `${Math.min(i, 9) * 35}ms` }}>
              <Link href={`/clients/${c.id}`} className="card flex h-full flex-col p-4 transition-transform hover:-translate-y-1 hover:shadow-[6px_6px_0_var(--c-ink)]">
                <div className="flex items-center gap-3">
                  <span
                    className="grid size-12 shrink-0 place-items-center rounded-2xl border-[3px] border-ink font-display text-xl font-bold"
                    style={{ background: COLORS[c.id % COLORS.length] }}
                  >
                    {(c.company || c.name).charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-semibold">{c.company || c.name}</p>
                    {c.company && <p className="truncate text-sm font-bold text-muted">{c.name}</p>}
                  </div>
                </div>
                <div className="mt-3 space-y-1 text-sm font-semibold text-muted">
                  {c.email && (
                    <p className="flex items-center gap-2 truncate"><Mail className="size-4 shrink-0" strokeWidth={2.5} />{c.email}</p>
                  )}
                  {c.phone && (
                    <p className="flex items-center gap-2"><Phone className="size-4 shrink-0" strokeWidth={2.5} />{c.phone}</p>
                  )}
                </div>
                <div className="mt-auto flex flex-wrap gap-2 pt-3 text-xs">
                  <span className="badge bg-cream">{c.invoice_count} invoice</span>
                  {c.unpaid_count > 0 && <span className="badge bg-pink-soft">{c.unpaid_count} belum lunas</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
