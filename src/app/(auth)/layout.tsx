import Image from "next/image";
import { Logo } from "@/components/server-ui";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-dvh flex-col lg:flex-row">
      <section className="relative flex flex-col items-center justify-center overflow-hidden border-b-[3px] border-ink bg-sky px-6 pb-6 pt-safe lg:w-1/2 lg:border-b-0 lg:border-r-[3px] lg:py-10">
        <div className="mt-6 lg:absolute lg:left-8 lg:top-8 lg:mt-0">
          <Logo height={52} />
        </div>
        <Image
          src="/illustrations/login.png"
          alt="Maskot Tagi mengantar invoice dengan pesawat kertas"
          width={420}
          height={420}
          priority
          className="animate-floaty mt-2 w-44 sm:w-56 lg:w-[420px]"
        />
        <p className="hidden max-w-md text-center font-display text-2xl font-semibold lg:block">
          Bikin invoice, kirim ke klien, <span className="marker">uang masuk</span>. Semudah itu! ✨
        </p>
      </section>
      <section className="flex flex-1 items-start justify-center px-4 py-8 lg:items-center">
        <div className="w-full max-w-md">{children}</div>
      </section>
    </main>
  );
}
