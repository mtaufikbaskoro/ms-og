"use client";

import { useActionState } from "react";
import { checkPassword, type PasswordState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function PasswordForm() {
  const [state, formAction, pending] = useActionState<PasswordState, FormData>(checkPassword, null);

  return (
    <form action={formAction} className="w-full max-w-sm space-y-5">
      <div className="space-y-2">
        <label htmlFor="password" className="block text-sm font-medium text-zinc-200">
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
          className="h-12 rounded-lg border-zinc-700 bg-zinc-900 px-4 text-base text-white placeholder:text-zinc-500 focus-visible:border-zinc-400 focus-visible:ring-zinc-400/30"
        />
      </div>
      <Button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-lg bg-zinc-100 px-4 text-sm font-semibold text-zinc-950 hover:bg-white disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Checking…" : "Continue"}
      </Button>
      <AlertDialog open={state !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {state?.status === "success" ? "Password accepted" : "Unable to continue"}
            </AlertDialogTitle>
            <AlertDialogDescription>{state?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => window.location.reload()}>
              {state?.status === "success" ? "Continue" : "Try again"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
