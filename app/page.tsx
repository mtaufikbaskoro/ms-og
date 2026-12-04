import { PasswordForm } from "@/components/password-form";

export const instant = false;

export default function Home() {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#f7f8fa] px-6 py-16 text-slate-950">
      <div aria-hidden="true" className="absolute inset-y-0 right-0 hidden w-[38%] border-l border-slate-200/70 bg-white lg:block" />
      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_30px_100px_-50px_rgba(15,23,42,.35)] lg:grid-cols-[1fr_0.9fr]">
        <div className="flex min-h-[560px] flex-col justify-between bg-slate-950 p-10 text-white sm:p-14">
          <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-white text-sm font-bold text-slate-950">M</span><span className="text-sm font-semibold tracking-wide">MS / OG</span></div>
          <div className="max-w-sm space-y-5"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Private workspace</p><h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Your work,<br />in one place.</h1><p className="text-sm leading-6 text-slate-400">A focused home for your projects, activity, and the details that keep things moving.</p></div>
          <p className="text-xs text-slate-500">© 2026 MS OG · Private access</p>
        </div>
        <div className="flex flex-col justify-center px-8 py-12 sm:px-14"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Secure sign in</p><h2 className="mt-3 text-2xl font-semibold tracking-tight">Welcome back</h2><p className="mt-2 mb-8 text-sm leading-6 text-slate-500">Enter your password to unlock your dashboard.</p><PasswordForm /></div>
      </section>
    </main>
  );
}
