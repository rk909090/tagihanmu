"use client";

import { useActionForm } from "@/components/use-action-form";
import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { deleteService, saveService } from "@/app/actions/services";
import type { Service } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { FieldError, FormMessage, Mascot, SubmitButton } from "@/components/ui";
import { ConfirmAction, Modal } from "@/components/modal";

const PRESETS = [
  { name: "Pembuatan Website Company Profile", unit: "paket", unit_price: 5000000, description: "Desain + development hingga 6 halaman, responsif" },
  { name: "Landing Page", unit: "halaman", unit_price: 2000000, description: "1 halaman penjualan, optimasi konversi" },
  { name: "Maintenance Website", unit: "bulan", unit_price: 750000, description: "Update plugin, backup, monitoring" },
  { name: "Kelola Iklan Meta Ads", unit: "bulan", unit_price: 2500000, description: "Setup kampanye, optimasi, laporan mingguan" },
  { name: "Kelola Google Ads", unit: "bulan", unit_price: 2500000, description: "Riset keyword, setup & optimasi kampanye" },
  { name: "Konten Media Sosial", unit: "konten", unit_price: 150000, description: "Desain feed + caption" },
  { name: "Optimasi SEO", unit: "bulan", unit_price: 3000000, description: "On-page, technical SEO, laporan" },
];

function ServiceForm({
  service,
  preset,
  onDone,
}: {
  service?: Service;
  preset?: Partial<Service>;
  onDone?: () => void;
}) {
  const [state, onSubmit, pending] = useActionForm(saveService.bind(null, service?.id ?? null));
  const v = service ?? preset;
  useEffect(() => {
    if (state.ok) onDone?.();
  }, [state, onDone]);
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-3" key={v?.name ?? "new"}>
      <FormMessage state={state} />
      <div>
        <label className="label" htmlFor="svc-name">Nama layanan *</label>
        <input id="svc-name" name="name" required defaultValue={v?.name} className="input" placeholder="Mis. Pembuatan Landing Page" />
        <FieldError state={state} name="name" />
      </div>
      <div>
        <label className="label" htmlFor="svc-desc">Deskripsi singkat</label>
        <input id="svc-desc" name="description" defaultValue={v?.description} className="input" placeholder="Tampil di bawah nama item" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="svc-price">Harga satuan</label>
          <input id="svc-price" name="unit_price" type="number" inputMode="decimal" min={0} step="any" defaultValue={v?.unit_price ?? ""} className="input" required />
          <FieldError state={state} name="unit_price" />
        </div>
        <div>
          <label className="label" htmlFor="svc-unit">Satuan</label>
          <input id="svc-unit" name="unit" defaultValue={v?.unit} className="input" placeholder="jam / bulan / paket" />
        </div>
      </div>
      <SubmitButton pending={pending} className="btn-yellow w-full">{service ? "Simpan perubahan" : "Tambah layanan"}</SubmitButton>
    </form>
  );
}

export function ServicesManager({ services, currency }: { services: Service[]; currency: string }) {
  const [editing, setEditing] = useState<Service | null>(null);
  const [adding, setAdding] = useState<Partial<Service> | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-3 lg:col-span-2">
        <button type="button" className="btn btn-pink w-full sm:w-auto" onClick={() => setAdding({})}>
          <Plus className="size-5" strokeWidth={3.5} /> Tambah layanan
        </button>
        {services.length === 0 ? (
          <div className="card flex flex-col items-center p-8 text-center">
            <Mascot name="empty-invoices" size={150} className="animate-floaty" />
            <p className="mt-2 text-lg font-bold">Belum ada layanan tersimpan.</p>
            <p className="font-semibold text-muted">Coba pakai contoh di samping biar cepat 👉</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {services.map((s) => (
              <li key={s.id} className="card flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold">{s.name}</p>
                  {s.description && <p className="truncate text-sm font-semibold text-muted">{s.description}</p>}
                  <p className="mt-1 font-bold">
                    {formatMoney(s.unit_price, currency)}
                    {s.unit && <span className="text-muted"> / {s.unit}</span>}
                  </p>
                </div>
                <button type="button" className="btn btn-sm btn-icon" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                  <Pencil className="size-4" strokeWidth={3} />
                </button>
                <ConfirmAction
                  action={deleteService.bind(null, s.id)}
                  title="Hapus layanan?"
                  description={<>Layanan <b>{s.name}</b> akan dihapus. Invoice lama tidak terpengaruh.</>}
                  confirmLabel="Hapus"
                  buttonClassName="btn btn-sm btn-icon"
                >
                  <Trash2 className="size-4" strokeWidth={3} aria-label={`Hapus ${s.name}`} />
                </ConfirmAction>
              </li>
            ))}
          </ul>
        )}
      </div>

      <aside className="card h-fit bg-mint-soft p-5">
        <h2 className="text-lg font-bold">💡 Contoh cepat</h2>
        <p className="mb-3 text-sm font-semibold text-muted">Klik untuk mengisi form, sesuaikan harganya, lalu simpan.</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.name} type="button" className="badge bg-white hover:bg-yellow" onClick={() => setAdding(p)}>
              + {p.name}
            </button>
          ))}
        </div>
      </aside>

      <Modal open={adding !== null} onClose={() => setAdding(null)} title="Layanan baru ✨">
        {adding !== null && <ServiceForm preset={adding} onDone={() => setAdding(null)} />}
      </Modal>
      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Edit layanan ✏️">
        {editing && <ServiceForm service={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}
