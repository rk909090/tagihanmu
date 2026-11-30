import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { readSession } from "./session";
import { queryOne } from "./db";

export type CurrentUser = { id: number; name: string; email: string };

/** Mengambil user yang sedang login (sekali per request). null jika belum login. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await readSession();
  if (!session) return null;
  return queryOne<CurrentUser>("SELECT id, name, email FROM users WHERE id = ?", [session.userId]);
});

/** Wajib login: dipakai di setiap halaman & server action yang menyentuh data. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
