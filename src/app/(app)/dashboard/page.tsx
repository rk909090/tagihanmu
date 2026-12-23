import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AlarmClock, CircleCheck, FilePen, Hourglass, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { type CurrencyAmount, getDashboard, getSettings } from "@/lib/data";
import { formatMoney, monthLabel, todayISO } from "@/lib/format";
import { StatCard } from "@/components/server-ui";
import { InvoiceList } from "@/components/invoice-list";

export const metadata: Metadata = { title: "Beranda" };

function Amounts({ list, fallbackCurrency }: { list: CurrencyAmount[]; fallbackCurrency: string }) {
  if (list.length === 0) return <p className="font-display text-2xl font-bold sm:text-[1.7rem]">{formatMoney(0, fallbackCurrency)}</p>;
  return (
    <div>
      <p className="font-display text-2xl font-bold leading-tight sm:text-[1.7rem]">{formatMoney(list[0].amount, list[0].currency)}</p>
      {list.slice(1).map((x) => (
        <p key={x.currency} className="font-display text-sm font-semibold">+ {formatMoney(x.amount, x.currency)}</p>
      ))}
    </div>
  );
}

function lastSixMonths(today: string) {
  const [y, m] = today.split("-").map(Number);
  const out: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

function greeting(tz: string) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(new Date()));
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  const today = todayISO(settings.timezone);
  const d = await getDashboard(user.id, today);
  const sp = await searchParams;
  const cur = settings.default_currency;

  const months = lastSixMonths(today);
  const series = months.map((ym) => ({
    ym,
    amount: d.monthly.filter((r) => r.ym === ym && r.currency === cur).reduce((s, r) => s + r.amount, 0),
  }));
  const max = Math.max(...series.map((s) => s.amount), 1);
  const otherCurrencyIncome = d.monthly.some((r) => r.currency !== cur);
  const overdueCount = d.overdue.reduce((s, x) => s + x.count, 0);
  const firstName = user.name.split(" ")[0];

  const onboarding = [
    { done: Boolean(settings.payment_info), label: "Isi info pembayaran (rekening) di Pengaturan", href: "/settings" },
    { done: d.clientCount > 0, label: "Tambahkan klien pertama", href: "/clients/new" },
    { done: d.invoiceCount > 0, label: "Buat invoice pertama", href: "/invoices/new" },
  ];
  const showOnboarding = onboarding.some((o) => !o.done);

  return (
    <div className="space-y-6">
      {/* Sapaan */}
      <section className="card card-lg relative overflow-hidden bg-yellow p-5 sm:p-7">
        <div className="relative z-10 max-w-[62%] sm:max-w-[70%]">
          <p className="font-display text-lg font-semibold">{greeting(settings.timezone)},</p>
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{firstName}! 👋</h1>
          <p className="mt-2 font-bold">
            {sp.welcome
              ? "Selamat datang di Tagihanmu! Yuk mulai dari langkah kecil di bawah."
              : overdueCount > 0
                ? `Ada ${overdueCount} invoice yang telat dibayar. Saatnya colek klien dengan sopan 😉`
                : "Semua aman terkendali. Mau nagih siapa hari ini?"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/invoices/new" className="btn btn-pink">
              <Plus className="size-5" strokeWidth={3.5} /> Buat invoice
            </Link>
            {overdueCount > 0 && (
              <Link href="/reminders" className="btn">
                <AlarmClock className="size-5" strokeWidth={2.75} /> Ingatkan
              </Link>
            )}
          </div>
        </div>
        <Image
          src={overdueCount > 0 ? "/illustrations/overdue.png" : "/illustrations/mascot.png"}
          alt=""
          width={220}
          height={220}
          priority
          className="animate-floaty absolute -bottom-3 -right-4 w-36 sm:right-4 sm:w-52"
        />
      </section>

      {showOnboarding && (
        <section className="card p-5">
          <h2 className="text-xl font-bold">🗺️ Langkah awal</h2>
          <ul className="mt-3 space-y-2">
            {onboarding.map((o) => (
              <li key={o.label}>
                <Link href={o.href} className="flex items-center gap-3 rounded-xl px-2 py-1.5 font-bold hover:bg-cream">
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full border-[2.5px] border-ink ${o.done ? "bg-mint" : "bg-white"}`}>
                    {o.done ? "✓" : ""}
                  </span>
                  <span className={o.done ? "text-muted line-through" : ""}>{o.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Statistik */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Belum dibayar" color="var(--c-sky-soft)" icon={<Hourglass className="size-5" strokeWidth={2.75} />} href="/invoices?status=unpaid">
          <Amounts list={d.outstanding} fallbackCurrency={cur} />
          <p className="text-xs font-bold text-muted">{d.outstanding.reduce((s, x) => s + x.count, 0)} invoice</p>
        </StatCard>
        <StatCard label="Telat bayar" color="var(--c-pink-soft)" icon={<AlarmClock className="size-5" strokeWidth={2.75} />} href="/invoices?status=overdue">
          <Amounts list={d.overdue} fallbackCurrency={cur} />
          <p className="text-xs font-bold text-muted">{overdueCount} invoice</p>
        </StatCard>
        <StatCard label="Masuk bulan ini" color="var(--c-mint-soft)" icon={<CircleCheck className="size-5" strokeWidth={2.75} />} href="/invoices?status=paid">
          <Amounts list={d.paidThisMonth} fallbackCurrency={cur} />
          <p className="text-xs font-bold text-muted">dari pembayaran tercatat</p>
        </StatCard>
        <StatCard label="Draft" color="var(--c-lavender-soft)" icon={<FilePen className="size-5" strokeWidth={2.75} />} href="/invoices?status=draft">
          <p className="font-display text-2xl font-bold sm:text-[1.7rem]">{d.draftCount}</p>
          <p className="text-xs font-bold text-muted">belum dikirim</p>
        </StatCard>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Grafik pemasukan */}
        <section className="card p-5 lg:col-span-2">
          <h2 className="text-xl font-bold">📈 Pemasukan 6 bulan</h2>
          <p className="text-xs font-bold text-muted">
            Dalam {cur}, berdasarkan tanggal pembayaran{otherCurrencyIncome ? " (mata uang lain tidak ikut dihitung)" : ""}.
          </p>
          <div className="mt-4 flex h-48 items-end gap-2 sm:gap-3" role="img" aria-label="Grafik pemasukan per bulan">
            {series.map((s, i) => {
              const h = Math.max((s.amount / max) * 100, s.amount > 0 ? 6 : 2);
              const colors = ["var(--c-sky)", "var(--c-pink)", "var(--c-mint)", "var(--c-lavender)", "var(--c-orange)", "var(--c-yellow)"];
              return (
                <div key={s.ym} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[10px] font-extrabold opacity-0 transition-opacity group-hover:opacity-100 sm:text-xs">
                    {s.amount > 0 ? formatMoney(s.amount, cur).replace(/\s/g, "") : ""}
                  </span>
                  <div
                    className="w-full rounded-t-xl border-[3px] border-b-0 border-ink transition-all"
                    style={{ height: `${h}%`, background: colors[i % colors.length] }}
                    title={`${monthLabel(s.ym)}: ${formatMoney(s.amount, cur)}`}
                  />
                  <span className="text-xs font-extrabold">{monthLabel(s.ym).split(" ")[0]}</span>
                </div>
              );
            })}
          </div>
          <div className="h-[3px] rounded bg-ink" />
        </section>

        {/* Jatuh tempo terdekat */}
        <section className="lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold">⏳ Menunggu pembayaran</h2>
            <Link href="/invoices?status=unpaid" className="text-sm font-extrabold underline decoration-[3px] underline-offset-4">
              Lihat semua
            </Link>
          </div>
          {d.upcoming.length ? (
            <InvoiceList rows={d.upcoming} today={today} compact />
          ) : (
            <div className="card flex items-center gap-4 p-5">
              <Image src="/illustrations/paid.png" alt="" width={90} height={90} />
              <p className="font-bold">Tidak ada tagihan yang menggantung. Mantap! 🎉</p>
            </div>
          )}
        </section>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold">🧾 Invoice terbaru</h2>
          <Link href="/invoices" className="text-sm font-extrabold underline decoration-[3px] underline-offset-4">
            Semua invoice
          </Link>
        </div>
        {d.recent.length ? (
          <InvoiceList rows={d.recent} today={today} />
        ) : (
          <div className="card flex flex-col items-center gap-2 p-6 text-center">
            <Image src="/illustrations/empty-invoices.png" alt="" width={150} height={150} className="animate-floaty" />
            <p className="font-bold">Belum ada invoice. Yuk bikin yang pertama!</p>
            <Link href="/invoices/new" className="btn btn-yellow mt-2">
              <Plus className="size-5" strokeWidth={3.5} /> Invoice pertama
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
