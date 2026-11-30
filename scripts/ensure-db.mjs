// Menyalakan instance MariaDB lokal khusus proyek (jika dikonfigurasi & belum jalan).
// Dipanggil otomatis oleh `npm run dev` (lewat "predev"). Aman dipanggil berulang.
// Jika LOCAL_DB_DATADIR / MARIADB_BIN tidak diset (mis. memakai MySQL lain), skrip ini tidak melakukan apa-apa.
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const host = process.env.DB_HOST || "127.0.0.1";
const port = Number(process.env.DB_PORT || 3306);
const bin = process.env.MARIADB_BIN;
const datadirRel = process.env.LOCAL_DB_DATADIR;

function isOpen() {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    s.setTimeout(800);
    s.once("connect", () => { s.destroy(); resolve(true); });
    s.once("timeout", () => { s.destroy(); resolve(false); });
    s.once("error", () => resolve(false));
  });
}

if (await isOpen()) {
  console.log(`[db] Database sudah aktif di ${host}:${port}`);
  process.exit(0);
}

if (!bin || !datadirRel) {
  console.warn(`[db] Database ${host}:${port} tidak bisa dihubungi, dan instance lokal tidak dikonfigurasi. Pastikan MySQL Anda menyala.`);
  process.exit(0);
}

const datadir = path.resolve(process.cwd(), datadirRel);
const ini = path.join(datadir, "my.ini");
const exe = ["mariadbd.exe", "mysqld.exe", "mariadbd", "mysqld"].map((n) => path.join(bin, n)).find((p) => fs.existsSync(p));
if (!exe || !fs.existsSync(ini)) {
  console.warn(`[db] Tidak menemukan ${!exe ? "binary MariaDB di " + bin : ini}. Lewati.`);
  process.exit(0);
}

console.log(`[db] Menyalakan MariaDB lokal (${path.basename(exe)}) di port ${port}...`);
const child = spawn(exe, [`--defaults-file=${ini}`], { detached: true, stdio: "ignore", windowsHide: true });
child.unref();

for (let i = 0; i < 40; i++) {
  await new Promise((r) => setTimeout(r, 500));
  if (await isOpen()) {
    console.log(`[db] MariaDB lokal aktif di ${host}:${port}`);
    process.exit(0);
  }
}
console.error("[db] MariaDB tidak merespons setelah 20 detik. Cek log *.err di folder data.");
process.exit(1);
