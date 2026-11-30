"use client";

import Image from "next/image";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { STATUS_META, type DisplayStatus } from "@/lib/invoice-calc";
import type { ActionState } from "@/lib/action-state";

export type Illustration = "mascot" | "empty-invoices" | "empty-clients" | "paid" | "overdue" | "offline" | "login";

export function Mascot({
  name = "mascot",
  size = 160,
  className = "",
  priority = false,
  alt = "",
}: {
  name?: Illustration;
  size?: number;
  className?: string;
  priority?: boolean;
  alt?: string;
}) {
  return (
    <Image
      src={`/illustrations/${name}.png`}
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      className={`select-none pointer-events-none ${className}`}
      draggable={false}
    />
  );
}

export function StatusBadge({ status, className = "" }: { status: DisplayStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span className={`badge ${meta.className} ${className}`}>
      <span aria-hidden>{meta.emoji}</span>
      {meta.label}
    </span>
  );
}

export function SubmitButton({
  children,
  className = "btn-yellow",
  pendingText = "Menyimpan...",
  disabled,
  pending: pendingProp,
  name,
  value,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  disabled?: boolean;
  pending?: boolean;
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <button type="submit" name={name} value={value} className={`btn ${className}`} disabled={pending || disabled} aria-busy={pending}>
      {pending ? (
        <>
          <Loader2 className="size-5 animate-spin" strokeWidth={3} /> {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (state.error)
    return (
      <div role="alert" className="animate-pop rounded-2xl border-[3px] border-ink bg-pink-soft px-4 py-3 font-bold">
        😵 {state.error}
      </div>
    );
  if (state.ok && state.message)
    return (
      <div role="status" className="animate-pop rounded-2xl border-[3px] border-ink bg-mint-soft px-4 py-3 font-bold">
        {state.message}
      </div>
    );
  return null;
}

export function FieldError({ state, name }: { state: ActionState; name: string }) {
  const msg = state.fieldErrors?.[name];
  return msg ? <p className="field-error">{msg}</p> : null;
}
