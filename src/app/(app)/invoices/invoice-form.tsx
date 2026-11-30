"use client";

import { useActionForm } from "@/components/use-action-form";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Package, Plus, Send, Trash2, UserPlus } from "lucide-react";
import { saveInvoice } from "@/app/actions/invoices";
import type { Service } from "@/lib/data";
import { CURRENCIES, addDaysISO, formatMoney } from "@/lib/format";
import { calcTotals, lineAmount } from "@/lib/invoice-calc";
import { FormMessage, SubmitButton } from "@/components/ui";
import { Modal } from "@/components/modal";

type ItemState = { key: string; description: string; details: string; quantity: string; unit: string; unit_price: string; showDetails: boolean };

export type InvoiceFormInitial = {
  id?: number;
  client_id: number | "";
  number: string;
  title: string;
  issue_date: string;
  due_date: string;
  currency: string;
  discount_type: "percent" | "amount";
  discount_value: number;
  tax_rate: number;
  notes: string;
  terms: string;
  items: { description: string; details: string | null; quantity: number; unit: string; unit_price: number }[];
};

let keySeq = 0;
const newKey = () => `k${Date.now().toString(36)}${(keySeq++).toString(36)}`;

function toItemState(it?: InvoiceFormInitial["items"][number], key: string = newKey()): ItemState {
  return {
    key,
    description: it?.description ?? "",
    details: it?.details ?? "",
    quantity: it ? String(it.quantity) : "1",
    unit: it?.unit ?? "",
    unit_price: it ? String(it.unit_price) : "",
    showDetails: Boolean(it?.details),
  };
}

