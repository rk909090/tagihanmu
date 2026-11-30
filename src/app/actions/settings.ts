"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { type ActionState, zodFieldErrors } from "@/lib/action-state";
import { CURRENCIES, TIMEZONES } from "@/lib/format";

const settingsSchema = z.object({
  account_name: z.string().trim().min(2, "Nama minimal 2 huruf").max(120),
  account_email: z.email("Email login tidak valid").trim().toLowerCase().max(190),
  business_name: z.string().trim().max(160).default(""),
  business_email: z.union([z.literal(""), z.email("Email tidak valid").max(190)]).default(""),
  business_phone: z.string().trim().max(40).default(""),
  business_address: z.string().trim().max(2000).default(""),
  business_website: z.string().trim().max(190).default(""),
  tax_id: z.string().trim().max(60).default(""),
  payment_info: z.string().trim().max(3000).default(""),
  invoice_prefix: z
    .string()
    .trim()
    .min(1, "Prefix wajib diisi")
    .max(20)
    .regex(/^[A-Za-z0-9\-_/]+$/, "Hanya huruf, angka, - _ /"),
  next_number: z.coerce.number().int("Harus bilangan bulat").min(1).max(999999),
  default_currency: z.enum(CURRENCIES.map((c) => c.code) as [string, ...string[]]),
  default_tax_rate: z.coerce.number().min(0).max(100),
  default_due_days: z.coerce.number().int().min(0).max(365),
  default_notes: z.string().trim().max(2000).default(""),
  default_terms: z.string().trim().max(3000).default(""),
  timezone: z.enum(TIMEZONES.map((t) => t.id) as [string, ...string[]]),
});

export async function saveSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  const raw = Object.fromEntries(formData);
  const parsed = settingsSchema.safeParse({ ...raw, business_email: String(raw.business_email ?? "").trim() });
  if (!parsed.success) return { error: "Ada isian yang perlu dicek.", fieldErrors: zodFieldErrors(parsed.error) };
  const d = parsed.data;

  const taken = await queryOne<{ id: number }>("SELECT id FROM users WHERE email = ? AND id <> ?", [d.account_email, me.id]);
  if (taken) return { error: "Email login sudah dipakai.", fieldErrors: { account_email: "Email sudah dipakai" } };

  await getSettings(me.id); // pastikan baris ada
  await execute("UPDATE users SET name = ?, email = ? WHERE id = ?", [d.account_name, d.account_email, me.id]);
  await execute(
    `UPDATE settings SET business_name=?, business_email=?, business_phone=?, business_address=?, business_website=?,
       tax_id=?, payment_info=?, invoice_prefix=?, next_number=?, default_currency=?, default_tax_rate=?,
       default_due_days=?, default_notes=?, default_terms=?, timezone=? WHERE user_id=?`,
    [
      d.business_name, d.business_email, d.business_phone, d.business_address, d.business_website, d.tax_id,
      d.payment_info, d.invoice_prefix, d.next_number, d.default_currency, d.default_tax_rate, d.default_due_days,
      d.default_notes, d.default_terms, d.timezone, me.id,
    ],
  );
  revalidatePath("/", "layout");
  return { ok: true, message: "Pengaturan tersimpan ✨" };
}

const ALLOWED_LOGO = ["image/png", "image/jpeg", "image/webp"];
const MAX_LOGO = 1024 * 1024; // 1 MB

/** Cek "magic bytes" agar file benar-benar gambar, bukan hanya berganti ekstensi. */
function sniffImage(buf: Buffer): string | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function uploadLogo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file logo dulu." };
  if (file.size > MAX_LOGO) return { error: "Ukuran logo maksimal 1 MB." };
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniffImage(buf);
  if (!mime || !ALLOWED_LOGO.includes(mime)) return { error: "Format logo harus PNG, JPG, atau WEBP." };
  await getSettings(me.id);
  await execute("UPDATE settings SET logo = ?, logo_mime = ?, logo_updated_at = NOW() WHERE user_id = ?", [buf, mime, me.id]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Logo terpasang 🖼️" };
}

export async function removeLogo(): Promise<ActionState> {
  const me = await requireUser();
  await execute("UPDATE settings SET logo = NULL, logo_mime = NULL, logo_updated_at = NULL WHERE user_id = ?", [me.id]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Logo dihapus" };
}
