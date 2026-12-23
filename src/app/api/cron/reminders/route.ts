import { runAutoReminders } from "@/lib/reminders";

/**
 * Titik panggil penjadwal (cron Hostinger, tiap jam). Tanpa kunci rahasia karena idempoten:
 * pemanggil tidak bisa memilih penerima, isi, atau waktu kirim. Lihat lib/reminders.ts.
 * Responsnya sengaja tidak membocorkan jumlah atau data invoice.
 */
export async function POST() {
  try {
    await runAutoReminders();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[reminder] Putaran gagal:", (e as Error).message);
    return Response.json({ ok: false }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
