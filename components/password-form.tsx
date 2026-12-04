"use client";

import { useActionState } from "react";
import { checkPassword, type PasswordState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PasswordForm() {
  const [state, formAction, pending] = useActionState<PasswordState, FormData>(checkPassword, null);

  return (
    <form action={formAction} className="w-full max-w-sm space-y-5">
      <div className="space-y-2">
        <label htmlFor="password" className="block text-sm font-medium text-slate-700">
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          aria-invalid={state?.status === "error"}
          className="h-11 rounded-xl border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-slate-400 focus-visible:ring-slate-400/30"
        />
      </div>
      <Button
        type="submit"
        disabled={pending}
        className="h-11 w-full rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Checking…" : "Continue"}
      </Button>
      {state && <p role="status" aria-live="polite" className={`text-sm ${state.status === "error" ? "text-red-600" : "text-emerald-700"}`}>{state.message}</p>}
    </form>
  );
}
