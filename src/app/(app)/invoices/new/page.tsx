import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getSettings, listClientOptions, listServices } from "@/lib/data";
import { addDaysISO, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/server-ui";
import { InvoiceForm } from "../invoice-form";

export const metadata: Metadata = { title: "Invoice Baru" };

export default async function NewInvoicePage({ searchParams }: PageProps<"/invoices/new">) {
  const user = await requireUser();
  const [settings, clients, services] = await Promise.all([getSettings(user.id), listClientOptions(user.id), listServices(user.id)]);
  const sp = await searchParams;
  const pre = Number(sp.client);
  const today = todayISO(settings.timezone);
  const preview = `${settings.invoice_prefix}-${today.slice(0, 4)}-${String(settings.next_number).padStart(4, "0")}`;

  return (
    <div>
      <PageHeader title="Invoice baru ✨" subtitle="Isi, cek totalnya, simpan. Gampang!" back={{ href: "/invoices", label: "Invoice" }} />
      <InvoiceForm
        clients={clients}
        services={services}
        numberPlaceholder={`Otomatis: ${preview}`}
        dueDays={settings.default_due_days}
        initial={{
          client_id: clients.some((c) => c.id === pre) ? pre : clients.length === 1 ? clients[0].id : "",
          number: "",
          title: "",
          issue_date: today,
          due_date: addDaysISO(today, settings.default_due_days),
          currency: settings.default_currency,
          discount_type: "amount",
          discount_value: 0,
          tax_rate: settings.default_tax_rate,
          notes: settings.default_notes ?? "",
          terms: settings.default_terms ?? "",
          items: [],
        }}
      />
    </div>
  );
}
