// Membuat database + user aplikasi (pakai kredensial admin), lalu menerapkan skema dari db/schema.mjs.
// Pemakaian: npm run db:setup
// - Jika DB_ADMIN_USER diset: membuat database DB_NAME dan user DB_USER@127.0.0.1 & @localhost.
// - Jika tidak: langsung menjalankan skema dengan kredensial DB_USER (database harus sudah ada).
import mysql from "mysql2/promise";
import nextEnv from "@next/env";
import { schemaStatements } from "../db/schema.mjs";

nextEnv.loadEnvConfig(process.cwd());
const e = process.env;
const host = e.DB_HOST || "127.0.0.1";
const port = Number(e.DB_PORT || 3306);
const dbName = e.DB_NAME || "tagihanmu";

if (!/^[A-Za-z0-9_]+$/.test(dbName) || !/^[A-Za-z0-9_]+$/.test(e.DB_USER || "")) {
  console.error("DB_NAME / DB_USER hanya boleh huruf, angka, underscore.");
  process.exit(1);
}

if (e.DB_ADMIN_USER) {
  const admin = await mysql.createConnection({ host, port, user: e.DB_ADMIN_USER, password: e.DB_ADMIN_PASSWORD || "" });
  await admin.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  for (const h of ["127.0.0.1", "localhost"]) {
    await admin.query(`CREATE USER IF NOT EXISTS ?@? IDENTIFIED BY ?`, [e.DB_USER, h, e.DB_PASSWORD || ""]);
    await admin.query(`ALTER USER ?@? IDENTIFIED BY ?`, [e.DB_USER, h, e.DB_PASSWORD || ""]);
    await admin.query(`GRANT ALL PRIVILEGES ON \`${dbName}\`.* TO ?@?`, [e.DB_USER, h]);
  }
  await admin.query("FLUSH PRIVILEGES");
  await admin.end();
  console.log(`✓ Database '${dbName}' & user '${e.DB_USER}' siap`);
}

const conn = await mysql.createConnection({
  host, port, user: e.DB_USER, password: e.DB_PASSWORD || "", database: dbName,
});
for (const sql of schemaStatements()) await conn.query(sql);
const [rows] = await conn.query("SHOW TABLES");
console.log(`✓ Skema diterapkan. Tabel: ${rows.map((r) => Object.values(r)[0]).join(", ")}`);
await conn.end();
