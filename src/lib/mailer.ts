import "server-only";
import crypto from "node:crypto";
import type { InvoiceFull, Settings } from "./data";
import { formatDate, formatMoney } from "./format";
import { lastPaymentDate, type MessageKind } from "./invoice-messages";

/** Situs resmi Tagihanmu: dipakai di footer email (logo & tautan), bukan APP_URL lokal. */
export const TAGIHANMU_SITE = "https://tagihanmu.my.id";
const RESEND_DEFAULT_FROM = "onboarding@resend.dev";

/** Pengiriman email aktif bila RESEND_API_KEY diisi. */
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

/** Alamat pengirim (harus di domain yang sudah diverifikasi di Resend). */
export function senderAddress() {
  return process.env.RESEND_FROM_EMAIL?.trim() || RESEND_DEFAULT_FROM;
}

/** true bila masih memakai alamat uji Resend (hanya bisa kirim ke email pemilik akun Resend). */
export function usingResendTestSender() {
  return senderAddress().toLowerCase().endsWith("@resend.dev");
}

export function appUrl() {
  return (process.env.APP_URL || "http://localhost:3100").replace(/\/+$/, "");
}

export function publicInvoiceUrl(token: string) {
  return `${appUrl()}/i/${token}`;
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Nama tampilan pengirim yang aman untuk header From (tanpa kutip, <>, atau baris baru). */
function displayName(s: string) {
  return s.replace(/["<>\r\n\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 70);
}

export type Sender = { name: string; email: string };

/** Identitas pengirim dari data pengguna: nama usaha (atau nama akun) + email usaha (atau email login). */
export function senderFromUser(settings: Settings, user: { name: string; email: string }): Sender {
  return {
    name: settings.business_name?.trim() || user.name,
    email: settings.business_email?.trim() || user.email,
  };
}

export type InvoiceEmail = {
  from: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
};

/** Menyusun email invoice. Dipakai untuk pratinjau DAN pengiriman, sehingga isinya identik. */
export function buildInvoiceEmail(opts: {
  invoice: InvoiceFull;
  settings: Settings;
  sender: Sender;
  subject: string;
  message: string;
  /** Jenis email sesuai status invoice (lihat lib/invoice-messages.ts) */
  kind: MessageKind;
}): InvoiceEmail {
  const { invoice: inv, settings: s, sender, kind } = opts;
  const link = publicInvoiceUrl(inv.public_token);
  const remaining = Math.max(0, inv.total - inv.amount_paid);
  const name = displayName(sender.name) || "Tagihanmu";
  const from = `${name} via Tagihanmu <${senderAddress()}>`;
  const money = (n: number) => formatMoney(n, inv.currency);
  const paidOn = lastPaymentDate(inv.payments);
  const isPaid = kind === "paid";
  const hasPaid = inv.amount_paid > 0;

  const row = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:6px 0;color:#6b6480">${label}</td><td style="padding:6px 0;text-align:right;${strong ? "font-weight:bold" : ""}">${value}</td></tr>`;
  const totalRow = (label: string, value: string, bg: string) =>
    `<tr><td style="padding:10px 8px;border-top:2px dashed #1f1a2e;font-weight:bold;background:${bg}">${label}</td><td style="padding:10px 8px;border-top:2px dashed #1f1a2e;text-align:right;font-weight:bold;font-size:18px;background:${bg}">${value}</td></tr>`;

  const detailRows = [
    row("Untuk", esc(inv.client.company || inv.client.name), true),
    inv.title ? row("Proyek", esc(inv.title)) : "",
    row("Tanggal invoice", formatDate(inv.issue_date)),
    isPaid ? "" : row("Jatuh tempo", formatDate(inv.due_date)),
    hasPaid ? row("Total invoice", money(inv.total)) : "",
    hasPaid ? row("Sudah dibayar", `<span style="color:#059669;font-weight:bold">${money(inv.amount_paid)}</span>`) : "",
    isPaid && paidOn ? row("Tanggal lunas", formatDate(paidOn)) : "",
    isPaid ? totalRow("Status", "LUNAS ✅", "#d1fae5") : totalRow(hasPaid ? "Sisa tagihan" : "Total tagihan", money(remaining), "#ffffff"),
  ].join("");

  const headerBg = isPaid ? "#6ee7b7" : "#ffd93d";
  const headerLabel = isPaid ? `LUNAS ✓ · INVOICE ${esc(inv.number)}` : `INVOICE ${esc(inv.number)}`;
  const buttonLabel = isPaid ? "Lihat &amp; unduh bukti lunas" : "Lihat &amp; unduh invoice";
  const thanksBox = isPaid
    ? `<div style="margin:0 0 18px;background:#d1fae5;border:2px solid #1f1a2e;border-radius:14px;padding:12px 14px;font-size:14px;font-weight:bold">🎉 Terima kasih! Pembayaran sudah kami terima dan invoice ini sudah lunas.</div>`
    : kind === "partial"
      ? `<div style="margin:0 0 18px;background:#ede9fe;border:2px solid #1f1a2e;border-radius:14px;padding:12px 14px;font-size:14px;font-weight:bold">💜 Terima kasih, pembayaran ${money(inv.amount_paid)} sudah kami terima. Sisa tagihan ${money(remaining)}.</div>`
      : "";
  // Info rekening tidak perlu ditampilkan lagi bila sudah lunas
  const paymentInfo = !isPaid && s.payment_info
    ? `<div style="margin-top:18px;background:#fff1c9;border:2px solid #1f1a2e;border-radius:14px;padding:12px 14px;font-size:13px;white-space:pre-line"><b>Info pembayaran</b><br>${esc(s.payment_info)}</div>`
    : "";

  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(opts.subject)}</title></head>
<body style="margin:0;padding:0;background:#fffbf0;font-family:Arial,Helvetica,sans-serif;color:#1f1a2e">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px">
    <div style="background:#ffffff;border:3px solid #1f1a2e;border-radius:20px;box-shadow:5px 5px 0 #1f1a2e;overflow:hidden">
      <div style="background:${headerBg};border-bottom:3px solid #1f1a2e;padding:18px 22px">
        <div style="font-size:13px;font-weight:bold;letter-spacing:.5px">${headerLabel}</div>
        <div style="font-size:22px;font-weight:bold;margin-top:4px">${esc(sender.name || "Invoice")}</div>
      </div>
      <div style="padding:22px">
        <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 18px;background:#f3f0ff;border:2px solid #1f1a2e;border-radius:14px">
          <tr><td style="padding:10px 14px;font-size:13px;line-height:1.5">
            <span style="color:#6b6480">Dari</span><br>
            <b>${esc(sender.name)}</b><br>
            <a href="mailto:${esc(sender.email)}" style="color:#1f1a2e">${esc(sender.email)}</a>
          </td></tr>
        </table>
        ${thanksBox}
        <p style="white-space:pre-line;margin:0 0 18px;font-size:15px;line-height:1.55">${esc(opts.message)}</p>
        <table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">
          ${detailRows}
        </table>
        <div style="text-align:center;margin:22px 0 6px">
          <a href="${esc(link)}" style="display:inline-block;background:${isPaid ? "#6ee7b7" : "#ff8fab"};color:#1f1a2e;text-decoration:none;font-weight:bold;padding:13px 22px;border:3px solid #1f1a2e;border-radius:14px;box-shadow:4px 4px 0 #1f1a2e">${buttonLabel}</a>
        </div>
        ${paymentInfo}
        <p style="margin:18px 0 0;font-size:12px;color:#6b6480">Ada pertanyaan? Cukup balas email ini, balasanmu akan langsung diterima ${esc(sender.name)}.</p>
      </div>
    </div>
    <div style="text-align:center;margin-top:22px">
      <a href="${TAGIHANMU_SITE}" style="text-decoration:none">
        <img src="${TAGIHANMU_SITE}/illustrations/logo.png" width="150" height="50" alt="Tagihanmu" style="display:inline-block;border:0;width:150px;height:auto">
      </a>
      <p style="margin:6px 0 0;font-size:12px;color:#6b6480;line-height:1.5">
        Invoice ini dibuat &amp; dikirim dengan <b>Tagihanmu</b>, aplikasi invoice ceria untuk freelancer.<br>
        <a href="${TAGIHANMU_SITE}" style="color:#1f1a2e;font-weight:bold">tagihanmu.my.id</a>
      </p>
    </div>
  </div>
</body></html>`;

  const text = [
    `Dari: ${sender.name} <${sender.email}>`,
    "",
    opts.message,
    "",
    `Invoice ${inv.number}${inv.title ? ` (${inv.title})` : ""}`,
    ...(isPaid
      ? [
          `Total invoice: ${money(inv.total)}`,
          `Sudah dibayar: ${money(inv.amount_paid)}${paidOn ? ` (lunas ${formatDate(paidOn)})` : ""}`,
          "Status: LUNAS",
          "",
          `Lihat & unduh bukti lunas: ${link}`,
        ]
      : [
          ...(hasPaid ? [`Total invoice: ${money(inv.total)}`, `Sudah dibayar: ${money(inv.amount_paid)}`] : []),
          `${hasPaid ? "Sisa tagihan" : "Total tagihan"}: ${money(remaining)}`,
          `Jatuh tempo: ${formatDate(inv.due_date)}`,
          "",
          `Lihat & unduh invoice: ${link}`,
          s.payment_info ? `\nInfo pembayaran:\n${s.payment_info}` : "",
        ]),
    "",
    "--",
    `Invoice ini dibuat & dikirim dengan Tagihanmu - ${TAGIHANMU_SITE}`,
  ].join("\n");

  return { from, replyTo: sender.email, subject: opts.subject, html, text };
}

/** Kirim lewat Resend REST API (https://resend.com/docs/api-reference/emails/send-email). */
export async function sendViaResend(
  email: InvoiceEmail,
  to: string,
  cc?: string,
  /** Kunci tetap agar pengiriman ulang tidak menghasilkan email ganda */
  idempotencyKey: string = crypto.randomUUID(),
): Promise<{ id: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) throw new Error("RESEND_API_KEY belum diisi.");
  // RESEND_API_URL hanya untuk pengujian (server tiruan); default ke API resmi.
  const base = (process.env.RESEND_API_URL || "https://api.resend.com").replace(/\/+$/, "");
  const res = await fetch(`${base}/emails`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: email.from,
      to: [to],
      ...(cc ? { cc: [cc] } : {}),
      reply_to: email.replyTo,
      subject: email.subject,
      html: email.html,
      text: email.text,
      tags: [{ name: "app", value: "tagihanmu" }],
    }),
    signal: AbortSignal.timeout(20000),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
  if (!res.ok || !body.id) {
    throw new Error(body.message || body.name || `Resend menolak permintaan (HTTP ${res.status}).`);
  }
  return { id: body.id };
}
