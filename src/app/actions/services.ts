"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { execute } from "@/lib/db";
import { type ActionState, zodFieldErrors } from "@/lib/action-state";

const serviceSchema = z.object({
  name: z.string().trim().min(1, "Nama layanan wajib diisi").max(160),
  description: z.string().trim().max(500).default(""),
  unit: z.string().trim().max(30).default(""),
  unit_price: z.coerce.number({ error: "Harga harus angka" }).min(0, "Harga tidak boleh minus").max(1e13),
});

export async function saveService(id: number | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireUser();
  const parsed = serviceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Cek lagi isiannya.", fieldErrors: zodFieldErrors(parsed.error) };
  const d = parsed.data;
  if (id) {
    await execute("UPDATE services SET name=?, description=?, unit=?, unit_price=? WHERE id=? AND user_id=?", [
      d.name, d.description, d.unit, d.unit_price, id, me.id,
    ]);
  } else {
    await execute("INSERT INTO services (user_id, name, description, unit, unit_price) VALUES (?, ?, ?, ?, ?)", [
      me.id, d.name, d.description, d.unit, d.unit_price,
    ]);
  }
  revalidatePath("/services");
  return { ok: true, message: id ? "Layanan diperbarui ✅" : "Layanan ditambahkan 🎉" };
}

export async function deleteService(id: number): Promise<ActionState> {
  const me = await requireUser();
  await execute("DELETE FROM services WHERE id = ? AND user_id = ?", [id, me.id]);
  revalidatePath("/services");
  return { ok: true, message: "Layanan dihapus" };
}
