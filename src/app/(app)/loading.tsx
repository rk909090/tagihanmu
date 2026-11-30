import Image from "next/image";

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3" role="status" aria-live="polite">
      <Image src="/illustrations/mascot.png" alt="" width={110} height={110} className="animate-wiggle" />
      <p className="font-display text-lg font-semibold">Sebentar, Tagi lagi ambil datanya...</p>
    </div>
  );
}
