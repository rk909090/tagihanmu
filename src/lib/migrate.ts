import mysql from "mysql2/promise";
import { schemaStatements } from "../../db/schema.mjs";

/**
 * Membuat tabel yang belum ada (idempoten). Dipanggil sekali saat server Next.js menyala
 * (src/instrumentation.ts), sehingga database baru di hosting langsung siap tanpa akses shell.
 * Tidak pernah melempar error: kegagalan hanya dicatat agar server tetap bisa menyala.
 */
export async function runMigrations() {
  if (!process.env.DB_USER) {
    console.warn("[migrate] DB_USER belum diset, migrasi dilewati.");
    return;
  }
  let conn: mysql.Connection | null = null;
  try {
    conn = await mysql.createConnection({
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_NAME || "tagihanmu",
      connectTimeout: 10000,
    });
    const statements = schemaStatements();
    for (const sql of statements) await conn.query(sql);
    console.log(`[migrate] Skema OK (${statements.length} tabel diperiksa).`);
  } catch (err) {
    console.error("[migrate] Gagal menerapkan skema:", (err as Error).message);
  } finally {
    await conn?.end().catch(() => {});
  }
}
