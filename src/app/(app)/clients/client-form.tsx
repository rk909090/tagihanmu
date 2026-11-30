"use client";

import { useActionForm } from "@/components/use-action-form";
import { saveClient } from "@/app/actions/clients";
import type { Client } from "@/lib/data";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";

export function ClientForm({ client, returnTo }: { client?: Client; returnTo?: string }) {
  const [state, onSubmit, pending] = useActionForm(saveClient.bind(null, client?.id ?? null));
  return (
    <form method="post" onSubmit={onSubmit} className="card space-y-4 p-5 sm:p-6">
      <FormMessage state={state} />
      {returnTo && <input type="hidden" name="return_to" value={returnTo} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Nama kontak *</label>
          <input id="name" name="name" required defaultValue={client?.name} className="input" placeholder="Mis. Budi Santoso" />
          <FieldError state={state} name="name" />
        </div>
        <div>
          <label className="label" htmlFor="company">Perusahaan / brand</label>
          <input id="company" name="company" defaultValue={client?.company} className="input" placeholder="Mis. Kopi Senja" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" defaultValue={client?.email} className="input" placeholder="budi@kopisenja.id" />
          <FieldError state={state} name="email" />
        </div>
        <div>
          <label className="label" htmlFor="phone">No. WhatsApp / HP</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={client?.phone} className="input" placeholder="0812xxxxxxx" />
          <FieldError state={state} name="phone" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="address">Alamat penagihan</label>
        <textarea id="address" name="address" defaultValue={client?.address ?? ""} className="input" rows={3} />
      </div>
      <div>
        <label className="label" htmlFor="notes">Catatan internal <span className="text-muted">(tidak tampil di invoice)</span></label>
        <textarea id="notes" name="notes" defaultValue={client?.notes ?? ""} className="input" rows={2} />
      </div>
      <div className="flex justify-end">
        <SubmitButton pending={pending} className="btn-yellow w-full sm:w-auto">{client ? "Simpan perubahan" : "Simpan klien 🎉"}</SubmitButton>
      </div>
    </form>
  );
}
