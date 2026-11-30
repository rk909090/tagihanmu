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

/** Catat versi & collation server, dan uji pola perbandingan string yang pernah gagal di hosting. */
async function logDbDiagnostics(conn: mysql.Connection) {
  try {
    const [rows] = await conn.query("SELECT VERSION() AS v, @@collation_connection AS cc, @@collation_database AS cdb");
    const r = (rows as { v: string; cc: string; cdb: string }[])[0];
    console.log(`[db] Server ${r.v} | collation koneksi=${r.cc} | database=${r.cdb}`);
    const probe = async (label: string, c: mysql.Connection) => {
      try {
        await c.execute("SELECT IF(? = 'paid', 1, 0) AS r", ["paid"]);
        console.log(`[db] Uji perbandingan string (${label}): OK`);
      } catch (e) {
        console.log(`[db] Uji perbandingan string (${label}): GAGAL - ${(e as Error).message}`);
      }
    };
    await probe("koneksi sekarang", conn);
    const legacy = await mysql.createConnection({ ...dbConnectionConfig(), charset: "UTF8MB4", connectTimeout: 10000 });
    await probe("setelan lama utf8mb4_general_ci", legacy).finally(() => legacy.end().catch(() => {}));
  } catch (e) {
    console.log("[db] Diagnostik dilewati:", (e as Error).message);
  }
}
