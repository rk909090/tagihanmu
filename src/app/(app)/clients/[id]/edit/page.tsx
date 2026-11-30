import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getClient } from "@/lib/data";
import { PageHeader } from "@/components/server-ui";
import { ClientForm } from "../../client-form";

export const metadata: Metadata = { title: "Edit Klien" };

export default async function EditClientPage({ params }: PageProps<"/clients/[id]/edit">) {
  const user = await requireUser();
  const id = Number((await params).id);
  const client = Number.isInteger(id) ? await getClient(user.id, id) : null;
  if (!client) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Edit klien ✏️" back={{ href: `/clients/${client.id}`, label: client.company || client.name }} />
      <ClientForm client={client} />
    </div>
  );
}
