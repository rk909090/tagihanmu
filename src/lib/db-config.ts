/**
 * Konfigurasi koneksi MySQL dari environment.
 * "localhost" diganti ke 127.0.0.1: di Node.js, "localhost" bisa ter-resolve ke IPv6 (::1),
 * sedangkan user database hosting (mis. Hostinger) biasanya hanya diizinkan lewat 127.0.0.1.
 */
export function dbConnectionConfig() {
  const rawHost = (process.env.DB_HOST || "127.0.0.1").trim();
  return {
    host: rawHost === "localhost" ? "127.0.0.1" : rawHost,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "tagihanmu",
    // Collation koneksi = collation tabel (db/schema.mjs). Tanpa ini mysql2 memakai
    // utf8mb4_general_ci, dan server Hostinger menolak perbandingan campuran
    // ("Illegal mix of collations ... utf8mb4_general_ci ... utf8mb4_unicode_ci").
    charset: "UTF8MB4_UNICODE_CI",
  };
}
