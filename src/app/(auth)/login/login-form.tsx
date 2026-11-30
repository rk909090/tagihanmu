"use client";

import { useActionForm } from "@/components/use-action-form";
import { login } from "@/app/actions/auth";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";

export function LoginForm({ next }: { next: string }) {
  const [state, onSubmit, pending] = useActionForm(login);
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" placeholder="kamu@email.com" />
        <FieldError state={state} name="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
        <FieldError state={state} name="password" />
      </div>
      <SubmitButton pending={pending} className="btn-yellow w-full text-lg" pendingText="Masuk...">
        Masuk 🚀
      </SubmitButton>
    </form>
  );
}
