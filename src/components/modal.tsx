"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { X } from "lucide-react";
import type { ActionState } from "@/lib/action-state";

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-0 mt-auto max-h-none w-full max-w-none overflow-visible bg-transparent p-0 backdrop:bg-[rgba(31,26,46,0.45)] sm:m-auto sm:max-w-lg"
    >
      {open && (
        <div className="card card-lg max-h-[88dvh] overflow-y-auto rounded-b-none p-5 pb-safe animate-[slide-up_0.25s_ease-out] sm:rounded-b-[22px] sm:p-6 sm:animate-pop">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="text-2xl font-bold">{title}</h2>
            <button type="button" onClick={onClose} className="btn btn-sm btn-icon" aria-label="Tutup">
              <X className="size-5" strokeWidth={3} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** Tombol dengan konfirmasi modal yang menjalankan server action. */
export function ConfirmAction({
  action,
  title,
  description,
  confirmLabel = "Ya, lanjut",
  buttonClassName = "btn",
  confirmClassName = "btn-danger",
  children,
  image = "/illustrations/overdue.png",
}: {
  action: () => Promise<ActionState | void>;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  buttonClassName?: string;
  confirmClassName?: string;
  children: ReactNode;
  image?: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className={buttonClassName} onClick={() => { setError(null); setOpen(true); }}>
        {children}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" width={84} height={84} className="shrink-0" />
          <div className="font-semibold">{description}</div>
        </div>
        {error && <p className="mt-4 rounded-xl border-[3px] border-ink bg-pink-soft px-3 py-2 font-bold">😵 {error}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" className="btn" onClick={() => setOpen(false)} disabled={pending}>
            Batal
          </button>
          <button
            type="button"
            className={`btn ${confirmClassName}`}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await action();
                if (res && res.error) setError(res.error);
                else setOpen(false);
              })
            }
          >
            {pending ? "Sebentar..." : confirmLabel}
          </button>
        </div>
      </Modal>
    </>
  );
}
