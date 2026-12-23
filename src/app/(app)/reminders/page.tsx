import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { daysBetween, formatDate, formatDateTime, formatMoney, todayISO } from "@/lib/format";
import { getReminderSettings, listOverdueInvoices, reminderEmailProblem, reminderWhatsAppUrl } from "@/lib/reminders";
import { isDueNow, planReminder, type ReminderPlan } from "@/lib/reminder-rules";
import { EmptyState, PageHeader } from "@/components/server-ui";
import { ReminderRowActions, ReminderSettingsForm } from "./reminder-controls";

export const metadata: Metadata = { title: "Pengingat" };

/** Penjadwal jalan tiap jam; lebih lama dari ini berarti ada yang berhenti. */
const STALE_MS = 3 * 60 * 60 * 1000;

function schedulerAlive(lastRun: string | null) {
  return Boolean(lastRun) && Date.now() - new Date(lastRun!.replace(" ", "T") + "Z").getTime() < STALE_MS;
}

function planText(plan: ReminderPlan, today: string) {
  switch (plan.state) {
    case "paused":
      return "⏸️ Otomatis dijeda untuk invoice ini";
    case "no-email":
      return "📭 Email klien kosong, tidak bisa otomatis";
    case "max-reached":
      return "✋ Batas pengingat otomatis tercapai, saatnya hubungi langsung";
    case "failing":
      return "⚠️ Berhenti: email gagal terkirim berulang kali";
    case "scheduled":
      return isDueNow(plan, today) ? "🤖 Otomatis: hari ini" : `🤖 Otomatis: ${formatDate(plan.date)}`;
  }
}

export default async function RemindersPage() {
  const user = await requireUser();
  const [settings, rules] = await Promise.all([getSettings(user.id), getReminderSettings(user.id)]);
  const today = todayISO(settings.timezone);
  const rows = (await listOverdueInvoices(user.id, today)).map((r) => ({ ...r, plan: planReminder(rules, r, today) }));
  const dueNow = rows.filter((r) => isDueNow(r.plan, today)).length;
  const problem = reminderEmailProblem();
  const alive = schedulerAlive(rules.last_run_at);
  const enabled = Boolean(rules.enabled);

  return (
    <div>
      <PageHeader title="Pengingat ⏰" subtitle="Colek klien yang telat bayar, tetap dengan sopan." />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          {rows.length === 0 ? (
            <EmptyState image="paid" title="Tidak ada yang telat 🎉" text="Semua klien membayar tepat waktu. Semoga begini terus!" />
          ) : (
            <ul className="space-y-4">
              {rows.map((r) => {
                const lastText = r.last_date ? `Terakhir diingatkan ${formatDate(r.last_date)} (${r.total_count}x)` : null;
                return (
                  <li key={r.id} className="card space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/invoices/${r.id}`} className="font-display text-lg font-semibold hover:underline">{r.number}</Link>
                        <p className="truncate font-bold">{r.client_company || r.client_name}</p>
                        {r.title && <p className="truncate text-sm font-semibold text-muted">{r.title}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-display text-lg font-bold">{formatMoney(r.total - r.amount_paid, r.currency)}</p>
                        <span className="badge bg-pink">Telat {daysBetween(r.due_date, today)} hari</span>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-muted">
                      <p>{lastText ?? "Belum pernah diingatkan"}</p>
                      {enabled && <p>{planText(r.plan, today)}</p>}
                      {r.failures > 0 && r.last_error && <p className="field-error">Gagal terakhir: {r.last_error}</p>}
                    </div>
                    <ReminderRowActions
                      id={r.id}
                      number={r.number}
                      paused={Boolean(r.paused)}
                      waUrl={reminderWhatsAppUrl(r, settings)}
                      email={problem ? "" : r.client_email.trim()}
                      lastText={lastText}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="space-y-4">
          <ReminderSettingsForm rules={rules} />
          <section className="card space-y-2 p-5 text-sm font-semibold">
            <h2 className="text-lg font-bold">Status</h2>
            <p>
              <span className={`badge ${enabled ? "bg-mint" : "bg-cream"}`}>{enabled ? "✓ Otomatis menyala" : "Otomatis mati"}</span>
            </p>
            {!enabled && dueNow > 0 && (
              <p>Bila dinyalakan sekarang, <b>{dueNow} invoice</b> akan diingatkan pada putaran berikutnya.</p>
            )}
            {problem && <p className="field-error">Email belum siap: {problem}</p>}
            <p className="text-muted">
              Penjadwal terakhir berjalan: {rules.last_run_at ? formatDateTime(rules.last_run_at, settings.timezone) : "belum pernah"}
            </p>
            {!alive && (
              <p className="rounded-xl border-[2.5px] border-ink bg-orange/40 px-3 py-2 font-bold">
                ⚠️ Penjadwal tidak berjalan dalam 3 jam terakhir, jadi pengingat otomatis tidak terkirim. Tombol manual tetap bisa dipakai.
              </p>
            )}
            <p className="text-xs text-muted">
              WhatsApp hanya bisa manual. Pengingat manual ikut dihitung dalam jeda, jadi klien tidak dicolek dua kali berdekatan.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
