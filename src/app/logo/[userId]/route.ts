import { queryOne } from "@/lib/db";

// Menyajikan logo usaha (dipakai di halaman invoice publik & aplikasi)
export async function GET(_req: Request, ctx: RouteContext<"/logo/[userId]">) {
  const { userId } = await ctx.params;
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 });
  const row = await queryOne<{ logo: Buffer | null; logo_mime: string | null }>(
    "SELECT logo, logo_mime FROM settings WHERE user_id = ?",
    [id],
  );
  if (!row?.logo || !row.logo_mime) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.logo), {
    headers: {
      "Content-Type": row.logo_mime,
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
