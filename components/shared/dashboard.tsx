import { signOut } from "@/app/actions";

const projects = [
  { name: "Website redesign", detail: "Marketing site · Updated 2 hours ago", status: "In progress", tone: "bg-amber-100 text-amber-800", initials: "WR", color: "bg-violet-100 text-violet-700", progress: 72 },
  { name: "Q4 launch campaign", detail: "Growth · Updated yesterday", status: "On track", tone: "bg-emerald-100 text-emerald-800", initials: "QL", color: "bg-sky-100 text-sky-700", progress: 48 },
  { name: "Mobile app prototype", detail: "Product · Updated Oct 18", status: "In review", tone: "bg-blue-100 text-blue-800", initials: "MA", color: "bg-rose-100 text-rose-700", progress: 86 },
];

function Mark({ children }: { children: React.ReactNode }) {
  return <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-950 text-xs font-bold text-white">{children}</span>;
}

export function Dashboard() {
  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white px-5 py-6 lg:flex">
        <a href="#overview" className="flex items-center gap-3 px-2"><Mark>M</Mark><span className="text-sm font-bold tracking-wide">MS / OG</span></a>
        <p className="mb-3 mt-11 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
        <nav aria-label="Main navigation" className="space-y-1">
          <a href="#overview" className="flex items-center gap-3 rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-medium text-slate-900"><span className="text-base">◫</span> Overview</a>
          <a href="#projects" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"><span className="text-base">▦</span> Projects <span className="ml-auto text-xs text-slate-400">8</span></a>
          <a href="#activity" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"><span className="text-base">◷</span> Activity</a>
        </nav>
        <div className="mt-auto rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold">Your workspace</p><p className="mt-1 text-xs leading-5 text-slate-500">Everything is up to date. Keep your team moving.</p><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-[68%] rounded-full bg-slate-900" /></div><p className="mt-2 text-[10px] text-slate-400">68% of this month’s goals</p></div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3 lg:hidden"><Mark>M</Mark><span className="text-sm font-bold">MS / OG</span></div>
          <p className="hidden text-xs text-slate-400 sm:block">Workspace <span className="mx-2">/</span> <span className="font-medium text-slate-700">Overview</span></p>
          <div className="ml-auto flex items-center gap-4"><span className="hidden text-xs text-slate-500 sm:block">Friday, December 4</span><span className="grid size-8 place-items-center rounded-full bg-orange-100 text-xs font-semibold text-orange-800">JD</span><form action={signOut}><button className="text-xs font-medium text-slate-500 hover:text-slate-900" type="submit">Sign out</button></form></div>
        </header>

        <main id="overview" className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Friday, December 4, 2026</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Good morning, Jordan <span aria-hidden="true">✳</span></h1><p className="mt-2 text-sm text-slate-500">Here’s what’s happening across your workspace.</p></div><a href="#projects" className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800">＋ New project</a></div>

          <section aria-label="Workspace summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Active projects", value: "12", note: "+2 this month", symbol: "▦" },
              { label: "Tasks completed", value: "48", note: "+12% vs last month", symbol: "✓" },
              { label: "Upcoming deadlines", value: "5", note: "2 due this week", symbol: "◷" },
              { label: "Team members", value: "8", note: "All caught up", symbol: "◎" },
            ].map((item) => <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-xs font-medium text-slate-500">{item.label}</p><span className="grid size-8 place-items-center rounded-lg bg-slate-50 text-sm text-slate-500">{item.symbol}</span></div><p className="mt-5 text-3xl font-semibold tracking-tight">{item.value}</p><p className="mt-1 text-[11px] text-slate-400">{item.note}</p></article>)}
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
            <section id="projects" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6"><div><h2 className="text-sm font-semibold">Your projects</h2><p className="mt-1 text-xs text-slate-400">A snapshot of work in motion</p></div><a href="#projects" className="text-xs font-medium text-slate-500 hover:text-slate-900">View all →</a></div>
              <div className="divide-y divide-slate-100">{projects.map((project) => <article key={project.name} className="px-5 py-5 sm:px-6"><div className="flex items-center gap-3"><span className={`grid size-10 place-items-center rounded-xl text-xs font-semibold ${project.color}`}>{project.initials}</span><div className="min-w-0 flex-1"><h3 className="truncate text-xs font-semibold">{project.name}</h3><p className="mt-1 truncate text-[11px] text-slate-400">{project.detail}</p></div><span className={`hidden rounded-full px-2.5 py-1 text-[10px] font-medium sm:inline-flex ${project.tone}`}>{project.status}</span></div><div className="ml-[52px] mt-4 flex items-center gap-3"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-800" style={{ width: `${project.progress}%` }} /></div><span className="text-[10px] text-slate-400">{project.progress}%</span></div></article>)}</div>
              <div className="border-t border-slate-100 px-6 py-4"><a href="#projects" className="text-xs font-medium text-slate-500 hover:text-slate-900">Browse all projects →</a></div>
            </section>

            <section id="activity" className="rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-5 py-5"><h2 className="text-sm font-semibold">Recent activity</h2><p className="mt-1 text-xs text-slate-400">The latest from your team</p></div>
              <ol className="space-y-0 px-5 py-1">
                {[
                  { who: "Alex Morgan", action: "completed a task in", subject: "Website redesign", when: "12 min ago", icon: "✓", color: "bg-emerald-100 text-emerald-700" },
                  { who: "You", action: "shared a file in", subject: "Q4 launch campaign", when: "1 hour ago", icon: "↗", color: "bg-sky-100 text-sky-700" },
                  { who: "Sam Lee", action: "left a comment on", subject: "Mobile app prototype", when: "3 hours ago", icon: "“", color: "bg-violet-100 text-violet-700" },
                  { who: "Taylor Kim", action: "created a project", subject: "Customer research", when: "Yesterday", icon: "+", color: "bg-amber-100 text-amber-700" },
                ].map((item) => <li key={item.who + item.when} className="flex gap-3 border-b border-slate-100 py-4 last:border-0"><span className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold ${item.color}`}>{item.icon}</span><div className="min-w-0"><p className="text-xs leading-5"><span className="font-semibold">{item.who}</span> <span className="text-slate-500">{item.action} </span><span className="font-medium">{item.subject}</span></p><p className="mt-1 text-[10px] text-slate-400">{item.when}</p></div></li>)}
              </ol>
              <div className="border-t border-slate-100 px-5 py-4"><a href="#activity" className="text-xs font-medium text-slate-500 hover:text-slate-900">See all activity →</a></div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
