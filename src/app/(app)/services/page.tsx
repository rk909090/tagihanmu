import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getSettings, listServices } from "@/lib/data";
import { PageHeader } from "@/components/server-ui";
import { ServicesManager } from "./services-manager";

export const metadata: Metadata = { title: "Layanan" };

export default async function ServicesPage() {
  const user = await requireUser();
  const [services, settings] = await Promise.all([listServices(user.id), getSettings(user.id)]);
  return (
    <div>
      <PageHeader
        title="Layanan"
        subtitle="Simpan jasa yang sering kamu tagih, lalu tambahkan ke invoice sekali klik ⚡"
      />
      <ServicesManager services={services} currency={settings.default_currency} />
    </div>
  );
}
