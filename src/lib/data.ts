import "server-only";
import { query, queryOne, execute } from "./db";
import type { InvoiceStatus } from "./invoice-calc";

// ---------- Tipe ----------
export type Settings = {
  user_id: number;
  business_name: string;
  business_email: string;
  business_phone: string;
  business_address: string | null;
  business_website: string;
  tax_id: string;
  payment_info: string | null;
  has_logo: number;
  logo_updated_at: string | null;
  invoice_prefix: string;
  next_number: number;
  default_currency: string;
  default_tax_rate: number;
  default_due_days: number;
  default_notes: string | null;
  default_terms: string | null;
  timezone: string;
};

export type Client = {
  id: number;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string | null;
  notes: string | null;
  created_at: string;
};

export type ClientWithStats = Client & {
  invoice_count: number;
  unpaid_count: number;
};

export type Service = {
  id: number;
  name: string;
  description: string;
  unit: string;
  unit_price: number;
};

export type InvoiceRow = {
  id: number;
  number: string;
  title: string;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string;
  currency: string;
  total: number;
  amount_paid: number;
  client_id: number;
  client_name: string;
  client_company: string;
  public_token: string;
};

export type InvoiceItem = {
  id: number;
  position: number;
  description: string;
  details: string | null;
  quantity: number;
  unit: string;
  unit_price: number;
  amount: number;
};

export type Payment = { id: number; amount: number; paid_on: string; method: string; note: string; created_at: string };
export type InvoiceEvent = { id: number; type: string; message: string; created_at: string };

export type InvoiceFull = {
  id: number;
  user_id: number;
  client_id: number;
  number: string;
  public_token: string;
  status: InvoiceStatus;
  title: string;
  issue_date: string;
  due_date: string;
  currency: string;
  discount_type: "percent" | "amount";
  discount_value: number;
  tax_rate: number;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  amount_paid: number;
  notes: string | null;
  terms: string | null;
  sent_at: string | null;
  viewed_at: string | null;
  paid_at: string | null;
  created_at: string;
  client: Client;
  items: InvoiceItem[];
  payments: Payment[];
  events: InvoiceEvent[];
};

// ---------- Settings ----------
const SETTINGS_COLS = `user_id, business_name, business_email, business_phone, business_address, business_website, tax_id,
  payment_info, (logo IS NOT NULL) AS has_logo, logo_updated_at, invoice_prefix, next_number, default_currency,
  default_tax_rate, default_due_days, default_notes, default_terms, timezone`;

export async function getSettings(userId: number): Promise<Settings> {
  let s = await queryOne<Settings>(`SELECT ${SETTINGS_COLS} FROM settings WHERE user_id = ?`, [userId]);
  if (!s) {
    await execute("INSERT IGNORE INTO settings (user_id) VALUES (?)", [userId]);
    s = await queryOne<Settings>(`SELECT ${SETTINGS_COLS} FROM settings WHERE user_id = ?`, [userId]);
  }
  return s!;
}

// ---------- Klien ----------
export async function listClients(userId: number, q = ""): Promise<ClientWithStats[]> {
  const term = q.trim();
  const like = `%${term}%`;
  const search = term ? "AND (c.name LIKE ? OR c.company LIKE ? OR c.email LIKE ?)" : "";
  return query<ClientWithStats>(
    `SELECT c.id, c.name, c.company, c.email, c.phone, c.address, c.notes, c.created_at,
            COUNT(i.id) AS invoice_count,
            COALESCE(SUM(i.status IN ('sent','partial')), 0) AS unpaid_count
       FROM clients c
       LEFT JOIN invoices i ON i.client_id = c.id
      WHERE c.user_id = ? ${search}
      GROUP BY c.id
      ORDER BY c.name ASC`,
    term ? [userId, like, like, like] : [userId],
  );
}

