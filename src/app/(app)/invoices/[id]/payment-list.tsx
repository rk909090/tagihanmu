"use client";

import { Trash2 } from "lucide-react";
import { deletePayment } from "@/app/actions/invoices";
import type { Payment } from "@/lib/data";
import { formatDate, formatMoney } from "@/lib/format";
import { ConfirmAction } from "@/components/modal";

export function PaymentList({ invoiceId, payments, currency }: { invoiceId: number; payments: Payment[]; currency: string }) {
  if (!payments.length) return <p className="mt-3 text-sm font-semibold text-muted">Belum ada pembayaran tercatat.</p>;
  return (
    <ul className="mt-3 space-y-2">
      {payments.map((p) => (
        <li key={p.id} className="flex items-center gap-3 rounded-2xl border-[2.5px] border-ink bg-mint-soft px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="font-display font-semibold">{formatMoney(p.amount, currency)}</p>
            <p className="truncate text-xs font-bold text-muted">
              {formatDate(p.paid_on)}
              {p.method && ` · ${p.method}`}
              {p.note && ` · ${p.note}`}
            </p>
          </div>
          <ConfirmAction
            action={deletePayment.bind(null, invoiceId, p.id)}
            title="Hapus pembayaran?"
            description={<>Pembayaran {formatMoney(p.amount, currency)} tanggal {formatDate(p.paid_on)} akan dihapus dan status invoice dihitung ulang.</>}
            confirmLabel="Hapus"
            buttonClassName="btn btn-sm btn-icon bg-white"
          >
            <Trash2 className="size-4" strokeWidth={3} aria-label="Hapus pembayaran" />
          </ConfirmAction>
        </li>
      ))}
    </ul>
  );
}
