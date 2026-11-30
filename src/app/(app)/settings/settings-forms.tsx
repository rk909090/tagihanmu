"use client";

import { useActionForm } from "@/components/use-action-form";
import { useRef, useState, useTransition } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { removeLogo, saveSettings, uploadLogo } from "@/app/actions/settings";
import { changePassword } from "@/app/actions/auth";
import type { Settings } from "@/lib/data";
import { CURRENCIES, TIMEZONES } from "@/lib/format";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";

function Field({
  name,
  label,
  state,
  hint,
  ...props
}: { name: string; label: string; hint?: string; state: { fieldErrors?: Record<string, string> } } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={`s-${name}`}>{label}</label>
      <input id={`s-${name}`} name={name} className="input" {...props} />
      {hint && <p className="mt-1 text-xs font-bold text-muted">{hint}</p>}
      <FieldError state={state} name={name} />
    </div>
  );
}

export function SettingsForm({ settings: s, account }: { settings: Settings; account: { name: string; email: string } }) {
  const [state, onSubmit, pending] = useActionForm(saveSettings);
  const [prefix, setPrefix] = useState(s.invoice_prefix);
  const [next, setNext] = useState(String(s.next_number));
  const year = new Date().getFullYear();

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-6">
      <FormMessage state={state} />

      <section className="card space-y-4 p-5">
        <h2 className="text-xl font-bold">🙋 Akun</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="account_name" label="Nama kamu" defaultValue={account.name} required state={state} />
          <Field name="account_email" label="Email login" type="email" defaultValue={account.email} required state={state} />
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="text-xl font-bold">🏪 Profil usaha</h2>
        <p className="-mt-2 text-sm font-semibold text-muted">Tampil di bagian atas setiap invoice.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="business_name" label="Nama usaha / brand" defaultValue={s.business_name} state={state} />
          <Field name="business_email" label="Email usaha" type="email" defaultValue={s.business_email} state={state} hint="Juga dipakai sebagai alamat balasan email." />
          <Field name="business_phone" label="Telepon / WhatsApp" type="tel" defaultValue={s.business_phone} state={state} />
          <Field name="business_website" label="Website / portofolio" defaultValue={s.business_website} state={state} />
          <Field name="tax_id" label="NPWP (opsional)" defaultValue={s.tax_id} state={state} />
        </div>
        <div>
          <label className="label" htmlFor="s-address">Alamat</label>
          <textarea id="s-address" name="business_address" rows={3} className="input" defaultValue={s.business_address ?? ""} />
        </div>
      </section>

      <section className="card space-y-3 bg-mint-soft p-5">
        <h2 className="text-xl font-bold">💳 Info pembayaran</h2>
        <p className="text-sm font-semibold text-muted">Rekening / e-wallet / QRIS yang ditampilkan ke klien di setiap invoice.</p>
        <textarea
          aria-label="Info pembayaran"
          name="payment_info"
          rows={5}
          className="input"
          defaultValue={s.payment_info ?? ""}
          placeholder={"Bank BCA 1234567890 a.n. Nama Kamu\nBank Mandiri 0987654321 a.n. Nama Kamu\nGoPay / OVO: 0812xxxxxxx"}
        />
        <FieldError state={state} name="payment_info" />
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="text-xl font-bold">🔢 Penomoran & bawaan</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="invoice_prefix"
            label="Prefix nomor"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            required
            state={state}
          />
          <Field
            name="next_number"
            label="Nomor urut berikutnya"
            type="number"
            min={1}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            required
            state={state}
          />
        </div>
        <p className="rounded-xl border-[2.5px] border-dashed border-ink bg-cream px-3 py-2 text-sm font-bold">
          Contoh nomor berikutnya: {prefix || "INV"}-{year}-{String(Number(next) || 1).padStart(4, "0")}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="s-currency">Mata uang bawaan</label>
            <select id="s-currency" name="default_currency" className="input" defaultValue={s.default_currency}>
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="s-tz">Zona waktu</label>
            <select id="s-tz" name="timezone" className="input" defaultValue={s.timezone}>
              {TIMEZONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <Field name="default_tax_rate" label="Pajak bawaan (%)" type="number" min={0} max={100} step="any" defaultValue={s.default_tax_rate} state={state} />
          <Field name="default_due_days" label="Jatuh tempo bawaan (hari)" type="number" min={0} max={365} defaultValue={s.default_due_days} state={state} />
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="text-xl font-bold">📝 Teks bawaan invoice</h2>
        <div>
          <label className="label" htmlFor="s-notes">Catatan untuk klien</label>
          <textarea id="s-notes" name="default_notes" rows={3} className="input" defaultValue={s.default_notes ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="s-terms">Syarat & ketentuan</label>
          <textarea id="s-terms" name="default_terms" rows={3} className="input" defaultValue={s.default_terms ?? ""} />
        </div>
      </section>

      <div className="sticky bottom-24 z-20 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end lg:bottom-6">
        {!pending && (state.message || state.error) && (
          <span role="status" className={`badge animate-pop justify-center py-1.5 text-sm ${state.error ? "bg-pink-soft" : "bg-mint"}`}>
            {state.error ? `😵 ${state.error}` : state.message}
          </span>
        )}
        <SubmitButton pending={pending} className="btn-pink w-full text-lg sm:w-auto">Simpan pengaturan</SubmitButton>
      </div>
    </form>
  );
}

export function LogoForm({ hasLogo, userId, version }: { hasLogo: boolean; userId: number; version: string }) {
  const [state, onSubmit, pending] = useActionForm(uploadLogo);
  const [preview, setPreview] = useState<string | null>(null);
  const [removing, start] = useTransition();
  const [removeMsg, setRemoveMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const current = preview ?? (hasLogo ? `/logo/${userId}?v=${encodeURIComponent(version)}` : null);

  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">🖼️ Logo usaha</h2>
      <form method="post" onSubmit={onSubmit} className="mt-3 space-y-3">
        <FormMessage state={state} />
        {removeMsg && <p className="font-bold">{removeMsg}</p>}
        <div className="grid h-28 place-items-center rounded-2xl border-[3px] border-dashed border-ink bg-paper p-2">
          {current ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current} alt="Logo usaha" className="max-h-24 max-w-full object-contain" />
          ) : (
            <span className="text-sm font-bold text-muted">Belum ada logo</span>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          name="logo"
          accept="image/png,image/jpeg,image/webp"
          className="block w-full text-sm font-semibold file:mr-3 file:rounded-xl file:border-[2.5px] file:border-ink file:bg-yellow file:px-3 file:py-1.5 file:font-bold"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPreview(f ? URL.createObjectURL(f) : null);
          }}
        />
        <p className="text-xs font-bold text-muted">PNG/JPG/WEBP, maks 1 MB.</p>
        <div className="flex gap-2">
          <SubmitButton pending={pending} className="btn-yellow btn-sm flex-1" pendingText="Mengunggah...">
            <ImageUp className="size-4" strokeWidth={3} /> Unggah
          </SubmitButton>
          {hasLogo && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={removing}
              onClick={() =>
                start(async () => {
                  const r = await removeLogo();
                  setPreview(null);
                  if (fileRef.current) fileRef.current.value = "";
                  setRemoveMsg(r.message ?? null);
                })
              }
            >
              <Trash2 className="size-4" strokeWidth={3} /> Hapus
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

export function PasswordForm() {
  const [state, onSubmit, pending] = useActionForm(changePassword);
  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">🔐 Ganti password</h2>
      <form method="post" onSubmit={onSubmit} className="mt-3 space-y-3">
        <FormMessage state={state} />
        <div>
          <label className="label" htmlFor="pw-current">Password lama</label>
          <input id="pw-current" name="current" type="password" autoComplete="current-password" className="input" required />
          <FieldError state={state} name="current" />
        </div>
        <div>
          <label className="label" htmlFor="pw-next">Password baru</label>
          <input id="pw-next" name="next" type="password" autoComplete="new-password" minLength={8} className="input" required />
          <FieldError state={state} name="next" />
        </div>
        <div>
          <label className="label" htmlFor="pw-confirm">Ulangi password baru</label>
          <input id="pw-confirm" name="confirm" type="password" autoComplete="new-password" className="input" required />
          <FieldError state={state} name="confirm" />
        </div>
        <SubmitButton pending={pending} className="btn-lavender btn-sm w-full">Ganti password</SubmitButton>
      </form>
    </section>
  );
}
