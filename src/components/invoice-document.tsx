import type { InvoiceFull, Settings } from "@/lib/data";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import type { DisplayStatus } from "@/lib/invoice-calc";
import { lastPaymentDate } from "@/lib/invoice-messages";

const STAMP: Partial<Record<DisplayStatus, { text: string; color: string }>> = {
  paid: { text: "LUNAS", color: "#10b981" },
  overdue: { text: "LEWAT JATUH TEMPO", color: "#e11d48" },
  cancelled: { text: "DIBATALKAN", color: "#6b6480" },
  partial: { text: "DIBAYAR SEBAGIAN", color: "#7c3aed" },
};

export function InvoiceDocument({
  invoice: inv,
  settings: s,
  status,
}: {
  invoice: InvoiceFull;
  settings: Settings;
  status: DisplayStatus;
}) {
  const remaining = inv.total - inv.amount_paid;
  const stamp = STAMP[status];
  const lastPaid = lastPaymentDate(inv.payments);
  const logoSrc = s.has_logo ? `/logo/${s.user_id}?v=${encodeURIComponent(s.logo_updated_at ?? "")}` : null;

  return (
    <article className="invoice-paper relative overflow-hidden text-[15px]" aria-label={`Invoice ${inv.number}`}>
      {/* Pita atas */}
      <div className="h-3 border-b-[3px] border-ink bg-[repeating-linear-gradient(90deg,var(--c-yellow)_0_28px,var(--c-pink)_28px_56px,var(--c-mint)_56px_84px,var(--c-sky)_84px_112px)]" />

      <div className="invoice-body p-5 sm:p-9">
        {/* Kop */}
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            {logoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoSrc} alt={s.business_name || "Logo"} className="mb-3 max-h-16 max-w-[200px] object-contain" />
            ) : null}
            <p className="font-display text-xl font-bold">{s.business_name || "Nama Usaha"}</p>
            <div className="mt-1 space-y-0.5 text-sm font-semibold text-muted">
              {s.business_address && <p className="whitespace-pre-line">{s.business_address}</p>}
              {s.business_email && <p>{s.business_email}</p>}
              {s.business_phone && <p>{s.business_phone}</p>}
              {s.business_website && <p>{s.business_website}</p>}
              {s.tax_id && <p>NPWP: {s.tax_id}</p>}
            </div>
          </div>
          <div className="sm:text-right">
            <h2 className="font-display text-4xl font-bold tracking-wide sm:text-5xl">INVOICE</h2>
            <p className="mt-1 inline-block rounded-lg border-[2.5px] border-ink bg-yellow px-2.5 py-0.5 font-display text-lg font-semibold">
              {inv.number}
            </p>
          </div>
        </header>

        {/* Info */}
        <section className="mt-7 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border-[2.5px] border-ink bg-cream p-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Ditagihkan kepada</p>
            <p className="mt-1 font-display text-lg font-semibold">{inv.client.company || inv.client.name}</p>
            {inv.client.company && <p className="font-semibold">{inv.client.name}</p>}
            <div className="mt-1 space-y-0.5 text-sm font-semibold text-muted">
              {inv.client.address && <p className="whitespace-pre-line">{inv.client.address}</p>}
              {inv.client.email && <p>{inv.client.email}</p>}
              {inv.client.phone && <p>{inv.client.phone}</p>}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 self-start text-sm sm:text-right">
            {inv.title && (
              <>
                <dt className="font-bold text-muted">Proyek</dt>
                <dd className="font-bold">{inv.title}</dd>
              </>
            )}
            <dt className="font-bold text-muted">Tanggal</dt>
            <dd className="font-bold">{formatDate(inv.issue_date, true)}</dd>
            <dt className="font-bold text-muted">Jatuh tempo</dt>
            <dd className="font-bold">{formatDate(inv.due_date, true)}</dd>
            <dt className="font-bold text-muted">Mata uang</dt>
            <dd className="font-bold">{inv.currency}</dd>
          </dl>
        </section>

        {/* Item */}
        <section className="mt-7">
          <div className="hidden grid-cols-[1fr_80px_150px_150px] gap-3 rounded-xl border-[2.5px] border-ink bg-ink px-4 py-2 text-sm font-extrabold text-white sm:grid">
            <span>Deskripsi</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Harga</span>
            <span className="text-right">Jumlah</span>
          </div>
          <ul className="divide-y-2 divide-dashed divide-ink/30">
            {inv.items.map((it) => (
              <li key={it.id} className="grid gap-1 px-1 py-3 sm:grid-cols-[1fr_80px_150px_150px] sm:gap-3 sm:px-4">
                <div>
                  <p className="font-bold">{it.description}</p>
                  {it.details && <p className="whitespace-pre-line text-sm font-semibold text-muted">{it.details}</p>}
                </div>
                <p className="text-sm font-semibold text-muted sm:text-right sm:text-[15px] sm:text-ink">
                  <span className="sm:hidden">
                    {formatNumber(it.quantity)} {it.unit} × {formatMoney(it.unit_price, inv.currency)}
                  </span>
                  <span className="hidden sm:inline">
                    {formatNumber(it.quantity)}
                    {it.unit && <span className="block text-xs text-muted">{it.unit}</span>}
                  </span>
                </p>
                <p className="hidden text-right sm:block">{formatMoney(it.unit_price, inv.currency)}</p>
                <p className="font-bold sm:text-right">{formatMoney(it.amount, inv.currency)}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Total */}
        <section className="mt-4 flex flex-col-reverse items-center gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-h-12 flex-1 items-center justify-center">
            {stamp && (
              <div
                className="pointer-events-none rotate-[-10deg] rounded-xl border-[4px] px-3 py-1 font-display text-2xl font-bold tracking-widest opacity-85 sm:text-3xl"
                style={{ color: stamp.color, borderColor: stamp.color }}
                aria-hidden
              >
                {stamp.text}
              </div>
            )}
          </div>
          <dl className="w-full max-w-sm space-y-1.5 rounded-2xl border-[3px] border-ink bg-paper p-4 font-semibold">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(inv.subtotal, inv.currency)}</dd></div>
            {inv.discount_amount > 0 && (
              <div className="flex justify-between">
                <dt>Diskon{inv.discount_type === "percent" ? ` ${formatNumber(inv.discount_value)}%` : ""}</dt>
                <dd>− {formatMoney(inv.discount_amount, inv.currency)}</dd>
              </div>
            )}
            {inv.tax_amount > 0 && (
              <div className="flex justify-between"><dt>Pajak {formatNumber(inv.tax_rate)}%</dt><dd>{formatMoney(inv.tax_amount, inv.currency)}</dd></div>
            )}
            <div className="flex items-baseline justify-between border-t-[2.5px] border-ink pt-2">
              <dt className="font-display text-lg font-bold">Total</dt>
              <dd className="font-display text-xl font-bold">{formatMoney(inv.total, inv.currency)}</dd>
            </div>
            {inv.amount_paid > 0 && (
              <>
                <div className="flex justify-between text-[#059669]"><dt>Sudah dibayar</dt><dd>− {formatMoney(inv.amount_paid, inv.currency)}</dd></div>
                {status === "paid" ? (
                  <div className="flex items-baseline justify-between rounded-xl bg-mint px-2 py-1">
                    <dt className="font-display font-bold">Status</dt>
                    <dd className="font-display text-lg font-bold">LUNAS ✅</dd>
                  </div>
                ) : (
                  <div className="flex items-baseline justify-between rounded-xl bg-yellow px-2 py-1">
                    <dt className="font-display font-bold">Sisa tagihan</dt>
                    <dd className="font-display text-lg font-bold">{formatMoney(remaining, inv.currency)}</dd>
                  </div>
                )}
              </>
            )}
          </dl>
        </section>

        {/* Riwayat pembayaran: membuat dokumen ini sekaligus berfungsi sebagai bukti bayar */}
        {inv.payments.length > 0 && (
          <section className="mt-7 rounded-2xl border-[2.5px] border-ink bg-mint-soft p-4" aria-label="Riwayat pembayaran">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display font-bold">✅ Riwayat pembayaran</p>
              {status === "paid" && lastPaid && (
                <p className="text-sm font-bold text-[#059669]">Lunas pada {formatDate(lastPaid, true)}</p>
              )}
            </div>
            <ul className="mt-2 divide-y-2 divide-dashed divide-ink/20 text-sm">
              {inv.payments.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="font-bold">{formatDate(p.paid_on, true)}</p>
                    {(p.method || p.note) && (
                      <p className="font-semibold text-muted">{[p.method, p.note].filter(Boolean).join(" · ")}</p>
                    )}
                  </div>
                  <p className="shrink-0 font-bold">{formatMoney(p.amount, inv.currency)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Pembayaran & catatan */}
        <section className="mt-7 grid gap-4 sm:grid-cols-2">
          {s.payment_info && status !== "paid" && (
            <div className="rounded-2xl border-[2.5px] border-ink bg-mint-soft p-4">
              <p className="font-display font-bold">💳 Cara pembayaran</p>
              <p className="mt-1 whitespace-pre-line text-sm font-semibold">{s.payment_info}</p>
            </div>
          )}
          {inv.notes && (
            <div className="rounded-2xl border-[2.5px] border-ink bg-sky-soft p-4">
              <p className="font-display font-bold">💬 Catatan</p>
              <p className="mt-1 whitespace-pre-line text-sm font-semibold">{inv.notes}</p>
            </div>
          )}
        </section>
        {inv.terms && (
          <section className="mt-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Syarat & ketentuan</p>
            <p className="mt-1 whitespace-pre-line text-sm font-semibold text-muted">{inv.terms}</p>
          </section>
        )}
      </div>

    </article>
  );
}
