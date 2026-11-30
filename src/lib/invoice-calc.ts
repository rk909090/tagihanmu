// Perhitungan total invoice. Dipakai di form (live preview) DAN di server (sumber kebenaran).

export type CalcItem = { quantity: number; unit_price: number };
export type CalcInput = {
  items: CalcItem[];
  discount_type: "percent" | "amount";
  discount_value: number;
  tax_rate: number;
};

export function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function lineAmount(item: CalcItem) {
  return round2((Number(item.quantity) || 0) * (Number(item.unit_price) || 0));
}

export function calcTotals(input: CalcInput) {
  const subtotal = round2(input.items.reduce((s, it) => s + lineAmount(it), 0));
  const dv = Math.max(0, Number(input.discount_value) || 0);
  let discount = input.discount_type === "percent" ? round2((subtotal * Math.min(dv, 100)) / 100) : round2(dv);
  discount = Math.min(discount, subtotal);
  const taxable = round2(subtotal - discount);
  const tax = round2((taxable * Math.max(0, Number(input.tax_rate) || 0)) / 100);
  const total = round2(taxable + tax);
  return { subtotal, discount, tax, total };
}

export type InvoiceStatus = "draft" | "sent" | "partial" | "paid" | "cancelled";
export type DisplayStatus = InvoiceStatus | "overdue";

/** Status tampilan: invoice terkirim/sebagian yang lewat jatuh tempo dianggap "overdue". */
export function displayStatus(status: InvoiceStatus, dueDate: string, today: string): DisplayStatus {
  if ((status === "sent" || status === "partial") && dueDate.slice(0, 10) < today) return "overdue";
  return status;
}

export const STATUS_META: Record<DisplayStatus, { label: string; className: string; emoji: string }> = {
  draft: { label: "Draft", className: "bg-[var(--c-cream)]", emoji: "✏️" },
  sent: { label: "Terkirim", className: "bg-[var(--c-sky)]", emoji: "📨" },
  partial: { label: "Dibayar Sebagian", className: "bg-[var(--c-lavender)]", emoji: "🌗" },
  paid: { label: "Lunas", className: "bg-[var(--c-mint)]", emoji: "🎉" },
  overdue: { label: "Terlambat", className: "bg-[var(--c-pink)]", emoji: "⏰" },
  cancelled: { label: "Dibatalkan", className: "bg-[var(--c-gray)]", emoji: "🚫" },
};
