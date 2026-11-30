import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getInvoice, getSettings, listClientOptions, listServices } from "@/lib/data";
import { PageHeader } from "@/components/server-ui";
import { InvoiceForm } from "../../invoice-form";

export const metadata: Metadata = { title: "Edit Invoice" };

export default async function EditInvoicePage({ params }: PageProps<"/invoices/[id]/edit">) {
  const user = await requireUser();
  const id = Number((await params).id);
  const inv = Number.isInteger(id) ? await getInvoice(user.id, id) : null;
  if (!inv) notFound();
  const [settings, clients, services] = await Promise.all([getSettings(user.id), listClientOptions(user.id), listServices(user.id)]);

  return (
    <div>
      <PageHeader title={`Edit ${inv.number} ✏️`} back={{ href: `/invoices/${inv.id}`, label: inv.number }} />
      {inv.amount_paid > 0 && (
        <p className="mb-4 rounded-2xl border-[3px] border-ink bg-lavender-soft px-4 py-3 font-bold">
          ℹ️ Invoice ini sudah ada pembayaran. Total baru tidak boleh lebih kecil dari yang sudah dibayar.
        </p>
      )}
      <InvoiceForm
        clients={clients}
        services={services}
        numberPlaceholder={inv.number}
        dueDays={settings.default_due_days}
        initial={{
          id: inv.id,
          client_id: inv.client_id,
          number: inv.number,
          title: inv.title,
          issue_date: inv.issue_date,
          due_date: inv.due_date,
          currency: inv.currency,
          discount_type: inv.discount_type,
          discount_value: inv.discount_value,
          tax_rate: inv.tax_rate,
          notes: inv.notes ?? "",
          terms: inv.terms ?? "",
          items: inv.items,
        }}
      />
    </div>
  );
}