export async function listClientOptions(userId: number) {
  return query<{ id: number; name: string; company: string; email: string; phone: string }>(
    "SELECT id, name, company, email, phone FROM clients WHERE user_id = ? ORDER BY name ASC",
    [userId],
  );
}

export async function getClient(userId: number, id: number): Promise<Client | null> {
  return queryOne<Client>(
    "SELECT id, name, company, email, phone, address, notes, created_at FROM clients WHERE user_id = ? AND id = ?",
    [userId, id],
  );
}

// ---------- Layanan ----------
export async function listServices(userId: number): Promise<Service[]> {
  return query<Service>(
    "SELECT id, name, description, unit, unit_price FROM services WHERE user_id = ? ORDER BY name ASC",
    [userId],
  );
}

// ---------- Invoice ----------
export type InvoiceFilter = { status?: string; q?: string; clientId?: number; today: string };

export async function listInvoices(userId: number, f: InvoiceFilter): Promise<InvoiceRow[]> {
  const where: string[] = ["i.user_id = ?"];
  const params: (string | number)[] = [userId];
  switch (f.status) {
    case "draft":
    case "paid":
    case "cancelled":
      where.push("i.status = ?");
      params.push(f.status);
      break;
    case "unpaid":
      where.push("i.status IN ('sent','partial')");
      break;
    case "overdue":
      where.push("i.status IN ('sent','partial') AND i.due_date < ?");
      params.push(f.today);
      break;
  }
  if (f.clientId) {
    where.push("i.client_id = ?");
    params.push(f.clientId);
  }
  if (f.q?.trim()) {
    const like = `%${f.q.trim()}%`;
    where.push("(i.number LIKE ? OR i.title LIKE ? OR c.name LIKE ? OR c.company LIKE ?)");
    params.push(like, like, like, like);
  }
  return query<InvoiceRow>(
    `SELECT i.id, i.number, i.title, i.status, i.issue_date, i.due_date, i.currency, i.total, i.amount_paid,
            i.client_id, c.name AS client_name, c.company AS client_company, i.public_token
       FROM invoices i JOIN clients c ON c.id = i.client_id
      WHERE ${where.join(" AND ")}
      ORDER BY i.issue_date DESC, i.id DESC
      LIMIT 500`,
    params,
  );
}

async function loadInvoiceRelations(inv: Omit<InvoiceFull, "client" | "items" | "payments" | "events">): Promise<InvoiceFull> {
  const [client, items, payments, events] = await Promise.all([
    queryOne<Client>("SELECT id, name, company, email, phone, address, notes, created_at FROM clients WHERE id = ?", [inv.client_id]),
    query<InvoiceItem>(
      "SELECT id, position, description, details, quantity, unit, unit_price, amount FROM invoice_items WHERE invoice_id = ? ORDER BY position ASC, id ASC",
      [inv.id],
    ),
    query<Payment>(
      "SELECT id, amount, paid_on, method, note, created_at FROM payments WHERE invoice_id = ? ORDER BY paid_on ASC, id ASC",
      [inv.id],
    ),
    query<InvoiceEvent>(
      "SELECT id, type, message, created_at FROM invoice_events WHERE invoice_id = ? ORDER BY created_at DESC, id DESC",
      [inv.id],
    ),
  ]);
  return { ...inv, client: client!, items, payments, events };
}

const INVOICE_COLS = `id, user_id, client_id, number, public_token, status, title, issue_date, due_date, currency,
  discount_type, discount_value, tax_rate, subtotal, discount_amount, tax_amount, total, amount_paid, notes, terms,
  sent_at, viewed_at, paid_at, created_at`;

export async function getInvoice(userId: number, id: number): Promise<InvoiceFull | null> {
  const inv = await queryOne<Omit<InvoiceFull, "client" | "items" | "payments" | "events">>(
    `SELECT ${INVOICE_COLS} FROM invoices WHERE user_id = ? AND id = ?`,
    [userId, id],
  );
  return inv ? loadInvoiceRelations(inv) : null;
}

