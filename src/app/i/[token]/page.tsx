import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { execute } from "@/lib/db";
import { addEvent, getInvoiceByToken, getSettings } from "@/lib/data";
import { formatDate, formatMoney, todayISO } from "@/lib/format";
import { displayStatus } from "@/lib/invoice-calc";
import { lastPaymentDate } from "@/lib/invoice-messages";
import { InvoiceDocument } from "@/components/invoice-document";
import { StatusBadge } from "@/components/ui";
import { PrintButton } from "./print-button";

export const metadata: Metadata = {
  title: "Invoice",
  robots: { index: false, follow: false },
};

export default async function PublicInvoicePage({ params, searchParams }: PageProps<"/i/[token]">) {
  const { token } = await params;
  const inv = await getInvoiceByToken(token);
  if (!inv) notFound();
  const viewer = await getCurrentUser();
  const isOwner = viewer?.id === inv.user_id;
  if (inv.status === "draft" && !isOwner) notFound();

  // Catat "dilihat klien" saat pertama kali dibuka oleh selain pemilik.
  // Bot pratinjau link (WhatsApp, Telegram, dll.) diabaikan agar tidak salah tercatat.
  const ua = (await headers()).get("user-agent") ?? "";
  const isBot = /bot|crawl|spider|preview|whatsapp|facebookexternalhit|telegram|slack|discord|skype|linkedin|embedly|curl|wget/i.test(ua);
  if (!isOwner && !isBot && !inv.viewed_at) {
    const res = await execute("UPDATE invoices SET viewed_at = NOW() WHERE id = ? AND viewed_at IS NULL", [inv.id]);
    if (res.affectedRows > 0) await addEvent(inv.id, "viewed", "Dibuka pertama kali oleh klien");
  }

  const settings = await getSettings(inv.user_id);
  const today = todayISO(settings.timezone);
  const status = displayStatus(inv.status, inv.due_date, today);
  const remaining = Math.max(0, inv.total - inv.amount_paid);
  const lastPaid = lastPaymentDate(inv.payments);
  const sp = await searchParams;
  const autoPrint = sp.print === "1";

  return (
    <main className="mx-auto w-full max-w-4xl px-3 py-5 sm:px-6 sm:py-10">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-sm font-semibold text-muted">Invoice dari</p>
          <p className="font-display text-2xl font-bold">{settings.business_name || "Freelancer"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={status} />
          <PrintButton auto={autoPrint} />
        </div>
      </div>

      {isOwner && (
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-ink bg-lavender-soft px-4 py-3 font-bold">
          <span>👋 Ini tampilan yang dilihat klienmu{inv.status === "draft" ? " (draft hanya terlihat olehmu)" : ""}.</span>
          <Link href={`/invoices/${inv.id}`} className="btn btn-sm">Kembali ke aplikasi</Link>
        </div>
      )}

      {status !== "paid" && status !== "cancelled" && remaining > 0 && (
        <section className="no-print card mb-5 flex items-center gap-4 bg-yellow p-4 sm:p-5">
          <Image src="/illustrations/mascot.png" alt="" width={84} height={84} className="animate-wiggle w-16 shrink-0 sm:w-20" />
          <div>
            {inv.amount_paid > 0 && (
              <p className="mb-1 text-sm font-bold">
                💜 Terima kasih, pembayaran {formatMoney(inv.amount_paid, inv.currency)} sudah diterima.
              </p>
            )}
            <p className="font-bold">{inv.amount_paid > 0 ? "Sisa yang perlu dibayar" : "Total yang perlu dibayar"}</p>
            <p className="font-display text-3xl font-bold">{formatMoney(remaining, inv.currency)}</p>
            <p className="text-sm font-bold">Jatuh tempo {formatDate(inv.due_date, true)}</p>
          </div>
        </section>
      )}
      {status === "paid" && (
        <section className="no-print card mb-5 flex items-center gap-4 bg-mint p-4 sm:p-5">
          <Image src="/illustrations/paid.png" alt="" width={84} height={84} className="w-16 shrink-0 sm:w-20" />
          <div>
            <p className="font-display text-xl font-bold">Invoice ini sudah lunas. Terima kasih banyak! 💚</p>
            <p className="text-sm font-bold">
              Pembayaran {formatMoney(inv.amount_paid, inv.currency)} diterima
              {lastPaid ? ` pada ${formatDate(lastPaid, true)}` : ""}. Halaman ini bisa diunduh sebagai bukti lunas.
            </p>
          </div>
        </section>
      )}

      <InvoiceDocument invoice={inv} settings={settings} status={status} />

      <p className="no-print mt-6 text-center text-sm font-bold text-muted">Dibuat dengan Tagihanmu ✨</p>
    </main>
  );
}
