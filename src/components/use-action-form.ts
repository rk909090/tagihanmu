"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { type ActionState, initialState } from "@/lib/action-state";

/**
 * Menjalankan server action dari form TANPA reset otomatis React 19,
 * sehingga isian tidak hilang saat validasi gagal.
 * Tombol submit yang diklik (name/value) ikut terkirim.
 */
export function useActionForm(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    let fd: FormData;
    try {
      fd = new FormData(e.currentTarget, submitter);
    } catch {
      fd = new FormData(e.currentTarget);
      if (submitter?.name) fd.set(submitter.name, submitter.value);
    }
    startTransition(() => dispatch(fd));
  };
  return [state, onSubmit, pending] as const;
}
