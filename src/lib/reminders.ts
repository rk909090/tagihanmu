import "server-only";
import { execute, query, queryOne } from "./db";
import { addEvent, getInvoice, getSettings, type InvoiceFull, type Settings } from "./data";
import { formatMoney, todayISO, toWhatsAppNumber } from "./format";
import { displayStatus } from "./invoice-calc";
import { buildClientMessage, defaultEmailSubject, lastPaymentDate, type MessageContext } from "./invoice-messages";
import { buildInvoiceEmail, emailConfigured, publicInvoiceUrl, sendViaResend, senderFromUser, usingResendTestSender } from "./mailer";
import { isDueNow, LATEST_SEND_HOUR, planReminder, type ReminderFacts, type ReminderRules } from "./reminder-rules";

type Owner = { id: number; name: string; email: string };

// ---------- Pengaturan ----------
export type ReminderSettings = ReminderRules & { enabled: number; send_hour: number; last_run_at: string | null };

const REMINDER_COLS = "enabled, first_after_days, repeat_every_days, max_count, send_hour, last_run_at";

export async function getReminderSettings(userId: number): Promise<ReminderSettings> {
  const sql = `SELECT ${REMINDER_COLS} FROM reminder_settings WHERE user_id = ?`;
  let s = await queryOne<ReminderSettings>(sql, [userId]);
  if (!s) {
    await execute("INSERT IGNORE INTO reminder_settings (user_id) VALUES (?)", [userId]);
    s = await queryOne<ReminderSettings>(sql, [userId]);
  }
  return s!;
}

/** Alasan email otomatis belum bisa dikirim, atau null bila siap. */
export function reminderEmailProblem(): string | null {
  if (!emailConfigured()) return "RESEND_API_KEY belum diisi.";
  if (usingResendTestSender()) return "RESEND_FROM_EMAIL belum diisi alamat di domain terverifikasi.";
  return null;
}

// ---------- Daftar invoice telat ----------
export type OverdueInvoice = ReminderFacts & {
  id: number;
  number: string;
  title: string;
  currency: string;
  total: number;
  amount_paid: number;
  public_token: string;
  client_name: string;
  client_company: string;
  client_phone: string;
  /** Semua pengingat terkirim sejak jatuh tempo, manual maupun otomatis */
  total_count: number;
  last_error: string | null;
};

// Hanya pengingat setelah jatuh tempo yang berlaku sekarang yang dihitung, supaya hitungan
// mulai lagi bila jatuh tempo diundur. Baris 'sending' (proses mati di tengah kirim) dianggap
// terkirim: lebih baik terlewat satu kali daripada klien menerima email ganda.
export async function listOverdueInvoices(userId: number, today: string): Promise<OverdueInvoice[]> {
  return query<OverdueInvoice>(
    `SELECT i.id, i.number, i.title, i.currency, i.total, i.amount_paid, i.due_date, i.public_token,
            c.name AS client_name, c.company AS client_company, c.phone AS client_phone, c.email AS client_email,
            (SELECT COUNT(*) FROM invoice_reminder_pauses p WHERE p.invoice_id = i.id) AS paused,
            (SELECT COUNT(*) FROM invoice_reminders r
              WHERE r.invoice_id = i.id AND r.status <> 'failed' AND r.reminder_date > i.due_date) AS total_count,
            (SELECT COUNT(*) FROM invoice_reminders r
              WHERE r.invoice_id = i.id AND r.status <> 'failed' AND r.automatic = 1 AND r.reminder_date > i.due_date) AS auto_count,
            (SELECT MAX(r.reminder_date) FROM invoice_reminders r
              WHERE r.invoice_id = i.id AND r.status <> 'failed' AND r.reminder_date > i.due_date) AS last_date,
            (SELECT MAX(r.reminder_date) FROM invoice_reminders r
              WHERE r.invoice_id = i.id AND r.automatic = 1) AS last_auto_attempt,
            (SELECT COUNT(*) FROM invoice_reminders r
              WHERE r.invoice_id = i.id AND r.status = 'failed' AND r.automatic = 1 AND r.recipient = c.email
                AND r.id > COALESCE((SELECT MAX(k.id) FROM invoice_reminders k
                                      WHERE k.invoice_id = i.id AND k.status <> 'failed'), 0)) AS failures,
            (SELECT r.error FROM invoice_reminders r
              WHERE r.invoice_id = i.id AND r.status = 'failed' AND r.recipient = c.email
              ORDER BY r.id DESC LIMIT 1) AS last_error
       FROM invoices i JOIN clients c ON c.id = i.client_id
      WHERE i.user_id = ? AND i.status IN ('sent','partial') AND i.due_date < ?
      ORDER BY i.due_date ASC, i.id ASC`,
    [userId, today],
  );
}

