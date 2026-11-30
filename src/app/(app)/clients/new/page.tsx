import type { Metadata } from "next";
import { PageHeader } from "@/components/server-ui";
import { ClientForm } from "../client-form";

export const metadata: Metadata = { title: "Klien Baru" };

export default async function NewClientPage({ searchParams }: PageProps<"/clients/new">) {
  const sp = await searchParams;
  const returnTo = sp.return === "invoice" ? "invoice" : undefined;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Klien baru ✨"
        back={returnTo ? { href: "/invoices/new", label: "Kembali ke invoice" } : { href: "/clients", label: "Klien" }}
      />
      <ClientForm returnTo={returnTo} />
    </div>
  );
}
