"use server";

import crypto from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolConnection } from "mysql2/promise";
import { requireUser } from "@/lib/auth";
import { execute, queryOne, transaction } from "@/lib/db";
import { addEvent, getInvoice, getSettings } from "@/lib/data";
import { type ActionState, zodFieldErrors } from "@/lib/action-state";
import { calcTotals, displayStatus, type DisplayStatus, type InvoiceStatus, lineAmount, round2 } from "@/lib/invoice-calc";
import { recordManualReminder } from "@/lib/reminders";
import { messageKind } from "@/lib/invoice-messages";
import { CURRENCIES, addDaysISO, formatMoney, todayISO } from "@/lib/format";
import { buildInvoiceEmail, emailConfigured, sendViaResend, senderFromUser } from "@/lib/mailer";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");

const itemSchema = z.object({
  description: z.string().trim().min(1, "Deskripsi item wajib diisi").max(255),
  details: z.string().trim().max(2000).default(""),
  quantity: z.coerce.number({ error: "Qty harus angka" }).gt(0, "Qty harus > 0").max(1e9),
  unit: z.string().trim().max(30).default(""),
  unit_price: z.coerce.number({ error: "Harga harus angka" }).min(0, "Harga tidak boleh minus").max(1e13),
});

const invoiceSchema = z
  .object({
    client_id: z.coerce.number({ error: "Pilih klien" }).int().positive("Pilih klien dulu"),
    number: z
      .string()
      .trim()
      .max(40)
      .regex(/^[A-Za-z0-9\-_/.]*$/, "Nomor hanya boleh huruf, angka, - _ / .")
      .default(""),
    title: z.string().trim().max(160).default(""),
    issue_date: isoDate,
    due_date: isoDate,
    currency: z.enum(CURRENCIES.map((c) => c.code) as [string, ...string[]]),
    discount_type: z.enum(["percent", "amount"]),
    discount_value: z.coerce.number().min(0, "Diskon tidak boleh minus").max(1e13),
    tax_rate: z.coerce.number().min(0, "Pajak tidak boleh minus").max(100, "Pajak maks 100%"),
    notes: z.string().trim().max(3000).default(""),
    terms: z.string().trim().max(3000).default(""),
    items: z.array(itemSchema).min(1, "Tambahkan minimal 1 item").max(100),
    intent: z.enum(["save", "send"]).default("save"),
  })
  .refine((v) => v.due_date >= v.issue_date, { path: ["due_date"], message: "Jatuh tempo tidak boleh sebelum tanggal invoice" })
  .refine((v) => v.discount_type !== "percent" || v.discount_value <= 100, { path: ["discount_value"], message: "Diskon persen maks 100" });

function formatNumber(prefix: string, n: number, year: string) {
  return `${prefix}-${year}-${String(n).padStart(4, "0")}`;
}

async function nextInvoiceNumber(conn: PoolConnection, userId: number, issueDate: string) {
  const [rows] = await conn.query("SELECT invoice_prefix, next_number FROM settings WHERE user_id = ? FOR UPDATE", [userId]);
  const s = (rows as { invoice_prefix: string; next_number: number }[])[0];
  let n = s?.next_number ?? 1;
  const prefix = s?.invoice_prefix || "INV";
  // Lewati nomor yang sudah dipakai (mis. pernah diisi manual)
  for (let guard = 0; guard < 1000; guard++) {
    const candidate = formatNumber(prefix, n, issueDate.slice(0, 4));
    const [dup] = await conn.query("SELECT id FROM invoices WHERE user_id = ? AND number = ?", [userId, candidate]);
    if ((dup as unknown[]).length === 0) {
      await conn.execute("UPDATE settings SET next_number = ? WHERE user_id = ?", [n + 1, userId]);
      return candidate;
    }
    n++;
  }
  throw new Error("Gagal membuat nomor invoice unik");
}

function statusAfterTotals(current: string, total: number, paid: number): string {
  if (current === "cancelled") return current;
  if (paid > 0 && paid + 0.004 >= total) return "paid";
  if (paid > 0) return "partial";
  if (current === "paid" || current === "partial") return "sent";
  return current;
}