/** Termasuk draft: halaman publik sendiri yang memutuskan (draft hanya untuk pemilik). */
export async function getInvoiceByToken(token: string): Promise<InvoiceFull | null> {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const inv = await queryOne<Omit<InvoiceFull, "client" | "items" | "payments" | "events">>(
    `SELECT ${INVOICE_COLS} FROM invoices WHERE public_token = ?`,
    [token],
  );
  return inv ? loadInvoiceRelations(inv) : null;
}

export async function addEvent(invoiceId: number, type: string, message: string) {
  await execute("INSERT INTO invoice_events (invoice_id, type, message) VALUES (?, ?, ?)", [invoiceId, type, message.slice(0, 255)]);
}

// ---------- Dashboard ----------
export type CurrencyAmount = { currency: string; amount: number; count: number };

export async function getDashboard(userId: number, today: string) {
  const monthStart = today.slice(0, 8) + "01";
  const [outstanding, overdue, paidThisMonth, drafts, monthly, recent, upcoming, counts] = await Promise.all([
    query<CurrencyAmount>(
      `SELECT currency, SUM(total - amount_paid) AS amount, COUNT(*) AS count FROM invoices
        WHERE user_id = ? AND status IN ('sent','partial') GROUP BY currency ORDER BY amount DESC`,
      [userId],
    ),
    query<CurrencyAmount>(
      `SELECT currency, SUM(total - amount_paid) AS amount, COUNT(*) AS count FROM invoices
        WHERE user_id = ? AND status IN ('sent','partial') AND due_date < ? GROUP BY currency ORDER BY amount DESC`,
      [userId, today],
    ),
    query<CurrencyAmount>(
      `SELECT i.currency, SUM(p.amount) AS amount, COUNT(DISTINCT i.id) AS count FROM payments p
         JOIN invoices i ON i.id = p.invoice_id
        WHERE i.user_id = ? AND p.paid_on >= ? AND p.paid_on <= ? GROUP BY i.currency ORDER BY amount DESC`,
      [userId, monthStart, today],
    ),
    queryOne<{ count: number }>("SELECT COUNT(*) AS count FROM invoices WHERE user_id = ? AND status = 'draft'", [userId]),
    query<{ ym: string; currency: string; amount: number }>(
      `SELECT DATE_FORMAT(p.paid_on, '%Y-%m') AS ym, i.currency, SUM(p.amount) AS amount FROM payments p
         JOIN invoices i ON i.id = p.invoice_id
        WHERE i.user_id = ? AND p.paid_on >= DATE_SUB(?, INTERVAL 5 MONTH) AND p.paid_on <= ?
        GROUP BY ym, i.currency ORDER BY ym ASC`,
      [userId, monthStart, today],
    ),
    listInvoices(userId, { today }).then((r) => r.slice(0, 5)),
    query<InvoiceRow>(
      `SELECT i.id, i.number, i.title, i.status, i.issue_date, i.due_date, i.currency, i.total, i.amount_paid,
              i.client_id, c.name AS client_name, c.company AS client_company, i.public_token
         FROM invoices i JOIN clients c ON c.id = i.client_id
        WHERE i.user_id = ? AND i.status IN ('sent','partial')
        ORDER BY i.due_date ASC LIMIT 5`,
      [userId],
    ),
    queryOne<{ clients: number; invoices: number }>(
      "SELECT (SELECT COUNT(*) FROM clients WHERE user_id = ?) AS clients, (SELECT COUNT(*) FROM invoices WHERE user_id = ?) AS invoices",
      [userId, userId],
    ),
  ]);
  return {
    outstanding,
    overdue,
    paidThisMonth,
    draftCount: drafts?.count ?? 0,
    monthly,
    recent,
    upcoming,
    clientCount: counts?.clients ?? 0,
    invoiceCount: counts?.invoices ?? 0,
  };
}
