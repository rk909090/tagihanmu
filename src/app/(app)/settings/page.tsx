import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { emailConfigured } from "@/lib/mailer";
import { PageHeader } from "@/components/server-ui";
import { InstallApp } from "@/components/install-app";
import { logout } from "@/app/actions/auth";
import { LogoForm, PasswordForm, SettingsForm } from "./settings-forms";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const user = await requireUser();
  const settings = await getSettings(user.id);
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
            <h2 className="text-lg font-bold">📮 Email</h2>
            <p className="mt-1 text-sm font-semibold">
              {emailConfigured() ? (
                <span className="badge bg-mint">✓ SMTP aktif</span>
              ) : (
                <>
                  <span className="badge bg-pink-soft">Belum diatur</span>
                  <span className="mt-2 block text-muted">
                    Isi pengaturan <code>SMTP_*</code> di <code>.env.local</code> lalu restart aplikasi untuk mengirim invoice via email.
                  </span>
                </>
              )}
            </p>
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