export async function saveInvoice(id: number | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  let payload: unknown;
  try {
    payload = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { error: "Data form rusak, coba muat ulang halaman." };
  }
  const intent = formData.get("intent") === "send" ? "send" : "save";
  const parsed = invoiceSchema.safeParse({ ...(payload as object), intent });
  if (!parsed.success) return { error: "Ada isian yang perlu dicek.", fieldErrors: zodFieldErrors(parsed.error) };
  const d = parsed.data;

  const client = await queryOne<{ id: number }>("SELECT id FROM clients WHERE id = ? AND user_id = ?", [d.client_id, me.id]);
  if (!client) return { error: "Klien tidak ditemukan.", fieldErrors: { client_id: "Klien tidak ditemukan" } };

  const items = d.items.map((it, i) => ({ ...it, position: i, amount: lineAmount(it) }));
  const totals = calcTotals({ items, discount_type: d.discount_type, discount_value: d.discount_value, tax_rate: d.tax_rate });

  let invoiceId = id;
  try {
    invoiceId = await transaction(async (conn) => {
      let number = d.number;
      if (number) {
        const [dup] = await conn.query("SELECT id FROM invoices WHERE user_id = ? AND number = ? AND id <> ?", [me.id, number, id ?? 0]);
        if ((dup as unknown[]).length) throw new UserError("Nomor invoice sudah dipakai invoice lain.", "number");
      }

      let currentId: number;
      if (id) {
        const [rows] = await conn.query("SELECT status, amount_paid, number FROM invoices WHERE id = ? AND user_id = ? FOR UPDATE", [id, me.id]);
        const cur = (rows as { status: string; amount_paid: number; number: string }[])[0];
        if (!cur) throw new UserError("Invoice tidak ditemukan.");
        if (!number) number = cur.number;
        if (cur.amount_paid > totals.total + 0.004) {
          throw new UserError("Total baru lebih kecil dari pembayaran yang sudah tercatat. Hapus pembayarannya dulu.");
        }
        const status = statusAfterTotals(cur.status, totals.total, cur.amount_paid);
        await conn.execute(
          `UPDATE invoices SET client_id=?, number=?, title=?, issue_date=?, due_date=?, currency=?, discount_type=?,
             discount_value=?, tax_rate=?, subtotal=?, discount_amount=?, tax_amount=?, total=?, notes=?, terms=?, status=?,
             paid_at = IF(?, COALESCE(paid_at, NOW()), NULL)
           WHERE id=? AND user_id=?`,
          [
            d.client_id, number, d.title, d.issue_date, d.due_date, d.currency, d.discount_type, d.discount_value,
            d.tax_rate, totals.subtotal, totals.discount, totals.tax, totals.total, d.notes, d.terms, status,
            status === "paid" ? 1 : 0, id, me.id,
          ],
        );
        await conn.execute("DELETE FROM invoice_items WHERE invoice_id = ?", [id]);
        currentId = id;
      } else {
        if (!number) number = await nextInvoiceNumber(conn, me.id, d.issue_date);
        const token = crypto.randomBytes(16).toString("hex");
        const [res] = await conn.execute(
          `INSERT INTO invoices (user_id, client_id, number, public_token, status, title, issue_date, due_date, currency,
             discount_type, discount_value, tax_rate, subtotal, discount_amount, tax_amount, total, notes, terms)
           VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            me.id, d.client_id, number, token, d.title, d.issue_date, d.due_date, d.currency, d.discount_type,
            d.discount_value, d.tax_rate, totals.subtotal, totals.discount, totals.tax, totals.total, d.notes, d.terms,
          ],
        );
        currentId = (res as { insertId: number }).insertId;
      }

      for (const it of items) {
        await conn.execute(
          "INSERT INTO invoice_items (invoice_id, position, description, details, quantity, unit, unit_price, amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [currentId, it.position, it.description, it.details, it.quantity, it.unit, it.unit_price, it.amount],
        );
      }
      await conn.execute("INSERT INTO invoice_events (invoice_id, type, message) VALUES (?, ?, ?)", [
        currentId,
        id ? "updated" : "created",
        id ? "Invoice diperbarui" : "Invoice dibuat",
      ]);
      return currentId;
    });
  } catch (e) {
    if (e instanceof UserError) return { error: e.message, fieldErrors: e.field ? { [e.field]: e.message } : undefined };
    throw e;
  }

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  redirect(`/invoices/${invoiceId}${d.intent === "send" ? "?send=1" : ""}`);
}

class UserError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
  }
}

async function ownInvoice(userId: number, id: number) {
  return queryOne<{ id: number; status: InvoiceStatus; total: number; amount_paid: number; sent_at: string | null; currency: string; due_date: string }>(
    "SELECT id, status, total, amount_paid, sent_at, currency, due_date FROM invoices WHERE id = ? AND user_id = ?",
    [id, userId],
  );
}

function revalidateInvoice(id: number) {
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  revalidatePath("/reminders");
}

const CHANNEL_LABEL: Record<string, string> = { whatsapp: "WhatsApp", link: "link (disalin)", manual: "manual" };

/** Awalan catatan riwayat pengiriman sesuai status invoice. */
function sentEventPrefix(status: DisplayStatus) {
  if (status === "overdue") return "Pengingat dikirim";
  if (status === "paid") return "Bukti lunas dikirim";
  if (status === "partial") return "Konfirmasi pembayaran dikirim";
  return "Dikirim";
}

/** Menandai invoice terkirim (dipakai setelah share WhatsApp / salin link / tandai manual). */
export async function markSent(id: number, channel: "whatsapp" | "link" | "manual"): Promise<ActionState> {
  const me = await requireUser();
  const inv = await ownInvoice(me.id, id);
  if (!inv) return { error: "Invoice tidak ditemukan." };
  if (inv.status === "cancelled") return { error: "Invoice dibatalkan, aktifkan dulu." };
  if (inv.status === "draft") {
    await execute("UPDATE invoices SET status = 'sent', sent_at = COALESCE(sent_at, NOW()) WHERE id = ?", [id]);
  } else if (!inv.sent_at) {
    await execute("UPDATE invoices SET sent_at = NOW() WHERE id = ?", [id]);
  }
  const today = todayISO((await getSettings(me.id)).timezone);
  const status = displayStatus(inv.status, inv.due_date, today);
  if (status === "overdue" && channel === "whatsapp") await recordManualReminder(id, "whatsapp", "", today);
  await addEvent(id, status === "overdue" ? "reminder" : "sent", `${sentEventPrefix(status)} via ${CHANNEL_LABEL[channel] ?? channel}`);
  revalidateInvoice(id);
  return { ok: true, message: inv.status === "paid" ? "Bukti lunas ditandai terkirim 🎉" : "Invoice ditandai terkirim 📨" };
}

const emailSchema = z.object({
  to: z.email("Email penerima tidak valid").trim(),
  cc: z.union([z.literal(""), z.email("Email CC tidak valid")]).default(""),
  subject: z.string().trim().min(1, "Subjek wajib diisi").max(200),
  message: z.string().trim().max(5000).default(""),
});

/** Pratinjau email: HTML yang PERSIS sama dengan yang akan dikirim lewat Resend. */
export async function previewInvoiceEmail(
  id: number,
  input: { subject: string; message: string },
): Promise<{ error?: string; html?: string; from?: string; replyTo?: string; subject?: string }> {
  const me = await requireUser();
  const inv = await getInvoice(me.id, id);
  if (!inv) return { error: "Invoice tidak ditemukan." };
  const settings = await getSettings(me.id);
  const subject = String(input.subject ?? "").trim().slice(0, 200) || `Invoice ${inv.number}`;
  const message = String(input.message ?? "").trim().slice(0, 5000);
  const kind = messageKind(displayStatus(inv.status, inv.due_date, todayISO(settings.timezone)));
  const email = buildInvoiceEmail({ invoice: inv, settings, sender: senderFromUser(settings, me), subject, message, kind });
  return { html: email.html, from: email.from, replyTo: email.replyTo, subject: email.subject };
}

export async function sendInvoiceEmail(id: number, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!emailConfigured()) return { error: "RESEND_API_KEY belum diisi, jadi email belum bisa dikirim." };
  const raw = Object.fromEntries(formData);
  const parsed = emailSchema.safeParse({ ...raw, cc: String(raw.cc ?? "").trim() });
  if (!parsed.success) return { error: "Cek lagi isian email.", fieldErrors: zodFieldErrors(parsed.error) };
  const inv = await getInvoice(me.id, id);
  if (!inv) return { error: "Invoice tidak ditemukan." };
  if (inv.status === "cancelled") return { error: "Invoice dibatalkan, tidak bisa dikirim." };
  const settings = await getSettings(me.id);
  const today = todayISO(settings.timezone);
  const status = displayStatus(inv.status, inv.due_date, today);
  try {
    const email = buildInvoiceEmail({
      invoice: inv,
      settings,
      sender: senderFromUser(settings, me),
      subject: parsed.data.subject,
      message: parsed.data.message,
      kind: messageKind(status),
    });
    await sendViaResend(email, parsed.data.to, parsed.data.cc || undefined);
  } catch (e) {
    console.error("Gagal kirim email (Resend):", (e as Error).message);
    return { error: `Email gagal terkirim: ${(e as Error).message}` };
  }
  if (inv.status === "draft") {
    await execute("UPDATE invoices SET status = 'sent', sent_at = COALESCE(sent_at, NOW()) WHERE id = ?", [id]);
  }
  if (status === "overdue") await recordManualReminder(id, "email", parsed.data.to, today);
  await addEvent(id, status === "overdue" ? "reminder" : "sent", `${sentEventPrefix(status)} via email ke ${parsed.data.to}`);
  revalidateInvoice(id);
  return {
    ok: true,
    message: inv.status === "paid" ? `Bukti lunas terkirim ke ${parsed.data.to} 🎉` : `Email terkirim ke ${parsed.data.to} 💌`,
  };
}

const paymentSchema = z.object({
  amount: z.coerce.number({ error: "Nominal harus angka" }).gt(0, "Nominal harus lebih dari 0"),
  paid_on: isoDate,
  method: z.string().trim().max(60).default(""),
  note: z.string().trim().max(255).default(""),
});

async function syncPaymentStatus(conn: PoolConnection, invoiceId: number) {
  const [rows] = await conn.query(
    "SELECT i.status, i.total, i.sent_at, COALESCE((SELECT SUM(amount) FROM payments WHERE invoice_id = i.id), 0) AS paid FROM invoices i WHERE i.id = ? FOR UPDATE",
    [invoiceId],
  );
  const r = (rows as { status: string; total: number; sent_at: string | null; paid: number }[])[0];
  const paid = round2(Number(r.paid));
  let status = r.status;
  if (status !== "cancelled") {
    if (paid > 0 && paid + 0.004 >= r.total) status = "paid";
    else if (paid > 0) status = "partial";
    else status = r.sent_at || status === "sent" || status === "partial" || status === "paid" ? "sent" : "draft";
  }
  await conn.execute(
    // Perbandingan status dilakukan di JS (angka 0/1 ke SQL) agar tidak ada perbandingan string
    // parameter-vs-literal yang bisa memicu "Illegal mix of collations" di server MySQL lain.
    "UPDATE invoices SET amount_paid = ?, status = ?, paid_at = IF(?, COALESCE(paid_at, NOW()), NULL), sent_at = IF(?, COALESCE(sent_at, NOW()), sent_at) WHERE id = ?",
    [paid, status, status === "paid" ? 1 : 0, status !== "draft" ? 1 : 0, invoiceId],
  );
  return status;
}

export async function addPayment(id: number, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Cek lagi isian pembayaran.", fieldErrors: zodFieldErrors(parsed.error) };
  const inv = await ownInvoice(me.id, id);
  if (!inv) return { error: "Invoice tidak ditemukan." };
  if (inv.status === "cancelled") return { error: "Invoice dibatalkan." };
  const remaining = round2(inv.total - inv.amount_paid);
  const amount = round2(parsed.data.amount);
  if (amount > remaining + 0.004) {
    return { error: "Nominal melebihi sisa tagihan.", fieldErrors: { amount: "Melebihi sisa tagihan" } };
  }
  const status = await transaction(async (conn) => {
    await conn.execute("INSERT INTO payments (invoice_id, amount, paid_on, method, note) VALUES (?, ?, ?, ?, ?)", [
      id, amount, parsed.data.paid_on, parsed.data.method, parsed.data.note,
    ]);
    const st = await syncPaymentStatus(conn, id);
    await conn.execute("INSERT INTO invoice_events (invoice_id, type, message) VALUES (?, 'payment', ?)", [
      id,
      `Pembayaran ${formatMoney(amount, inv.currency)} dicatat${parsed.data.method ? ` (${parsed.data.method})` : ""}`,
    ]);
    return st;
  });
  revalidateInvoice(id);
  return { ok: true, message: status === "paid" ? "LUNAS! 🎉" : "Pembayaran dicatat 💰" };
}

export async function deletePayment(invoiceId: number, paymentId: number): Promise<ActionState> {
  const me = await requireUser();
  const inv = await ownInvoice(me.id, invoiceId);
  if (!inv) return { error: "Invoice tidak ditemukan." };
  await transaction(async (conn) => {
    await conn.execute("DELETE FROM payments WHERE id = ? AND invoice_id = ?", [paymentId, invoiceId]);
    await syncPaymentStatus(conn, invoiceId);
    await conn.execute("INSERT INTO invoice_events (invoice_id, type, message) VALUES (?, 'payment_deleted', 'Satu pembayaran dihapus')", [invoiceId]);
  });
  revalidateInvoice(invoiceId);
  return { ok: true, message: "Pembayaran dihapus" };
}

export async function cancelInvoice(id: number): Promise<ActionState> {
  const me = await requireUser();
  const inv = await ownInvoice(me.id, id);
  if (!inv) return { error: "Invoice tidak ditemukan." };
  if (inv.amount_paid > 0) return { error: "Invoice sudah ada pembayaran. Hapus pembayarannya dulu sebelum membatalkan." };
  await execute("UPDATE invoices SET status = 'cancelled' WHERE id = ?", [id]);
  await addEvent(id, "cancelled", "Invoice dibatalkan");
  revalidateInvoice(id);
  return { ok: true, message: "Invoice dibatalkan" };
}

export async function reactivateInvoice(id: number): Promise<ActionState> {
  const me = await requireUser();
  const inv = await ownInvoice(me.id, id);
  if (!inv || inv.status !== "cancelled") return { error: "Invoice tidak bisa diaktifkan." };
  await execute("UPDATE invoices SET status = IF(sent_at IS NULL, 'draft', 'sent') WHERE id = ?", [id]);
  await addEvent(id, "reactivated", "Invoice diaktifkan kembali");
  revalidateInvoice(id);
  return { ok: true, message: "Invoice aktif lagi" };
}

export async function deleteInvoice(id: number) {
  const me = await requireUser();
  await execute("DELETE FROM invoices WHERE id = ? AND user_id = ?", [id, me.id]);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  redirect("/invoices?deleted=1");
}

export async function duplicateInvoice(id: number) {
  const me = await requireUser();
  const src = await getInvoice(me.id, id);
  if (!src) redirect("/invoices");
  const settings = await getSettings(me.id);
  const today = todayISO(settings.timezone);
  const due = addDaysISO(today, settings.default_due_days);
  const newId = await transaction(async (conn) => {
    const number = await nextInvoiceNumber(conn, me.id, today);
    const token = crypto.randomBytes(16).toString("hex");
    const [res] = await conn.execute(
      `INSERT INTO invoices (user_id, client_id, number, public_token, status, title, issue_date, due_date, currency,
         discount_type, discount_value, tax_rate, subtotal, discount_amount, tax_amount, total, notes, terms)
       VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        me.id, src.client_id, number, token, src.title, today, due, src.currency, src.discount_type, src.discount_value,
        src.tax_rate, src.subtotal, src.discount_amount, src.tax_amount, src.total, src.notes ?? "", src.terms ?? "",
      ],
    );
    const nid = (res as { insertId: number }).insertId;
    for (const it of src.items) {
      await conn.execute(
        "INSERT INTO invoice_items (invoice_id, position, description, details, quantity, unit, unit_price, amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [nid, it.position, it.description, it.details ?? "", it.quantity, it.unit, it.unit_price, it.amount],
      );
    }
    await conn.execute("INSERT INTO invoice_events (invoice_id, type, message) VALUES (?, 'created', ?)", [nid, `Diduplikasi dari ${src.number}`]);
    return nid;
  });
  revalidatePath("/invoices");
  redirect(`/invoices/${newId}/edit`);
}