// ---------- Pesan ----------
function reminderContext(
  inv: Pick<OverdueInvoice, "number" | "title" | "currency" | "total" | "amount_paid" | "due_date" | "public_token"> & { client_name: string },
  settings: Settings,
  lastPaidOn: string | null = null,
): MessageContext {
  return {
    kind: "reminder",
    number: inv.number,
    title: inv.title,
    currency: inv.currency,
    total: inv.total,
    amountPaid: inv.amount_paid,
    remaining: Math.max(0, inv.total - inv.amount_paid),
    dueDate: inv.due_date,
    lastPaidOn,
    clientName: inv.client_name,
    businessName: settings.business_name,
    publicUrl: publicInvoiceUrl(inv.public_token),
  };
}

/** Link wa.me berisi pesan pengingat, atau null bila nomor klien tidak valid. */
export function reminderWhatsAppUrl(inv: OverdueInvoice, settings: Settings): string | null {
  const wa = toWhatsAppNumber(inv.client_phone);
  return wa ? `https://wa.me/${wa}?text=${encodeURIComponent(buildClientMessage(reminderContext(inv, settings)))}` : null;
}

async function deliver(inv: InvoiceFull, settings: Settings, owner: Owner, idempotencyKey?: string) {
  const ctx = reminderContext({ ...inv, client_name: inv.client.name }, settings, lastPaymentDate(inv.payments));
  const email = buildInvoiceEmail({
    invoice: inv,
    settings,
    sender: senderFromUser(settings, owner),
    subject: defaultEmailSubject(ctx),
    message: buildClientMessage(ctx, { includeLink: false }),
    kind: "reminder",
  });
  await sendViaResend(email, inv.client.email.trim(), undefined, idempotencyKey);
}

/** Catat pengingat manual, supaya pengingat otomatis ikut menghitung jedanya. */
export async function recordManualReminder(invoiceId: number, channel: "email" | "whatsapp", recipient: string, today: string) {
  await execute(
    "INSERT INTO invoice_reminders (invoice_id, channel, automatic, status, recipient, reminder_date) VALUES (?, ?, 0, 'sent', ?, ?)",
    [invoiceId, channel, recipient.slice(0, 190), today],
  );
}

function isOverdue(inv: InvoiceFull, today: string) {
  return displayStatus(inv.status, inv.due_date, today) === "overdue";
}

/** Kirim satu pengingat email sekarang juga (tombol di halaman Pengingat). */
export async function sendReminderNow(owner: Owner, invoiceId: number): Promise<{ error?: string; to?: string }> {
  const problem = reminderEmailProblem();
  if (problem) return { error: `Email belum bisa dikirim: ${problem}` };
  const [inv, settings] = await Promise.all([getInvoice(owner.id, invoiceId), getSettings(owner.id)]);
  const today = todayISO(settings.timezone);
  if (!inv) return { error: "Invoice tidak ditemukan." };
  if (!isOverdue(inv, today)) return { error: "Invoice ini sudah tidak telat bayar. Muat ulang halaman." };
  const to = inv.client.email.trim();
  if (!to) return { error: "Email klien belum diisi." };
  try {
    await deliver(inv, settings, owner);
  } catch (e) {
    console.error("Gagal kirim pengingat:", (e as Error).message);
    return { error: `Email gagal terkirim: ${(e as Error).message}` };
  }
  await recordManualReminder(inv.id, "email", to, today);
  await addEvent(inv.id, "reminder", `Pengingat dikirim via email ke ${to}`);
  return { to };
}

