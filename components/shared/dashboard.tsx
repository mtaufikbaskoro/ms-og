import { signOut } from "@/app/actions";
import type { DashboardOverview } from "@/app/dashboard/actions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";

function Mark({ children }: { children: React.ReactNode }) {
  return <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-950 text-xs font-bold text-white">{children}</span>;
}

export function Dashboard({ data }: { data: DashboardOverview }) {
  const { summary } = data;
  const cards = [
    { label: "Active plans", value: summary.activePlans, note: `${summary.draftPlans} in draft`, symbol: "▦" },
    { label: "Work items completed", value: summary.completedItems, note: `of ${summary.totalItems} planned items`, symbol: "✓" },
    { label: "Upcoming schedule", value: summary.upcomingSlots, note: "Scheduled in the next 7 days", symbol: "◷" },
    { label: "Active team members", value: summary.activeEmployees, note: `${summary.inactiveEmployees} inactive`, symbol: "◎" },
  ];

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
        <DashboardSidebar active="overview" />

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3 lg:hidden"><Mark>M</Mark><span className="text-sm font-bold">MS / OG</span></div>
          <p className="hidden text-xs text-slate-400 sm:block">Workspace <span className="mx-2">/</span> <span className="font-medium text-slate-700">Overview</span></p>
          <div className="ml-auto flex items-center gap-4"><span className="hidden text-xs text-slate-500 sm:block">{data.dateLabel}</span><form action={signOut}><button className="text-xs font-medium text-slate-500 hover:text-slate-900" type="submit">Sign out</button></form></div>
        </header>

        <main id="overview" className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{data.dateLabel}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">{data.greeting} <span aria-hidden="true">✳</span></h1><p className="mt-2 text-sm text-slate-500">Here’s the maintenance plan status across your workspace.</p></div><a href="/dashboard/plan-approval" className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800">Open plan review</a></div>

          <section aria-label="Workspace summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((item) => <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-xs font-medium text-slate-500">{item.label}</p><span className="grid size-8 place-items-center rounded-lg bg-slate-50 text-sm text-slate-500">{item.symbol}</span></div><p className="mt-5 text-3xl font-semibold tracking-tight">{item.value}</p><p className="mt-1 text-[11px] text-slate-400">{item.note}</p></article>)}
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
            <section id="projects" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6"><div><h2 className="text-sm font-semibold">Recent plans</h2><p className="mt-1 text-xs text-slate-400">Latest maintenance weeks and their progress</p></div><a href="/dashboard/plan-approval" className="text-xs font-medium text-slate-500 hover:text-slate-900">View all →</a></div>
              {data.plans.length ? <div className="divide-y divide-slate-100">{data.plans.map((plan) => <article key={plan.id} className="px-5 py-5 sm:px-6"><div className="flex items-center gap-3"><span className={`grid size-10 place-items-center rounded-xl text-xs font-semibold ${plan.color}`}>{plan.initials}</span><div className="min-w-0 flex-1"><h3 className="truncate text-xs font-semibold">{plan.name}</h3><p className="mt-1 truncate text-[11px] text-slate-400">{plan.detail}</p></div><span className={`hidden rounded-full px-2.5 py-1 text-[10px] font-medium sm:inline-flex ${plan.tone}`}>{plan.status}</span></div></article>)}</div> : <p className="px-5 py-10 text-center text-xs text-slate-400 sm:px-6">No maintenance plans yet. Import SAP data to create the first plan.</p>}
              <div className="border-t border-slate-100 px-6 py-4"><a href="/dashboard/plan-approval" className="text-xs font-medium text-slate-500 hover:text-slate-900">Browse all plans →</a></div>
            </section>

            <section id="activity" className="rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-5 py-5"><h2 className="text-sm font-semibold">Upcoming work</h2><p className="mt-1 text-xs text-slate-400">The next scheduled items</p></div>
              {data.upcoming.length ? <ol className="space-y-0 px-5 py-1">
                {data.upcoming.map((item) => <li key={item.id} className="flex gap-3 border-b border-slate-100 py-4 last:border-0"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700">{item.day}</span><div className="min-w-0"><p className="truncate text-xs font-medium leading-5">{item.title}</p><p className="mt-1 text-[10px] text-slate-400">{item.planTitle} · {item.dateLabel}</p></div></li>)}
              </ol> : <p className="px-5 py-10 text-center text-xs text-slate-400">Nothing is scheduled yet.</p>}
              <div className="border-t border-slate-100 px-5 py-4"><a href="/dashboard/plan-approval" className="text-xs font-medium text-slate-500 hover:text-slate-900">See all plans →</a></div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
