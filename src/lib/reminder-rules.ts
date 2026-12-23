// Aturan kapan sebuah invoice telat boleh diingatkan otomatis. Murni (tanpa DB) agar halaman
// Pengingat dan mesin pengirim selalu memakai jadwal yang sama.
import { addDaysISO } from "./format";

export type ReminderRules = {
  first_after_days: number;
  repeat_every_days: number;
  max_count: number;
};

export type ReminderFacts = {
  due_date: string;
  client_email: string;
  paused: number;
  /** Pengingat otomatis yang terkirim sejak jatuh tempo (yang berlaku sekarang) */
  auto_count: number;
  /** Tanggal pengingat terakhir lewat jalur apa pun, manual maupun otomatis */
  last_date: string | null;
  /** Tanggal percobaan otomatis terakhir, termasuk yang gagal */
  last_auto_attempt: string | null;
  /** Kegagalan beruntun ke alamat email klien yang sekarang */
  failures: number;
};

/** Berhenti mencoba setelah gagal sekian kali beruntun ke alamat yang sama. */
export const MAX_FAILURES = 3;
/** Jangan kirim pada jam ini atau setelahnya, walau jadwal hari itu terlewat. */
export const LATEST_SEND_HOUR = 20;

export type ReminderPlan =
  | { state: "scheduled"; date: string }
  | { state: "paused" | "no-email" | "max-reached" | "failing" };

export function planReminder(rules: ReminderRules, f: ReminderFacts, today: string): ReminderPlan {
  if (f.paused) return { state: "paused" };
  if (!f.client_email.trim()) return { state: "no-email" };
  if (f.auto_count >= rules.max_count) return { state: "max-reached" };
  if (f.failures >= MAX_FAILURES) return { state: "failing" };

  let date = addDaysISO(f.due_date.slice(0, 10), rules.first_after_days);
  if (f.last_date) {
    const afterLast = addDaysISO(f.last_date.slice(0, 10), rules.repeat_every_days);
    if (afterLast > date) date = afterLast;
  }
  // Maksimal satu percobaan otomatis per hari
  const earliest = f.last_auto_attempt && f.last_auto_attempt.slice(0, 10) >= today ? addDaysISO(today, 1) : today;
  return { state: "scheduled", date: date > earliest ? date : earliest };
}

export function isDueNow(plan: ReminderPlan, today: string) {
  return plan.state === "scheduled" && plan.date <= today;
}
