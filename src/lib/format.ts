// Utilitas format yang aman dipakai di server maupun client.

export const CURRENCIES = [
  { code: "IDR", label: "Rupiah (IDR)" },
  { code: "USD", label: "US Dollar (USD)" },
  { code: "SGD", label: "Singapore Dollar (SGD)" },
  { code: "AUD", label: "Australian Dollar (AUD)" },
  { code: "EUR", label: "Euro (EUR)" },
] as const;

export const TIMEZONES = [
  { id: "Asia/Jakarta", label: "WIB (Asia/Jakarta)" },
  { id: "Asia/Makassar", label: "WITA (Asia/Makassar)" },
  { id: "Asia/Jayapura", label: "WIT (Asia/Jayapura)" },
] as const;

export function currencyDigits(currency: string) {
  return currency === "IDR" ? 0 : 2;
}

export function formatMoney(amount: number, currency = "IDR") {
  const digits = currencyDigits(currency);
  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount || 0);
  } catch {
    return `${currency} ${(amount || 0).toLocaleString("id-ID")}`;
  }
}

export function formatNumber(n: number, maxDigits = 2) {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: maxDigits }).format(n || 0);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "2026-11-30" -> "30 Nov 2026" (tanpa konversi zona waktu). */
export function formatDate(iso: string | null | undefined, long = false) {
  if (!iso) return "-";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${(long ? MONTHS_LONG : MONTHS)[m - 1]} ${y}`;
}

export function monthLabel(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

/** DATETIME dari DB (UTC, "YYYY-MM-DD HH:MM:SS") -> "30 Nov 2026, 15.04" di zona waktu pilihan. */
export function formatDateTime(s: string | null | undefined, timeZone = "Asia/Jakarta") {
  if (!s) return "-";
  const d = new Date(s.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return s;
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone }).format(d);
}

/** Tanggal (YYYY-MM-DD) dari DATETIME UTC di zona waktu pilihan. */
export function dateInZone(s: string, timeZone = "Asia/Jakarta") {
  const d = new Date(s.replace(" ", "T") + "Z");
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Tanggal hari ini (YYYY-MM-DD) di zona waktu tertentu. */
export function todayISO(timeZone = "Asia/Jakarta") {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return parts; // en-CA menghasilkan YYYY-MM-DD
}

export function addDaysISO(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function isoToUTC(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Selisih hari kalender: daysBetween("2026-11-01", "2026-11-05") = 4 */
export function daysBetween(fromISO: string, toISO: string) {
  return Math.round((isoToUTC(toISO) - isoToUTC(fromISO)) / 86400000);
}

/** Format nomor HP Indonesia ke format wa.me (62xxxx). Mengembalikan "" jika tidak valid. */
export function toWhatsAppNumber(phone: string) {
  let p = (phone || "").replace(/[^\d+]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("0")) p = "62" + p.slice(1);
  if (p.startsWith("8")) p = "62" + p;
  return /^\d{8,15}$/.test(p) ? p : "";
}
