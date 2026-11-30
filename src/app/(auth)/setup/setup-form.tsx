"use client";

import { useActionForm } from "@/components/use-action-form";
import { setupAccount } from "@/app/actions/auth";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";

export function SetupForm() {
  const [state, onSubmit, pending] = useActionForm(setupAccount);
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-4">
      <FormMessage state={state} />
      <div>
        <label className="label" htmlFor="name">Nama kamu</label>
        <input id="name" name="name" required autoComplete="name" className="input" placeholder="Mis. Andi Pratama" />
        <FieldError state={state} name="name" />
      </div>
      <div>
        <label className="label" htmlFor="business_name">Nama usaha / brand <span className="text-muted">(opsional)</span></label>
        <input id="business_name" name="business_name" className="input" placeholder="Mis. Studio Web Ceria" />
        <FieldError state={state} name="business_name" />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="kamu@email.com" />
        <FieldError state={state} name="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" />
        <p className="mt-1 text-sm font-semibold text-muted">Minimal 8 karakter.</p>
        <FieldError state={state} name="password" />
      </div>
      <SubmitButton pending={pending} className="btn-yellow w-full text-lg" pendingText="Menyiapkan...">
        Buat akun & mulai 🎈
      </SubmitButton>
    </form>
  );
}
