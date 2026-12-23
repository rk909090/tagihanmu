# Tagihanmu 🧾✨

Aplikasi invoice bergaya kartun untuk freelancer (web developer & online marketer).
Bikin invoice, kirim ke klien lewat WhatsApp / email / link, catat pembayaran, dan pantau siapa yang belum bayar.

Dibuat dengan **Next.js 16** (App Router, Server Actions), **MySQL/MariaDB**, Tailwind CSS 4, dan bisa dipasang di HP sebagai **PWA**.

## Fitur

| Area | Yang bisa dilakukan |
| --- | --- |
| Akun | Setup akun pemilik pertama kali, login, ganti password. Hanya 1 akun (aplikasi pribadi). |
| Dashboard | Total belum dibayar, telat bayar, uang masuk bulan ini, jumlah draft, grafik pemasukan 6 bulan, daftar jatuh tempo. |
| Klien | Tambah, edit, cari, hapus (ditolak bila masih punya invoice), ringkasan tagihan per klien, tombol chat WhatsApp. |
| Layanan | Katalog jasa + harga untuk dimasukkan ke invoice sekali klik (ada contoh preset web dev & marketing). |
| Invoice | Nomor otomatis (`PREFIX-TAHUN-0001`) atau manual, banyak item, diskon (% / nominal), pajak (PPN 11%/12%/custom), multi mata uang (IDR, USD, SGD, AUD, EUR), catatan & syarat. |
| Status | Draft → Terkirim → Dibayar Sebagian → Lunas, plus Terlambat (otomatis bila lewat jatuh tempo) dan Dibatalkan. |
| Kirim | WhatsApp (pesan otomatis + link), email via **Resend** (dengan pratinjau), salin link. Pesan berubah jadi pengingat sopan bila terlambat. |
| Pengingat | Email otomatis ke klien yang telat bayar (jeda, batas jumlah, dan jam kirim bisa diatur; mati secara bawaan), pengingat manual WhatsApp/email sekali klik, jeda per invoice. |
| Halaman klien | Link publik `/i/<token>` untuk klien: lihat invoice, info pembayaran, unduh PDF / cetak. Tercatat kapan pertama kali dibuka (bot pratinjau link diabaikan). |
| Pembayaran | Catat pembayaran sebagian/penuh, hapus pembayaran, status dihitung ulang otomatis, konfeti saat lunas 🎉. |
| Lainnya | Duplikat invoice, batalkan/aktifkan lagi, hapus, riwayat aktivitas, upload logo usaha, pengaturan bawaan (pajak, jatuh tempo, zona waktu WIB/WITA/WIT). |
| PWA | Bisa dipasang di layar utama HP, ikon & splash, halaman offline. |

## Menjalankan di lokal

Prasyarat: Node.js 20+ dan MySQL 8 / MariaDB 10.6+.

```powershell
npm install
npm run db:setup   # buat database + tabel (lihat catatan .env.local di bawah)
npm run dev        # http://localhost:3100
```

Buka `http://localhost:3100`. Saat pertama kali, kamu akan diarahkan ke halaman **setup** untuk membuat akun pemilik.

### Konfigurasi `.env.local`

Salin `.env.example` menjadi `.env.local`. Di komputer ini `.env.local` sudah dibuat dan berisi:

- **Database**: instance MariaDB khusus proyek di port **3307**, datanya di folder `.db/` (tidak mengganggu MariaDB utama di port 3306).
  `npm run dev` otomatis menyalakannya (skrip `scripts/ensure-db.mjs`). Untuk menyalakan manual: `npm run db:start`.
- **SESSION_SECRET**: kunci acak untuk sesi login.
- **APP_URL**: `http://localhost:3100`. Ganti ke domain aslimu setelah online, supaya link invoice bisa dibuka klien.
- **RESEND_API_KEY / RESEND_FROM_EMAIL**: kosong, jadi pengiriman email belum aktif (pratinjau email tetap bisa). Lihat bagian *Email via Resend*.

Ingin memakai MySQL lain (mis. MariaDB utama di 3306)? Ubah `DB_HOST/DB_PORT/DB_USER/DB_PASSWORD`, isi `DB_ADMIN_*` (atau buat database & user manual), kosongkan `MARIADB_BIN` dan `LOCAL_DB_DATADIR`, lalu jalankan `npm run db:setup`.

### Membuka dari HP (jaringan Wi-Fi yang sama)

`npm run dev` menampilkan alamat `Network: http://192.168.x.x:3100`. Buka alamat itu di HP.
Catatan: pemasangan PWA ("Instal aplikasi") di Android/iOS butuh **HTTPS**, sehingga baru bisa dilakukan setelah aplikasi online
(atau lewat `localhost` di komputer). Service worker sengaja tidak aktif di mode dev; uji PWA dengan `npm run build && npm start`.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan (port 3100) + nyalakan DB lokal |
| `npm run build` / `npm run start:local` | Build & jalankan mode produksi di lokal (port 3100) |
| `npm run db:setup` | Buat database/user (jika `DB_ADMIN_*` diisi) dan terapkan skema `db/schema.mjs` |
| `npm run db:start` | Nyalakan instance MariaDB lokal proyek |
| `npm run images` | Buat ulang ilustrasi via OpenRouter (`openai/gpt-image-2.6-sunburst`), lalu `node scripts/make-icons.mjs` untuk ikon PWA |
| `npm run lint` | ESLint |

