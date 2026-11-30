import Link from "next/link";
import type { InvoiceRow } from "@/lib/data";
import { daysBetween, formatDate, formatMoney } from "@/lib/format";
import { displayStatus } from "@/lib/invoice-calc";
import { StatusBadge } from "./ui";

function dueText(row: InvoiceRow, today: string) {
  if (row.status === "paid") return "Lunas";
  if (row.status === "cancelled") return "Dibatalkan";
  if (row.status === "draft") return `Dibuat ${formatDate(row.issue_date)}`;
  const d = daysBetween(today, row.due_date);
  if (d < 0) return `Telat ${-d} hari`;
  if (d === 0) return "Jatuh tempo hari ini";
  return `Jatuh tempo ${d} hari lagi`;
}

export function InvoiceList({ rows, today, compact = false }: { rows: InvoiceRow[]; today: string; compact?: boolean }) {
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => {
        const st = displayStatus(r.status, r.due_date, today);
        const remaining = r.total - r.amount_paid;
        return (
          <li key={r.id} className="animate-pop" style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}>
            <Link
              href={`/invoices/${r.id}`}
              className="card flex items-center gap-3 p-3 transition-transform hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--c-ink)] sm:p-4"
            >
              <div
                className={`hidden size-12 shrink-0 place-items-center rounded-2xl border-[3px] border-ink font-display text-lg font-bold sm:grid ${
                  st === "paid" ? "bg-mint" : st === "overdue" ? "bg-pink" : st === "draft" ? "bg-cream" : "bg-sky"
                }`}
                aria-hidden
              >
                {(r.client_company || r.client_name).charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display font-semibold">{r.number}</span>
                  {!compact && <StatusBadge status={st} className="text-[0.7rem]" />}
                </div>
                <p className="truncate text-sm font-bold">{r.client_company || r.client_name}</p>
                <p className={`truncate text-xs font-semibold ${st === "overdue" ? "text-[#d6304d]" : "text-muted"}`}>
                  {r.title ? `${r.title} · ` : ""}
                  {dueText(r, today)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-display text-base font-bold sm:text-lg">{formatMoney(r.total, r.currency)}</p>
                {r.status === "partial" && (
                  <p className="text-xs font-bold text-muted">sisa {formatMoney(remaining, r.currency)}</p>
                )}
                {compact && <StatusBadge status={st} className="mt-1 text-[0.7rem]" />}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
