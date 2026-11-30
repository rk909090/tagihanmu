import "server-only";
import nodemailer from "nodemailer";
import type { InvoiceFull, Settings } from "./data";
import { formatDate, formatMoney } from "./format";

export function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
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

export async function sendInvoiceMail(opts: {
  invoice: InvoiceFull;
  settings: Settings;
  to: string;
  cc?: string;
  subject: string;
  message: string;
}) {
  const { invoice: inv, settings: s } = opts;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || "" } : undefined,
  });
  const link = publicInvoiceUrl(inv.public_token);
  const remaining = inv.total - inv.amount_paid;
  const from = s.business_name ? `"${s.business_name.replace(/"/g, "")}" <${process.env.SMTP_FROM}>` : process.env.SMTP_FROM!;

  const html = `<!doctype html><html><body style="margin:0;background:#fffbf0;font-family:Arial,Helvetica,sans-serif;color:#1f1a2e">
  <div style="max-width:560px;margin:0 auto;padding:24px">
    <div style="background:#ffffff;border:3px solid #1f1a2e;border-radius:20px;box-shadow:5px 5px 0 #1f1a2e;overflow:hidden">
      <div style="background:#ffd93d;border-bottom:3px solid #1f1a2e;padding:18px 22px">
        <div style="font-size:13px;font-weight:bold">INVOICE ${esc(inv.number)}</div>
        <div style="font-size:22px;font-weight:bold;margin-top:4px">${esc(s.business_name || "Invoice")}</div>
      </div>
      <div style="padding:22px">
        <p style="white-space:pre-line;margin:0 0 18px;font-size:15px;line-height:1.5">${esc(opts.message)}</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr><td style="padding:6px 0;color:#6b6480">Untuk</td><td style="padding:6px 0;text-align:right;font-weight:bold">${esc(inv.client.company || inv.client.name)}</td></tr>
          <tr><td style="padding:6px 0;color:#6b6480">Tanggal</td><td style="padding:6px 0;text-align:right">${formatDate(inv.issue_date)}</td></tr>
          <tr><td style="padding:6px 0;color:#6b6480">Jatuh tempo</td><td style="padding:6px 0;text-align:right">${formatDate(inv.due_date)}</td></tr>
          <tr><td style="padding:10px 0;border-top:2px dashed #1f1a2e;font-weight:bold">Total tagihan</td><td style="padding:10px 0;border-top:2px dashed #1f1a2e;text-align:right;font-weight:bold;font-size:18px">${formatMoney(remaining, inv.currency)}</td></tr>
        </table>
        <div style="text-align:center;margin:22px 0 6px">
          <a href="${link}" style="display:inline-block;background:#ff8fab;color:#1f1a2e;text-decoration:none;font-weight:bold;padding:13px 22px;border:3px solid #1f1a2e;border-radius:14px;box-shadow:4px 4px 0 #1f1a2e">Lihat &amp; unduh invoice</a>
        </div>
        ${s.payment_info ? `<div style="margin-top:18px;background:#fff1c9;border:2px solid #1f1a2e;border-radius:14px;padding:12px 14px;font-size:13px;white-space:pre-line"><b>Info pembayaran</b><br>${esc(s.payment_info)}</div>` : ""}
      </div>
    </div>
    <p style="text-align:center;color:#6b6480;font-size:12px;margin-top:16px">Dikirim dengan Tagihanmu ✨</p>
  </div></body></html>`;

  const text = `${opts.message}\n\nInvoice ${inv.number}\nTotal: ${formatMoney(remaining, inv.currency)}\nJatuh tempo: ${formatDate(inv.due_date)}\n\nLihat invoice: ${link}${
    s.payment_info ? `\n\nInfo pembayaran:\n${s.payment_info}` : ""
  }`;

  await transporter.sendMail({
    from,
    to: opts.to,
    cc: opts.cc || undefined,
    replyTo: s.business_email || undefined,
    subject: opts.subject,
    text,
    html,
  });
}