## Produksi (Hostinger Cloud)

Live di **https://tagihanmu.my.id** (Hostinger Cloud, Node.js 24, `npm run build` = `next build --webpack`).

- Deploy saat ini dari salinan bersih repo (`git archive HEAD` → folder `.deploy/` → upload lewat Hostinger).
  Untuk deploy otomatis setiap `git push`, hubungkan GitHub sekali di hPanel (Websites → Manage → Advanced → Git),
  lalu atur deploy dari repo `rk909090/tagihanmu` branch `main`.
- Build memakai webpack karena Turbopack gagal menjalankan proses loader CSS di server build Hostinger.

- Env vars diatur di hPanel → Website → Node.js → Environment variables:
  `SESSION_SECRET`, `APP_URL`, `RESEND_API_KEY` & `RESEND_FROM_EMAIL` (opsional), serta `DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD`
  yang dibuat otomatis oleh Hostinger saat database disiapkan.
- Tabel database dibuat otomatis saat server menyala (`src/instrumentation.ts` → `src/lib/migrate.ts`,
  idempoten). Set `AUTO_MIGRATE=false` untuk mematikannya.
- `DB_HOST=localhost` otomatis dipetakan ke `127.0.0.1` (lihat `src/lib/db-config.ts`).
- `npm start` memakai port dari variabel `PORT` yang diberikan hosting. Di lokal pakai `npm run start:local` (port 3100).

## Email via Resend

1. Buat akun di https://resend.com lalu buat API key (akses *Sending* cukup).
2. Agar bisa mengirim ke klien, verifikasi domain di https://resend.com/domains (mis. `tagihanmu.my.id`),
   lalu tambahkan record DNS yang diberikan Resend di hPanel → Domains → DNS.
3. Isi environment variables lalu restart aplikasi:
   - `RESEND_API_KEY` = API key dari Resend
   - `RESEND_FROM_EMAIL` = alamat di domain terverifikasi, mis. `invoice@tagihanmu.my.id`
     (kosong = `onboarding@resend.dev`, yang hanya bisa mengirim ke email pemilik akun Resend)

Format email yang dikirim:

- **From**: `Nama Usahamu via Tagihanmu <RESEND_FROM_EMAIL>` (Resend hanya mengizinkan alamat di domain terverifikasi)
- **Reply-To**: email usaha di Pengaturan (atau email akun bila kosong), jadi balasan klien langsung ke kamu
- Isi email: blok "Dari" (nama & email kamu), pesan, ringkasan tagihan, tombol lihat invoice, info pembayaran,
  dan footer "dibuat dengan Tagihanmu" + logo + https://tagihanmu.my.id
- Tombol **Pratinjau email** di dialog kirim menampilkan HTML yang persis sama dengan yang akan dikirim.

## Pengingat otomatis

Aturan jadwal ada di `src/lib/reminder-rules.ts`, pengirimnya di `src/lib/reminders.ts`. Hostinger mematikan proses
Node.js yang menganggur, jadi pemicunya harus dari luar: cron tiap jam yang menjalankan

```
curl -fsS -X POST https://tagihanmu.my.id/api/cron/reminders
```

Endpoint ini tanpa kunci rahasia karena idempoten: paling banyak satu email per invoice per hari (kunci unik di tabel
`invoice_reminders`), dan pemanggil tidak bisa memilih penerima, isi, atau waktu. Email hanya dikirim dari jam pilihan
sampai pukul 20.00 zona waktu di Pengaturan. Halaman Pengingat menampilkan kapan cron terakhir berjalan.

## Struktur

```
db/schema.mjs                 Skema MySQL (sumber tunggal; dipakai db:setup & migrasi otomatis)
scripts/                      ensure-db, db-setup, generate-images, make-icons
public/illustrations/         Logo, maskot "Tagi" & ilustrasi (AI, OpenRouter Sunburst)
public/icons/                 Ikon PWA
public/sw.js, offline.html    Service worker & halaman offline
src/proxy.ts                  Redirect cepat ke /login (Next 16: pengganti middleware)
src/lib/                      db, sesi (JWT cookie), data access, format, perhitungan invoice, mailer
src/app/actions/              Server Actions (auth, klien, layanan, invoice, pengaturan)
src/app/(auth)/               Halaman login & setup
src/app/(app)/                Dashboard, invoice, klien, layanan, pengaturan
src/app/i/[token]/            Halaman invoice publik untuk klien (+ cetak PDF)
```

## Catatan jujur / batasan versi ini

- **PDF** dibuat lewat dialog cetak browser ("Simpan sebagai PDF"), bukan generator PDF di server. Tata letak cetak sudah diuji: muat 1 halaman A4 untuk invoice 2 item.
- **Email (Resend)** sudah diuji ke server tiruan yang meniru API Resend (bentuk request, header, penanganan error), belum dengan API key Resend asli.
- **Link invoice** baru bisa dibuka klien setelah aplikasi online dan `APP_URL` diisi domain.
- Belum ada: invoice berulang (recurring), pengingat WhatsApp otomatis, multi-pengguna/tim, laporan pajak/ekspor CSV, integrasi payment gateway.
- Stat "Masuk bulan ini" & grafik dihitung dari tanggal pembayaran yang kamu catat. Grafik hanya menampilkan mata uang bawaan.
