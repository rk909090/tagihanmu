import mysql from "mysql2/promise";
import { schemaStatements } from "../../db/schema.mjs";
import { dbConnectionConfig } from "./db-config";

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
      ...dbConnectionConfig(),
      connectTimeout: 10000,
    });
    const statements = schemaStatements();
    for (const sql of statements) await conn.query(sql);
    console.log(`[migrate] Skema OK (${statements.length} tabel diperiksa).`);
    await logDbDiagnostics(conn);
  } catch (err) {
    console.error("[migrate] Gagal menerapkan skema:", (err as Error).message);
  } finally {
    await conn?.end().catch(() => {});
  }
}

/**
 * Catat versi & collation server, lalu uji pola query yang dipakai aplikasi.
 * Catatan: di MariaDB Hostinger, membandingkan parameter prepared statement dengan teks literal
 * (mis. `IF(? = 'paid', ...)`) gagal dengan "Illegal mix of collations" apa pun collation koneksinya.
 * Karena itu kode aplikasi tidak memakai pola tersebut; uji di bawah memastikan pola penggantinya aman.
 */
async function logDbDiagnostics(conn: mysql.Connection) {
  try {
    const [rows] = await conn.query("SELECT VERSION() AS v, @@collation_connection AS cc, @@collation_database AS cdb");
    const r = (rows as { v: string; cc: string; cdb: string }[])[0];
    console.log(`[db] Server ${r.v} | collation koneksi=${r.cc} | database=${r.cdb}`);
    const checks: [string, string, (string | number)[]][] = [
      ["IF(?) dengan angka", "SELECT IF(?, 1, 0) AS r", [1]],
      ["parameter = kolom", "SELECT COUNT(*) AS r FROM invoices WHERE status = ?", ["paid"]],
      ["kolom LIKE parameter", "SELECT COUNT(*) AS r FROM clients WHERE name LIKE ?", ["%a%"]],
    ];
    const results: string[] = [];
    for (const [label, sql, params] of checks) {
      try {
        await conn.execute(sql, params);
        results.push(`${label}: OK`);
      } catch (e) {
        results.push(`${label}: GAGAL - ${(e as Error).message}`);
      }
    }
    console.log(`[db] Uji pola query: ${results.join(" | ")}`);
  } catch (e) {
    console.log("[db] Diagnostik dilewati:", (e as Error).message);
  }
}
