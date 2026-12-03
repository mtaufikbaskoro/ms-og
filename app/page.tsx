import { PasswordForm } from "./password-form";

export const instant = false;

export default function Home() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-zinc-950 px-6 py-16 text-zinc-100">
      <section className="w-full max-w-sm space-y-8">
        <header className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.24em] text-zinc-500">
            MS OG
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            Welcome back
          </h1>
          <p className="text-sm leading-6 text-zinc-400">
            Enter the password to continue to the website.
          </p>
        </header>
        <PasswordForm />
      </section>
    </main>
  );
}