const num = (s: string) => {
  const n = Number(String(s).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export function InvoiceForm({
  initial,
  clients,
  services,
  numberPlaceholder,
  dueDays,
}: {
  initial: InvoiceFormInitial;
  clients: { id: number; name: string; company: string }[];
  services: Service[];
  numberPlaceholder: string;
  dueDays: number;
}) {
  const [state, onSubmit, pending] = useActionForm(saveInvoice.bind(null, initial.id ?? null));
  const [clientId, setClientId] = useState<string>(initial.client_id ? String(initial.client_id) : "");
  const [number, setNumber] = useState(initial.number);
  const [title, setTitle] = useState(initial.title);
  const [issueDate, setIssueDate] = useState(initial.issue_date);
  const [dueDate, setDueDate] = useState(initial.due_date);
  const [currency, setCurrency] = useState(initial.currency);
  const [discountType, setDiscountType] = useState<"percent" | "amount">(initial.discount_type);
  const [discountValue, setDiscountValue] = useState(initial.discount_value ? String(initial.discount_value) : "");
  const [taxRate, setTaxRate] = useState(initial.tax_rate ? String(initial.tax_rate) : "");
  const [notes, setNotes] = useState(initial.notes);
  const [terms, setTerms] = useState(initial.terms);
  const [items, setItems] = useState<ItemState[]>(
    // kunci awal deterministik agar HTML server & client sama (hindari hydration mismatch)
    initial.items.length ? initial.items.map((it, i) => toItemState(it, `init-${i}`)) : [toItemState(undefined, "init-0")],
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  const totals = useMemo(
    () =>
      calcTotals({
        items: items.map((i) => ({ quantity: num(i.quantity), unit_price: num(i.unit_price) })),
        discount_type: discountType,
        discount_value: num(discountValue),
        tax_rate: num(taxRate),
      }),
    [items, discountType, discountValue, taxRate],
  );

  const payload = JSON.stringify({
    client_id: clientId ? Number(clientId) : 0,
    number,
    title,
    issue_date: issueDate,
    due_date: dueDate,
    currency,
    discount_type: discountType,
    discount_value: num(discountValue),
    tax_rate: num(taxRate),
    notes,
    terms,
    items: items.map((i) => ({
      description: i.description,
      details: i.details,
      quantity: num(i.quantity),
      unit: i.unit,
      unit_price: num(i.unit_price),
    })),
  });

  const update = (key: string, patch: Partial<ItemState>) => setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const move = (idx: number, dir: -1 | 1) =>
    setItems((prev) => {
      const next = [...prev];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
  const addService = (s: Service) => {
    setItems((prev) => {
      const blank = prev.length === 1 && !prev[0].description && !prev[0].unit_price;
      const it: ItemState = {
        key: newKey(),
        description: s.name,
        details: s.description,
        quantity: "1",
        unit: s.unit,
        unit_price: String(s.unit_price),
        showDetails: Boolean(s.description),
      };
      return blank ? [it] : [...prev, it];
    });
    setPickerOpen(false);
  };

  const fe = state.fieldErrors ?? {};

  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-3">
      <input type="hidden" name="payload" value={payload} />
      <div className="space-y-5 lg:col-span-2">
        <FormMessage state={state} />

        {/* Klien */}
        <section className="card p-5">
          <h2 className="mb-3 text-xl font-bold">👤 Untuk siapa?</h2>
          {clients.length === 0 ? (
            <div className="rounded-2xl border-[3px] border-dashed border-ink bg-cream p-4 text-center font-bold">
              Belum ada klien.{" "}
              <Link href="/clients/new?return=invoice" className="underline decoration-[3px] underline-offset-4">
                Tambah klien dulu yuk
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                aria-label="Klien"
                className="input flex-1"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                required
              >
                <option value="">— Pilih klien —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company ? `${c.company} (${c.name})` : c.name}
                  </option>
                ))}
              </select>
              <Link href="/clients/new?return=invoice" className="btn">
                <UserPlus className="size-5" strokeWidth={2.75} /> Klien baru
              </Link>
            </div>
          )}
          {fe.client_id && <p className="field-error">{fe.client_id}</p>}
        </section>

        {/* Detail */}
        <section className="card p-5">
          <h2 className="mb-3 text-xl font-bold">📋 Detail invoice</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="number">Nomor invoice</label>
              <input id="number" className="input" value={number} onChange={(e) => setNumber(e.target.value)} placeholder={numberPlaceholder} />
              {!initial.id && <p className="mt-1 text-xs font-bold text-muted">Kosongkan untuk nomor otomatis.</p>}
              {fe.number && <p className="field-error">{fe.number}</p>}
            </div>
            <div>
              <label className="label" htmlFor="title">Nama proyek <span className="text-muted">(opsional)</span></label>
              <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mis. Website Toko Online" />
            </div>
            <div>
              <label className="label" htmlFor="issue_date">Tanggal invoice</label>
              <input id="issue_date" type="date" className="input" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} required />
              {fe.issue_date && <p className="field-error">{fe.issue_date}</p>}
            </div>
            <div>
              <label className="label" htmlFor="due_date">Jatuh tempo</label>
              <input id="due_date" type="date" className="input" value={dueDate} min={issueDate} onChange={(e) => setDueDate(e.target.value)} required />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[0, 7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`badge ${issueDate && addDaysISO(issueDate, d) === dueDate ? "bg-yellow" : "bg-white"}`}
                    onClick={() => issueDate && setDueDate(addDaysISO(issueDate, d))}
                  >
                    {d === 0 ? "Hari itu" : `+${d} hari`}
                  </button>
                ))}
                {![0, 7, 14, 30].includes(dueDays) && (
                  <button type="button" className="badge bg-white" onClick={() => issueDate && setDueDate(addDaysISO(issueDate, dueDays))}>
                    +{dueDays} hari
                  </button>
                )}
              </div>
              {fe.due_date && <p className="field-error">{fe.due_date}</p>}
            </div>
            <div>
              <label className="label" htmlFor="currency">Mata uang</label>
              <select id="currency" className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Item */}
        <section className="card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">🛒 Item pekerjaan</h2>
            {services.length > 0 && (
              <button type="button" className="btn btn-sm btn-mint" onClick={() => setPickerOpen(true)}>
                <Package className="size-4" strokeWidth={3} /> Dari layanan
              </button>
            )}
          </div>
          {fe.items && <p className="field-error mb-2">{fe.items}</p>}
          <ol className="space-y-4">
            {items.map((it, idx) => (
              <li key={it.key} className="rounded-2xl border-[3px] border-ink bg-paper p-3 sm:p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="badge bg-yellow">#{idx + 1}</span>
                  <div className="flex gap-1.5">
                    <button type="button" className="btn btn-sm btn-icon" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="Naikkan item">
                      <ArrowUp className="size-4" strokeWidth={3} />
                    </button>
                    <button type="button" className="btn btn-sm btn-icon" onClick={() => move(idx, 1)} disabled={idx === items.length - 1} aria-label="Turunkan item">
                      <ArrowDown className="size-4" strokeWidth={3} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-icon"
                      onClick={() => setItems((p) => (p.length > 1 ? p.filter((x) => x.key !== it.key) : [toItemState()]))}
                      aria-label="Hapus item"
                    >
                      <Trash2 className="size-4" strokeWidth={3} />
                    </button>
                  </div>
                </div>
                <label className="sr-only" htmlFor={`desc-${it.key}`}>Deskripsi item {idx + 1}</label>
                <input
                  id={`desc-${it.key}`}
                  className="input font-bold"
                  value={it.description}
                  onChange={(e) => update(it.key, { description: e.target.value })}
                  placeholder="Mis. Desain & development landing page"
                />
                {fe[`items.${idx}.description`] && <p className="field-error">{fe[`items.${idx}.description`]}</p>}
                {it.showDetails ? (
                  <textarea
                    aria-label={`Detail item ${idx + 1}`}
                    className="input mt-2 text-sm"
                    rows={2}
                    value={it.details}
                    onChange={(e) => update(it.key, { details: e.target.value })}
                    placeholder="Rincian tambahan (opsional)"
                  />
                ) : (
                  <button type="button" className="mt-1.5 inline-flex items-center gap-1 text-sm font-extrabold text-muted hover:text-ink" onClick={() => update(it.key, { showDetails: true })}>
                    <ChevronDown className="size-4" strokeWidth={3} /> Tambah rincian
                  </button>
                )}
                <div className="mt-3 grid grid-cols-[1fr_1fr] gap-2 sm:grid-cols-[90px_110px_1fr_auto] sm:items-end">
                  <div>
                    <label className="label text-xs" htmlFor={`qty-${it.key}`}>Qty</label>
                    <input
                      id={`qty-${it.key}`}
                      className="input"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={it.quantity}
                      onChange={(e) => update(it.key, { quantity: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label text-xs" htmlFor={`unit-${it.key}`}>Satuan</label>
                    <input id={`unit-${it.key}`} className="input" value={it.unit} onChange={(e) => update(it.key, { unit: e.target.value })} placeholder="jam" />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="label text-xs" htmlFor={`price-${it.key}`}>Harga satuan ({currency})</label>
                    <input
                      id={`price-${it.key}`}
                      className="input"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={it.unit_price}
                      onChange={(e) => update(it.key, { unit_price: e.target.value })}
                      placeholder="0"
                    />
                  </div>
                  <div className="col-span-2 text-right sm:col-span-1 sm:min-w-32">
                    <span className="text-xs font-bold text-muted">Jumlah</span>
                    <p className="font-display text-lg font-bold">
                      {formatMoney(lineAmount({ quantity: num(it.quantity), unit_price: num(it.unit_price) }), currency)}
                    </p>
                  </div>
                </div>
                {(fe[`items.${idx}.quantity`] || fe[`items.${idx}.unit_price`]) && (
                  <p className="field-error">{fe[`items.${idx}.quantity`] || fe[`items.${idx}.unit_price`]}</p>
                )}
              </li>
            ))}
          </ol>
          <button type="button" className="btn mt-4 w-full border-dashed" onClick={() => setItems((p) => [...p, toItemState()])}>
            <Plus className="size-5" strokeWidth={3.5} /> Tambah item
          </button>
        </section>

        {/* Catatan */}
        <section className="card p-5">
          <h2 className="mb-3 text-xl font-bold">💬 Catatan & ketentuan</h2>
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="notes">Catatan untuk klien</label>
              <textarea id="notes" className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="terms">Syarat & ketentuan</label>
              <textarea id="terms" className="input" rows={3} value={terms} onChange={(e) => setTerms(e.target.value)} />
            </div>
          </div>
        </section>
      </div>

      {/* Ringkasan */}
      <aside className="lg:sticky lg:top-6 lg:h-fit">
        <section className="card card-lg bg-cream p-5">
          <h2 className="mb-3 text-xl font-bold">🧮 Ringkasan</h2>
          <div className="space-y-3">
            <div>
              <span className="label">Diskon</span>
              <div className="flex gap-2">
                <div className="flex shrink-0 overflow-hidden rounded-[13px] border-[3px] border-ink" role="group" aria-label="Jenis diskon">
                  {(["amount", "percent"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setDiscountType(t)}
                      aria-pressed={discountType === t}
                      className={`min-w-11 px-2.5 font-display font-semibold ${discountType === t ? "bg-yellow" : "bg-white"}`}
                    >
                      {t === "amount" ? currency : "%"}
                    </button>
                  ))}
                </div>
                <input
                  aria-label="Nilai diskon"
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                />
              </div>
              {fe.discount_value && <p className="field-error">{fe.discount_value}</p>}
            </div>
            <div>
              <label className="label" htmlFor="tax">Pajak (%)</label>
              <input id="tax" className="input" type="number" inputMode="decimal" min={0} max={100} step="any" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} placeholder="0" />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[0, 11, 12].map((t) => (
                  <button key={t} type="button" className={`badge ${num(taxRate) === t ? "bg-yellow" : "bg-white"}`} onClick={() => setTaxRate(t ? String(t) : "")}>
                    {t === 0 ? "Tanpa pajak" : `PPN ${t}%`}
                  </button>
                ))}
              </div>
              {fe.tax_rate && <p className="field-error">{fe.tax_rate}</p>}
            </div>
          </div>

          <dl className="mt-5 space-y-1.5 font-bold">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(totals.subtotal, currency)}</dd></div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-[#d6304d]"><dt>Diskon</dt><dd>− {formatMoney(totals.discount, currency)}</dd></div>
            )}
            {totals.tax > 0 && (
              <div className="flex justify-between"><dt>Pajak {num(taxRate)}%</dt><dd>{formatMoney(totals.tax, currency)}</dd></div>
            )}
            <div className="squiggle my-2" />
            <div className="flex items-baseline justify-between">
              <dt className="font-display text-lg">Total</dt>
              <dd className="font-display text-2xl">{formatMoney(totals.total, currency)}</dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-col gap-3">
            <SubmitButton pending={pending} className="btn-pink w-full text-lg" pendingText="Menyimpan...">
              {initial.id ? "Simpan perubahan" : "Simpan invoice"}
            </SubmitButton>
            <button type="submit" name="intent" value="send" className="btn btn-sky w-full" disabled={pending}>
              <Send className="size-5" strokeWidth={2.75} /> Simpan & kirim
            </button>
          </div>
        </section>
      </aside>

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Pilih layanan 📦">
        <ul className="space-y-2">
          {services.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => addService(s)} className="flex w-full items-center justify-between gap-3 rounded-2xl border-[3px] border-ink bg-white p-3 text-left hover:bg-yellow">
                <span className="min-w-0">
                  <span className="block font-display font-semibold">{s.name}</span>
                  {s.description && <span className="block truncate text-sm font-semibold text-muted">{s.description}</span>}
                </span>
                <span className="shrink-0 font-bold">{formatMoney(s.unit_price, currency)}{s.unit && <span className="text-muted">/{s.unit}</span>}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </form>
  );
}
