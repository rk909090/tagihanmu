"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { type ActionState, zodFieldErrors } from "@/lib/action-state";

const clientSchema = z.object({
  name: z.string().trim().min(1, "Nama klien wajib diisi").max(160),
  company: z.string().trim().max(160).default(""),
  email: z.union([z.literal(""), z.email("Email tidak valid").max(190)]).default(""),
  phone: z.string().trim().max(40).default(""),
  address: z.string().trim().max(2000).default(""),
  notes: z.string().trim().max(2000).default(""),
  return_to: z.string().optional(),
});

export async function saveClient(id: number | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  const raw = Object.fromEntries(formData);
  const parsed = clientSchema.safeParse({ ...raw, email: String(raw.email ?? "").trim() });
  if (!parsed.success) return { error: "Ada isian yang perlu dicek.", fieldErrors: zodFieldErrors(parsed.error) };
  const d = parsed.data;

  let clientId = id;
  if (id) {
    const res = await execute(
      "UPDATE clients SET name=?, company=?, email=?, phone=?, address=?, notes=? WHERE id=? AND user_id=?",
      [d.name, d.company, d.email, d.phone, d.address, d.notes, id, me.id],
    );
    if (res.affectedRows === 0) return { error: "Klien tidak ditemukan." };
  } else {
    const res = await execute(
      "INSERT INTO clients (user_id, name, company, email, phone, address, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [me.id, d.name, d.company, d.email, d.phone, d.address, d.notes],
    );
    clientId = res.insertId;
  }
  revalidatePath("/clients");
  if (d.return_to === "invoice") redirect(`/invoices/new?client=${clientId}`);
  redirect(`/clients/${clientId}`);
}

export async function deleteClient(id: number): Promise<ActionState> {
  const me = await requireUser();
  const used = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM invoices WHERE client_id = ? AND user_id = ?", [id, me.id]);
  if (used && used.n > 0) {
    return { error: `Klien ini punya ${used.n} invoice. Hapus invoice-invoicenya dulu sebelum menghapus klien.` };
  }
  await execute("DELETE FROM clients WHERE id = ? AND user_id = ?", [id, me.id]);
  revalidatePath("/clients");
  redirect("/clients");
}
