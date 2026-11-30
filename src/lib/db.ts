import "server-only";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";

const globalForDb = globalThis as unknown as { __tagihanmuPool?: Pool };

function createPool(): Pool {
  const p = mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "tagihanmu",
    waitForConnections: true,
    connectionLimit: 10,
    // DATE/DATETIME dikembalikan sebagai string agar tidak bergeser zona waktu
    dateStrings: true,
    // DECIMAL dikembalikan sebagai number (aman untuk nominal hingga ~9 kuadriliun)
    decimalNumbers: true,
    timezone: "Z",
    charset: "utf8mb4",
  });
  // Semua DATETIME (NOW(), CURRENT_TIMESTAMP) disimpan & dibaca dalam UTC agar konsisten
  // di komputer lokal maupun server hosting. Ditampilkan sesuai zona waktu di Pengaturan.
  // Event "connection" mengirim koneksi inti (callback API); perintah di-antre sebelum query lain.
  p.on("connection", (conn) => {
    (conn as unknown as { query: (sql: string) => unknown }).query("SET time_zone = '+00:00'");
  });
  return p;
}

export const pool: Pool = globalForDb.__tagihanmuPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.__tagihanmuPool = pool;

type Param = string | number | boolean | null | Date | Buffer;

export async function query<T = RowDataPacket>(sql: string, params: Param[] = []): Promise<T[]> {
  const [rows] = await pool.query<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

export async function queryOne<T = RowDataPacket>(sql: string, params: Param[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(sql: string, params: Param[] = []): Promise<ResultSetHeader> {
  const [res] = await pool.execute<ResultSetHeader>(sql, params);
  return res;
}

export async function transaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
