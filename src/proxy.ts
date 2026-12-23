import { NextResponse, type NextRequest } from "next/server";

// Pemeriksaan optimistis: hanya cek ada/tidaknya cookie sesi untuk redirect cepat.
// Verifikasi sesungguhnya (tanda tangan JWT + user di DB) dilakukan di server lewat requireUser().
const SESSION_COOKIE = "tgh_session";
const PUBLIC_PREFIXES = ["/login", "/setup", "/i/", "/logo/", "/api/cron/"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const isPublic = PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : p + "/") || pathname === p.replace(/\/$/, ""));

  if (pathname === "/") {
    return NextResponse.redirect(new URL(hasSession ? "/dashboard" : "/login", request.url));
  }
  if (!isPublic && !hasSession) {
    const url = new URL("/login", request.url);
    if (pathname !== "/dashboard") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Lewati aset statis, file publik, manifest, & service worker
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/|illustrations/|robots.txt).*)"],
};
