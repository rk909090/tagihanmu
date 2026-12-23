import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getInvoice, getSettings } from "@/lib/data";
import { dateInZone, daysBetween, formatDate, formatDateTime, formatMoney, todayISO } from "@/lib/format";
import { displayStatus } from "@/lib/invoice-calc";
import { lastPaymentDate } from "@/lib/invoice-messages";
import { emailConfigured, publicInvoiceUrl, usingResendTestSender } from "@/lib/mailer";
import { PageHeader } from "@/components/server-ui";
import { StatusBadge } from "@/components/ui";
import { InvoiceDocument } from "@/components/invoice-document";
import { InvoiceActions } from "./invoice-actions";
import { PaymentList } from "./payment-list";

export async function generateMetadata({ params }: PageProps<"/invoices/[id]">): Promise<Metadata> {
  return { title: `Invoice #${(await params).id}` };
}

const EVENT_ICON: Record<string, string> = {
  created: "✨",
  updated: "✏️",
  sent: "📨",
  viewed: "👀",
  reminder: "⏰",
  payment: "💰",
  payment_deleted: "↩️",
  cancelled: "🚫",
  reactivated: "🔄",
};

export default async function InvoiceDetailPage({ params }: PageProps<"/invoices/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  const inv = Number.isInteger(id) ? await getInvoice(user.id, id) : null;
  if (!inv) notFound();
  const settings = await getSettings(user.id);
  const today = todayISO(settings.timezone);
  const status = displayStatus(inv.status, inv.due_date, today);
  const remaining = Math.max(0, inv.total - inv.amount_paid);
  const url = publicInvoiceUrl(inv.public_token);
  const host = new URL(url).hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1" || host.startsWith("192.168.") || host.startsWith("10.");
  const late = daysBetween(inv.due_date, today);

  const banner =
    status === "paid"
      ? { img: "paid", bg: "bg-mint", title: "Lunas! 🎉", text: `Dibayar penuh${inv.paid_at ? ` pada ${formatDate(dateInZone(inv.paid_at, settings.timezone))}` : ""}. Kerja bagus!` }
      : status === "overdue"
        ? { img: "overdue", bg: "bg-pink", title: `Telat ${late} hari`, text: `Sisa ${formatMoney(remaining, inv.currency)} belum dibayar. Yuk ingatkan klien dengan sopan.` }
        : status === "draft"
          ? { img: "empty-invoices", bg: "bg-cream", title: "Masih draft", text: "Invoice ini belum dikirim. Cek sekali lagi, lalu kirim ke klien." }
          : status === "cancelled"
            ? { img: "offline", bg: "bg-[var(--c-gray)]", title: "Dibatalkan", text: "Invoice ini tidak berlaku. Kamu bisa mengaktifkannya lagi." }
            : {
                img: "login",
                bg: "bg-sky",
                title: status === "partial" ? "Dibayar sebagian" : "Menunggu pembayaran",
                text: `Sisa ${formatMoney(remaining, inv.currency)} · jatuh tempo ${formatDate(inv.due_date)}${
                  late < 0 ? ` (${-late} hari lagi)` : late === 0 ? " (hari ini)" : ""
                }.`,
              };

  return (
    <div>
      <PageHeader
        back={{ href: "/invoices", label: "Invoice" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {inv.number} <StatusBadge status={status} className="text-sm" />
          </span>
        }
        subtitle={`${inv.client.company || inv.client.name}${inv.title ? ` · ${inv.title}` : ""}`}
      />

      <section className={`card mb-5 flex items-center gap-4 overflow-hidden p-4 sm:p-5 ${banner.bg}`}>
        <Image src={`/illustrations/${banner.img}.png`} alt="" width={96} height={96} className="animate-wiggle w-20 shrink-0 sm:w-24" />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold">{banner.title}</p>
          <p className="font-bold">{banner.text}</p>
        </div>
      </section>

      <div className="mb-6">
        <InvoiceActions
          id={inv.id}
          number={inv.number}
          title={inv.title}
          status={status}
          currency={inv.currency}
          total={inv.total}
          remaining={remaining}
          amountPaid={inv.amount_paid}
          lastPaidOn={lastPaymentDate(inv.payments)}
          dueDate={inv.due_date}
          today={today}
          publicUrl={url}
          isLocalUrl={isLocal}
          emailEnabled={emailConfigured()}
          emailTestSender={usingResendTestSender()}
          businessName={settings.business_name}
          client={{ name: inv.client.name, company: inv.client.company, email: inv.client.email, phone: inv.client.phone }}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <InvoiceDocument invoice={inv} settings={settings} status={status} />
        </div>
        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="text-xl font-bold">💰 Pembayaran</h2>
            <div className="mt-2 h-4 overflow-hidden rounded-full border-[2.5px] border-ink bg-white" aria-label="Progres pembayaran">
              <div className="h-full bg-mint" style={{ width: `${inv.total > 0 ? Math.min(100, (inv.amount_paid / inv.total) * 100) : 0}%` }} />
            </div>
            <p className="mt-1 text-sm font-bold text-muted">
              {formatMoney(inv.amount_paid, inv.currency)} dari {formatMoney(inv.total, inv.currency)}
            </p>
            <PaymentList invoiceId={inv.id} payments={inv.payments} currency={inv.currency} />
          </section>

          <section className="card p-5">
            <h2 className="text-xl font-bold">🕒 Riwayat</h2>
            <ol className="mt-3 space-y-3 border-l-[3px] border-dashed border-ink pl-4">
              {inv.events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[30px] grid size-6 place-items-center rounded-full border-[2.5px] border-ink bg-white text-xs">
                    {EVENT_ICON[e.type] ?? "•"}
                  </span>
                  <p className="font-bold">{e.message}</p>
                  <p className="text-xs font-semibold text-muted">{formatDateTime(e.created_at, settings.timezone)}</p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