// ---------- Mesin otomatis ----------
const MAX_PER_RUN = 25;
const GAP_MS = 600; // hormati batas laju Resend

function hourIn(timeZone: string) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
}

async function sendAutomatic(owner: Owner, settings: Settings, row: OverdueInvoice, today: string): Promise<boolean> {
  // Baca ulang: bisa saja baru dilunasi atau jatuh temponya diundur sejak daftar diambil
  const inv = await getInvoice(owner.id, row.id);
  const to = inv?.client.email.trim();
  if (!inv || !to || !isOverdue(inv, today)) return false;

  // Klaim unik per invoice per hari, sehingga pemanggilan ganda tidak mengirim dua kali
  const key = `${inv.id}:${today}`;
  const claim = await execute(
    `INSERT IGNORE INTO invoice_reminders (invoice_id, channel, automatic, status, recipient, reminder_date, auto_key)
     VALUES (?, 'email', 1, 'sending', ?, ?, ?)`,
    [inv.id, to, today, key],
  );
  if (claim.affectedRows === 0) return false;

  try {
    await deliver(inv, settings, owner, `reminder-${inv.public_token}-${today}`);
  } catch (e) {
    const msg = (e as Error).message.slice(0, 200);
    await execute("UPDATE invoice_reminders SET status = 'failed', error = ? WHERE auto_key = ?", [msg, key]);
    await addEvent(inv.id, "reminder", `Pengingat otomatis gagal dikirim: ${msg}`);
    console.error(`[reminder] Invoice ${inv.id} gagal: ${msg}`);
    return true;
  }
  await execute("UPDATE invoice_reminders SET status = 'sent' WHERE auto_key = ?", [key]);
  const remaining = formatMoney(Math.max(0, inv.total - inv.amount_paid), inv.currency);
  await addEvent(inv.id, "reminder", `Pengingat otomatis ke-${row.auto_count + 1} dikirim ke ${to} (sisa ${remaining})`);
  return true;
}

/**
 * Dipanggil penjadwal tiap jam lewat POST /api/cron/reminders. Aman dipanggil siapa pun dan
 * berulang kali: hanya mengirim yang memang sudah jadwalnya, sekali per invoice per hari.
 */
export async function runAutoReminders() {
  const owners = await query<Owner>("SELECT u.id, u.name, u.email FROM users u JOIN reminder_settings r ON r.user_id = u.id");
  for (const owner of owners) {
    // Sekaligus penanda "penjadwal hidup" dan pengunci agar tidak ada dua putaran bersamaan
    const lock = await execute(
      "UPDATE reminder_settings SET last_run_at = NOW() WHERE user_id = ? AND (last_run_at IS NULL OR last_run_at < NOW() - INTERVAL 5 MINUTE)",
      [owner.id],
    );
    if (lock.affectedRows === 0) continue;

    const [rules, settings] = await Promise.all([getReminderSettings(owner.id), getSettings(owner.id)]);
    if (!rules.enabled || reminderEmailProblem()) continue;
    const hour = hourIn(settings.timezone);
    if (hour < rules.send_hour || hour >= LATEST_SEND_HOUR) continue;

    const today = todayISO(settings.timezone);
    const due = (await listOverdueInvoices(owner.id, today)).filter((r) => isDueNow(planReminder(rules, r, today), today));
    let attempted = 0;
    for (const row of due.slice(0, MAX_PER_RUN)) {
      if (attempted > 0) await new Promise((r) => setTimeout(r, GAP_MS));
      if (await sendAutomatic(owner, settings, row, today)) attempted++;
    }
    if (attempted) console.log(`[reminder] ${attempted} pengingat otomatis diproses.`);
  }
}
