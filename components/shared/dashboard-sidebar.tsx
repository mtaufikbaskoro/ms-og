import Link from "next/link";

export function DashboardSidebar({ active }: { active: "overview" | "master-data" | "sap-import" | "plan-approval" }) {
  return <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-slate-200 bg-white px-5 py-6 lg:flex">
    <Link href="/dashboard" className="flex items-center gap-3 px-2"><span className="grid size-9 place-items-center rounded-xl bg-[#183b35] text-sm font-bold text-white">M</span><span className="text-sm font-bold tracking-wide">MS / OG</span></Link>
    <p className="mb-3 mt-11 px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400">Maintenance</p>
    <nav aria-label="Main navigation" className="space-y-1">
      <Link href="/dashboard" aria-current={active === "overview" ? "page" : undefined} className={`flex gap-3 rounded-xl px-3 py-2.5 text-sm ${active === "overview" ? "bg-[#eaf1ed] font-semibold text-[#183b35]" : "text-slate-500 hover:bg-slate-50"}`}>◫ <span>Overview</span></Link>
      <Link href="/dashboard/master-data" aria-current={active === "master-data" ? "page" : undefined} className={`flex gap-3 rounded-xl px-3 py-2.5 text-sm ${active === "master-data" ? "bg-[#eaf1ed] font-semibold text-[#183b35]" : "text-slate-500 hover:bg-slate-50"}`}>▦ <span>Master data</span></Link>
      <Link href="/dashboard/sap-import" aria-current={active === "sap-import" ? "page" : undefined} className={`flex gap-3 rounded-xl px-3 py-2.5 text-sm ${active === "sap-import" ? "bg-[#eaf1ed] font-semibold text-[#183b35]" : "text-slate-500 hover:bg-slate-50"}`}>⇧ <span>Import SAP data</span></Link>
      <Link href="/dashboard/plan-approval" aria-current={active === "plan-approval" ? "page" : undefined} className={`flex gap-3 rounded-xl px-3 py-2.5 text-sm ${active === "plan-approval" ? "bg-[#eaf1ed] font-semibold text-[#183b35]" : "text-slate-500 hover:bg-slate-50"}`}>✓ <span>Plan review</span></Link>
    </nav>
    <div className="mt-auto rounded-2xl bg-[#f4f6f3] p-4"><p className="text-xs font-semibold">Maintenance workspace</p><p className="mt-1 text-xs leading-5 text-slate-500">Plan work, manage reference records, and keep your team coordinated.</p></div>
  </aside>;
}
