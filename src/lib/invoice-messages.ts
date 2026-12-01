// Teks pesan ke klien (WhatsApp, email, subjek) sesuai status invoice.
// Dipakai di client (dialog kirim) DAN server (email), jadi harus murni tanpa akses DB.
import { formatDate, formatMoney } from "./format";
import type { DisplayStatus } from "./invoice-calc";

/** invoice = tagihan biasa, reminder = lewat jatuh tempo, partial = dibayar sebagian, paid = lunas */
export type MessageKind = "invoice" | "reminder" | "partial" | "paid";

export function messageKind(status: DisplayStatus): MessageKind {
  if (status === "paid") return "paid";
  if (status === "overdue") return "reminder";
  if (status === "partial") return "partial";
  return "invoice";
}

export type MessageContext = {
  kind: MessageKind;
  number: string;
  title: string;
  currency: string;
  total: number;
  amountPaid: number;
  remaining: number;
  dueDate: string;
  /** Tanggal pembayaran terakhir (YYYY-MM-DD), bila ada */
  lastPaidOn: string | null;
  clientName: string;
  businessName: string;
  publicUrl: string;
};

/** Tanggal pembayaran paling akhir dari daftar pembayaran (YYYY-MM-DD). */
export function lastPaymentDate(payments: { paid_on: string }[]): string | null {
  let last: string | null = null;
  for (const p of payments) {
    const d = p.paid_on.slice(0, 10);
    if (!last || d > last) last = d;
  }
  return last;
}

/** Label tombol & judul dialog kirim. */
export function sendLabels(kind: MessageKind, isDraft: boolean) {
  switch (kind) {
    case "paid":
      return { button: "Kirim bukti lunas", modalTitle: "Kirim bukti lunas 🎉", linkLabel: "Link bukti lunas untuk klien" };
    case "partial":
      return { button: "Kirim konfirmasi bayar", modalTitle: "Konfirmasi pembayaran 💰", linkLabel: "Link invoice untuk klien" };
    case "reminder":
      return { button: "Ingatkan klien", modalTitle: "Ingatkan klien ⏰", linkLabel: "Link invoice untuk klien" };
    default:
      return { button: isDraft ? "Kirim ke klien" : "Kirim ulang", modalTitle: "Kirim invoice 📨", linkLabel: "Link invoice untuk klien" };
  }
}

export function defaultEmailSubject(ctx: MessageContext) {
  const from = ctx.businessName ? ` dari ${ctx.businessName}` : "";
  switch (ctx.kind) {
    case "paid":
      return `Terima kasih! Pembayaran invoice ${ctx.number} sudah kami terima`;
    case "partial":
      return `Pembayaran diterima - sisa tagihan invoice ${ctx.number}${from}`;
    case "reminder":
      return `Pengingat: Invoice ${ctx.number}${from}`;
    default:
      return `Invoice ${ctx.number}${from}`;
  }
}

/**
 * Pesan ke klien. includeLink=false untuk email (link sudah jadi tombol di email).
 */
export function buildClientMessage(ctx: MessageContext, { includeLink = true }: { includeLink?: boolean } = {}) {
  const m = (n: number) => formatMoney(n, ctx.currency);
  const proj = ctx.title ? ` (${ctx.title})` : "";
  const first = ctx.clientName.trim().split(/\s+/)[0] || "Kak";
  const greet = `Halo ${first} 👋`;
  const sign = ctx.businessName ? `\n\nSalam,\n${ctx.businessName}` : "";
  const link = (label: string) => (includeLink ? `\n\n${label}\n${ctx.publicUrl}` : "");
  const paidOn = ctx.lastPaidOn ? ` pada ${formatDate(ctx.lastPaidOn)}` : "";

  switch (ctx.kind) {
    case "paid":
      return (
        `${greet}\n\n` +
        `Terima kasih banyak! Pembayaran untuk invoice ${ctx.number}${proj} sebesar ${m(ctx.amountPaid)} sudah kami terima${paidOn}. ` +
        `Invoice ini sekarang LUNAS ✅` +
        link("Bukti pelunasan bisa dilihat & diunduh di sini:") +
        `\n\nSenang sekali bisa bekerja sama. Semoga sukses selalu, dan sampai jumpa di proyek berikutnya! 🙏` +
        sign
      );
    case "partial":
      return (
        `${greet}\n\n` +
        `Terima kasih, pembayaran untuk invoice ${ctx.number}${proj} sudah kami terima. ` +
        `Total yang sudah dibayar: ${m(ctx.amountPaid)} dari ${m(ctx.total)}.\n\n` +
        `Sisa tagihan: ${m(ctx.remaining)}, jatuh tempo ${formatDate(ctx.dueDate)}.` +
        link("Detail & cara pembayaran sisa tagihan:") +
        `\n\nTerima kasih atas kerja samanya! 🙏` +
        sign
      );
    case "reminder":
      return (
        `${greet}\n\n` +
        `Mau mengingatkan dengan sopan, invoice ${ctx.number}${proj} sudah melewati jatuh tempo (${formatDate(ctx.dueDate)}). ` +
        (ctx.amountPaid > 0
          ? `Terima kasih untuk pembayaran ${m(ctx.amountPaid)} yang sudah masuk; sisa tagihannya ${m(ctx.remaining)}.`
          : `Total tagihannya ${m(ctx.remaining)}.`) +
        link("Detail & cara pembayaran bisa dilihat di sini:") +
        `\n\nKalau sudah transfer, abaikan pesan ini ya. Terima kasih banyak! 🙏` +
        sign
      );
    default:
      return (
        `${greet}\n\n` +
        `Berikut invoice ${ctx.number}${proj} sebesar ${m(ctx.remaining)}, jatuh tempo ${formatDate(ctx.dueDate)}.` +
        link("Detail & cara pembayaran:") +
        `\n\nTerima kasih atas kerja samanya! 🙏` +
        sign
      );
  }
}
