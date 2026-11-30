// Dipanggil sekali saat server Next.js menyala (bukan per request).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return; // jangan sentuh DB saat build
  if (process.env.AUTO_MIGRATE === "false") return;
  const { runMigrations } = await import("./lib/migrate");
  await runMigrations();
}
