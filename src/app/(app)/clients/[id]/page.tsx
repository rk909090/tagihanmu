import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, MapPin, MessageCircle, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getClient, getSettings, listInvoices } from "@/lib/data";
import { formatMoney, toWhatsAppNumber, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/server-ui";
import { InvoiceList } from "@/components/invoice-list";
import { ConfirmAction } from "@/components/modal";
import { deleteClient } from "@/app/actions/clients";

export const metadata: Metadata = { title: "Detail Klien" };

export default async function ClientDetailPage({ params }: PageProps<"/clients/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const client = await getClient(user.id, id);
  if (!client) notFound();
  const settings = await getSettings(user.id);
  const today = todayISO(settings.timezone);
  const invoices = await listInvoices(user.id, { clientId: id, today });
  const wa = toWhatsAppNumber(client.phone);

  // Ringkasan per mata uang
  const sums = new Map<string, { billed: number; paid: number }>();
  for (const inv of invoices) {
    if (inv.status === "cancelled" || inv.status === "draft") continue;
    const s = sums.get(inv.currency) ?? { billed: 0, paid: 0 };
    s.billed += inv.total;
    s.paid += inv.amount_paid;
    sums.set(inv.currency, s);
  }

  return (
    <div>
      <PageHeader
        back={{ href: "/clients", label: "Klien" }}
        title={client.company || client.name}
        subtitle={client.company ? client.name : undefined}
        action={
          <>
            <Link href={`/invoices/new?client=${client.id}`} className="btn btn-pink">
              <Plus className="size-5" strokeWidth={3.5} /> Invoice
            </Link>
            <Link href={`/clients/${client.id}/edit`} className="btn">
              <Pencil className="size-4" strokeWidth={3} /> Edit
            </Link>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <aside className="space-y-4">
          <section className="card space-y-3 p-5">
            <h2 className="text-lg font-bold">📇 Kontak</h2>
            {client.email ? (
              <a href={`mailto:${client.email}`} className="flex items-center gap-2 font-bold hover:underline">
                <Mail className="size-4 shrink-0" strokeWidth={2.75} /> <span className="truncate">{client.email}</span>
              </a>
            ) : (
              <p className="text-sm font-semibold text-muted">Belum ada email</p>
            )}
            {client.phone && (
              <p className="flex items-center gap-2 font-bold">
                <Phone className="size-4 shrink-0" strokeWidth={2.75} /> {client.phone}
              </p>
            )}
            {client.address && (
              <p className="flex items-start gap-2 whitespace-pre-line text-sm font-semibold">
                <MapPin className="mt-0.5 size-4 shrink-0" strokeWidth={2.75} /> {client.address}
              </p>
            )}
            {wa && (
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="btn btn-mint btn-sm w-full">
                <MessageCircle className="size-4" strokeWidth={3} /> Chat WhatsApp
              </a>
            )}
          </section>

          {sums.size > 0 && (
            <section className="card space-y-2 bg-cream p-5">
              <h2 className="text-lg font-bold">💰 Ringkasan</h2>
              {[...sums.entries()].map(([cur, s]) => (
                <div key={cur} className="text-sm font-bold">
                  <div className="flex justify-between"><span>Ditagih</span><span>{formatMoney(s.billed, cur)}</span></div>
                  <div className="flex justify-between"><span>Dibayar</span><span>{formatMoney(s.paid, cur)}</span></div>
                  <div className="flex justify-between text-[#d6304d]"><span>Sisa</span><span>{formatMoney(s.billed - s.paid, cur)}</span></div>
                </div>
              ))}
            </section>
          )}

          {client.notes && (
            <section className="card p-5">
              <h2 className="text-lg font-bold">📝 Catatan</h2>
              <p className="mt-1 whitespace-pre-line text-sm font-semibold">{client.notes}</p>
            </section>
          )}

          <ConfirmAction
            action={deleteClient.bind(null, client.id)}
            title="Hapus klien?"
            description={
              <>
                Klien <b>{client.company || client.name}</b> akan dihapus permanen. Klien yang masih punya invoice tidak bisa dihapus.
              </>
            }
            confirmLabel="Hapus klien"
            buttonClassName="btn btn-sm w-full"
          >
            <Trash2 className="size-4" strokeWidth={3} /> Hapus klien
          </ConfirmAction>
        </aside>

        <section className="lg:col-span-2">
          <h2 className="mb-3 text-xl font-bold">🧾 Invoice ({invoices.length})</h2>
          {invoices.length ? (
            <InvoiceList rows={invoices} today={today} />
          ) : (
            <div className="card p-6 text-center font-bold">
              Belum ada invoice untuk klien ini.
              <div className="mt-3">
                <Link href={`/invoices/new?client=${client.id}`} className="btn btn-yellow">
                  <Plus className="size-5" strokeWidth={3.5} /> Buat invoice
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
