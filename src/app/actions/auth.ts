"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { execute, queryOne, transaction } from "@/lib/db";
import { createSession, destroySession } from "@/lib/session";
import { requireUser } from "@/lib/auth";
import { type ActionState, safeNext, zodFieldErrors } from "@/lib/action-state";

const setupSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 huruf").max(120),
  business_name: z.string().trim().max(160).optional().default(""),
  email: z.email("Email tidak valid").trim().toLowerCase().max(190),
  password: z.string().min(8, "Password minimal 8 karakter").max(200),
});

export async function setupAccount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = setupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Cek lagi isian kamu ya.", fieldErrors: zodFieldErrors(parsed.error) };
  const d = parsed.data;
  const hash = await bcrypt.hash(d.password, 12);

  const result = await transaction(async (conn) => {
    // Hanya boleh membuat akun jika belum ada akun sama sekali (aplikasi pribadi)
    const [rows] = await conn.query("SELECT COUNT(*) AS n FROM users FOR UPDATE");
    if ((rows as { n: number }[])[0].n > 0) return null;
    const [res] = await conn.execute("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)", [d.name, d.email, hash]);
    const userId = (res as { insertId: number }).insertId;
    await conn.execute(
      `INSERT INTO settings (user_id, business_name, business_email, default_notes, default_terms) VALUES (?, ?, ?, ?, ?)`,
      [
        userId,
        d.business_name || d.name,
        d.email,
        "Terima kasih atas kepercayaannya! 🙌",
        "Pembayaran paling lambat sesuai tanggal jatuh tempo. Mohon cantumkan nomor invoice saat transfer.",
      ],
    );
    return userId;
  });

  if (!result) return { error: "Akun sudah pernah dibuat. Silakan masuk." };
  await createSession(result);
  redirect("/dashboard?welcome=1");
}

// Pembatas percobaan login sederhana (per IP, di memori proses)
const attempts = new Map<string, { count: number; until: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Email wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
  next: z.string().optional(),
});

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Isi email dan password dulu.", fieldErrors: zodFieldErrors(parsed.error) };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const now = Date.now();
  const rec = attempts.get(ip);
  if (rec && rec.until > now && rec.count >= MAX_ATTEMPTS) {
    return { error: "Terlalu banyak percobaan. Coba lagi 15 menit lagi ya." };
  }

  const user = await queryOne<{ id: number; password_hash: string }>("SELECT id, password_hash FROM users WHERE email = ?", [
    parsed.data.email,
  ]);
  const ok = user ? await bcrypt.compare(parsed.data.password, user.password_hash) : false;
  if (!user || !ok) {
    const cur = rec && rec.until > now ? rec : { count: 0, until: now + WINDOW_MS };
    cur.count += 1;
    attempts.set(ip, cur);
    return { error: "Email atau password salah." };
  }
  attempts.delete(ip);
  await createSession(user.id);
  redirect(safeNext(parsed.data.next));
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Isi password lama"),
    next: z.string().min(8, "Password baru minimal 8 karakter").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Konfirmasi tidak sama" });

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Cek lagi isiannya.", fieldErrors: zodFieldErrors(parsed.error) };
  const row = await queryOne<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [me.id]);
  if (!row || !(await bcrypt.compare(parsed.data.current, row.password_hash))) {
    return { fieldErrors: { current: "Password lama salah" }, error: "Password lama salah." };
  }
  await execute("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(parsed.data.next, 12), me.id]);
  return { ok: true, message: "Password berhasil diganti 🔐" };
}
