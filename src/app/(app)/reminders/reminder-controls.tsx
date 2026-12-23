"use client";

import { useState, useTransition } from "react";
import { MessageCircle, Pause, Play, Send } from "lucide-react";
import { markSent } from "@/app/actions/invoices";
import { saveReminderSettings, sendReminder, setReminderPaused } from "@/app/actions/reminders";
import type { ReminderRules } from "@/lib/reminder-rules";
import { ConfirmAction } from "@/components/modal";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";
import { useActionForm } from "@/components/use-action-form";

const HOURS = Array.from({ length: 12 }, (_, i) => i + 7); // 07.00 - 18.00

export function ReminderSettingsForm({ rules }: { rules: ReminderRules & { enabled: number; send_hour: number } }) {
  const [state, onSubmit, pending] = useActionForm(saveReminderSettings);
  const number = (name: keyof ReminderRules, label: string, suffix: string, max: number) => (
    <div>
      <label className="label" htmlFor={`r-${name}`}>{label}</label>
      <div className="flex items-center gap-2">
        <input id={`r-${name}`} name={name} type="number" inputMode="numeric" min={1} max={max} required defaultValue={rules[name]} className="input" />
        <span className="shrink-0 text-sm font-bold text-muted">{suffix}</span>
      </div>
      <FieldError state={state} name={name} />
    </div>
  );
  return (
    <form method="post" onSubmit={onSubmit} className="card space-y-4 p-5">
      <h2 className="text-xl font-bold">🤖 Pengingat otomatis</h2>
      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-[3px] border-ink bg-cream p-3 font-bold">
        <input type="checkbox" name="enabled" defaultChecked={Boolean(rules.enabled)} className="size-6 shrink-0 accent-[var(--c-pink)]" />
        <span>
          Kirim email pengingat otomatis
          <span className="block text-xs text-muted">Ke klien yang lewat jatuh tempo dan belum lunas.</span>
        </span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        {number("first_after_days", "Pengingat pertama", "hari setelah jatuh tempo", 60)}
        {number("repeat_every_days", "Ulangi setiap", "hari", 60)}
        {number("max_count", "Paling banyak", "kali per invoice", 10)}
        <div>
          <label className="label" htmlFor="r-hour">Kirim mulai jam</label>
          <select id="r-hour" name="send_hour" className="input" defaultValue={rules.send_hour}>
            {HOURS.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}.00</option>)}
          </select>
        </div>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn-yellow w-full">Simpan</SubmitButton>
    </form>
  );
}

export function ReminderRowActions({
  id,
  number,
  paused,
  waUrl,
  email,
  lastText,
}: {
  id: number;
  number: string;
  paused: boolean;
  waUrl: string | null;
  email: string;
  lastText: string | null;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => setError((await fn()).error ?? null));
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {waUrl && (
          <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-mint" onClick={() => run(() => markSent(id, "whatsapp"))}>
            <MessageCircle className="size-4" strokeWidth={3} /> WhatsApp
          </a>
        )}
        {email && (
          <ConfirmAction
            action={sendReminder.bind(null, id)}
            title="Kirim pengingat?"
            description={
              <>
                Email pengingat untuk <b>{number}</b> akan langsung dikirim ke <b className="break-all">{email}</b>.
                {lastText && <span className="mt-2 block text-sm text-muted">{lastText}</span>}
              </>
            }
            confirmLabel="Kirim sekarang"
            confirmClassName="btn-pink"
            buttonClassName="btn btn-sm btn-sky"
          >
            <Send className="size-4" strokeWidth={3} /> Email
          </ConfirmAction>
        )}
        <button type="button" className="btn btn-sm" disabled={pending} onClick={() => run(() => setReminderPaused(id, !paused))}>
          {paused ? <Play className="size-4" strokeWidth={3} /> : <Pause className="size-4" strokeWidth={3} />}
          {paused ? "Lanjutkan otomatis" : "Jeda otomatis"}
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
