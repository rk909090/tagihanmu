"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { type ActionState, zodFieldErrors } from "@/lib/action-state";
import { getReminderSettings, reminderEmailProblem, sendReminderNow } from "@/lib/reminders";

const schema = z.object({
  enabled: z.enum(["on"]).optional(),
  first_after_days: z.coerce.number().int("Harus bilangan bulat").min(1, "Minimal 1 hari").max(60, "Maksimal 60 hari"),
  repeat_every_days: z.coerce.number().int("Harus bilangan bulat").min(1, "Minimal 1 hari").max(60, "Maksimal 60 hari"),
  max_count: z.coerce.number().int("Harus bilangan bulat").min(1, "Minimal 1 kali").max(10, "Maksimal 10 kali"),
  send_hour: z.coerce.number().int().min(7).max(18),
});

export async function saveReminderSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Ada isian yang perlu dicek.", fieldErrors: zodFieldErrors(parsed.error) };
  const d = parsed.data;
  const enabled = d.enabled === "on";
  const problem = enabled ? reminderEmailProblem() : null;
  if (problem) return { error: `Pengingat otomatis belum bisa dinyalakan: ${problem}` };

  await getReminderSettings(me.id); // pastikan baris ada
  await execute(
    "UPDATE reminder_settings SET enabled = ?, first_after_days = ?, repeat_every_days = ?, max_count = ?, send_hour = ? WHERE user_id = ?",
    [enabled ? 1 : 0, d.first_after_days, d.repeat_every_days, d.max_count, d.send_hour, me.id],
  );
  revalidatePath("/reminders");
  return { ok: true, message: enabled ? "Pengingat otomatis menyala ⏰" : "Tersimpan. Pengingat otomatis mati 😴" };
}

export async function sendReminder(id: number): Promise<ActionState> {
  const me = await requireUser();
  const r = await sendReminderNow(me, id);
  if (r.error) return { error: r.error };
  revalidatePath("/reminders");
  revalidatePath(`/invoices/${id}`);
  return { ok: true, message: `Pengingat terkirim ke ${r.to} 💌` };
}

export async function setReminderPaused(id: number, paused: boolean): Promise<ActionState> {
  const me = await requireUser();
  const own = await queryOne<{ id: number }>("SELECT id FROM invoices WHERE id = ? AND user_id = ?", [id, me.id]);
  if (!own) return { error: "Invoice tidak ditemukan." };
  if (paused) await execute("INSERT IGNORE INTO invoice_reminder_pauses (invoice_id) VALUES (?)", [id]);
  else await execute("DELETE FROM invoice_reminder_pauses WHERE invoice_id = ?", [id]);
  revalidatePath("/reminders");
  return { ok: true, message: paused ? "Dijeda untuk invoice ini" : "Pengingat dilanjutkan" };
}
