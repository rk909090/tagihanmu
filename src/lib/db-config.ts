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
  };
}
