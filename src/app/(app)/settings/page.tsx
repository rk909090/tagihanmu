import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { emailConfigured, senderAddress, senderFromUser, usingResendTestSender } from "@/lib/mailer";
import { PageHeader } from "@/components/server-ui";
import { InstallApp } from "@/components/install-app";
import { logout } from "@/app/actions/auth";
import { LogoForm, PasswordForm, SettingsForm } from "./settings-forms";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  const sender = senderFromUser(settings, user);
  return (
    <div>
      <PageHeader title="Pengaturan" subtitle="Atur identitas usaha & kebiasaan invoicemu ⚙️" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SettingsForm settings={settings} account={{ name: user.name, email: user.email }} />
        </div>
        <aside className="space-y-6">
          <LogoForm hasLogo={Boolean(settings.has_logo)} userId={user.id} version={settings.logo_updated_at ?? ""} />
          <InstallApp />
          <section className="card p-5">
            <h2 className="text-lg font-bold">⏰ Pengingat telat bayar</h2>
            <p className="mt-1 text-sm font-semibold text-muted">Atur email otomatis untuk klien yang lewat jatuh tempo.</p>
            <Link href="/reminders" className="btn btn-yellow btn-sm mt-3 w-full">
              <AlarmClock className="size-4" strokeWidth={3} /> Buka Pengingat
            </Link>
          </section>
          <section className="card p-5">
            <h2 className="text-lg font-bold">📮 Email (Resend)</h2>
            <div className="mt-2 space-y-2 text-sm font-semibold">
              {emailConfigured() ? (
                <span className="badge bg-mint">✓ RESEND_API_KEY terpasang</span>
              ) : (
                <span className="badge bg-pink-soft">Belum aktif</span>
              )}
              <p>
                <span className="text-muted">Dikirim dari: </span>
                {sender.name} via Tagihanmu &lt;{senderAddress()}&gt;
              </p>
              <p>
                <span className="text-muted">Balasan klien ke: </span>
                {sender.email}
              </p>
              {!emailConfigured() && (
                <p className="text-muted">
                  Isi <code>RESEND_API_KEY</code> (dan <code>RESEND_FROM_EMAIL</code>) di environment variables, lalu restart aplikasi.
                </p>
              )}
              {emailConfigured() && usingResendTestSender() && (
                <p className="text-muted">
                  Masih alamat uji Resend: hanya bisa kirim ke email pemilik akun Resend. Verifikasi domain lalu isi{" "}
                  <code>RESEND_FROM_EMAIL</code>.
                </p>
              )}
              <p className="text-xs text-muted">Nama &amp; email pengirim diambil dari Profil usaha (atau akunmu bila kosong).</p>
            </div>
          </section>
          <PasswordForm />
          <form action={logout}>
            <button className="btn w-full" type="submit">
              <LogOut className="size-5" strokeWidth={2.75} /> Keluar
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
