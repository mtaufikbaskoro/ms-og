"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { signOut } from "@/app/actions";
import { Toaster } from "@/components/ui/sonner";
import { exportPlanWorkbook } from "@/lib/plan-export";
import { addAdditionalItem, approvePlan, createPlanSection, deleteItemSchedule, listPlansForReview, revertPlanToDraft, saveItemAssignments, saveItemSchedule, saveSectionTeamLeader, updatePlanItem } from "@/app/dashboard/plan-approval/actions";

type Plans = Awaited<ReturnType<typeof listPlansForReview>>;
type Employees = Awaited<ReturnType<typeof import("@/app/dashboard/plan-approval/actions").listReviewEmployees>>;
type TeamLeaderCandidates = Awaited<ReturnType<typeof import("@/app/dashboard/plan-approval/actions").listTeamLeaderCandidates>>;
type Plan = Plans[number];
type Item = Plan["items"][number];
const inputClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#527268] focus:ring-2 focus:ring-[#527268]/15";
function date(value: string) { return value ? value.slice(0, 10) : ""; }
function dateLabel(value: string) { return new Date(`${date(value)}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
const defaultWorkStart = 7 * 60;
const breaks: [number, number][] = [[12 * 60, 13 * 60], [19 * 60, 20 * 60]];
const lastMinute = 23 * 60 + 59;
function skipBreaks(minutes: number) { return breaks.find(([from, to]) => minutes >= from && minutes < to)?.[1] ?? minutes; }
function addWorkMinutes(start: number, duration: number) {
  let cursor = skipBreaks(start);
  let remaining = duration;
  for (const [from, to] of breaks) {
    if (cursor >= to) continue;
    if (cursor + remaining <= from) break;
    remaining -= from - cursor;
    cursor = to;
  }
  return cursor + remaining;
}
function sundayOfIsoWeek(year: number, week: number) {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const mondayOfWeekOne = new Date(jan4);
  mondayOfWeekOne.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7));
  const sunday = new Date(mondayOfWeekOne);
  sunday.setUTCDate(mondayOfWeekOne.getUTCDate() + (week - 1) * 7 + 6);
  return sunday.toISOString().slice(0, 10);
}
function emptySchedule(plan: Plan) { return { executionDate: sundayOfIsoWeek(plan.year, plan.weekNumber), startTime: "", endTime: "", notes: "" }; }
function toMinutes(time: string) { const [hours, minutes] = time.slice(0, 5).split(":").map(Number); return hours * 60 + minutes; }
function toTime(minutes: number) { return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`; }
function roundBreakStart(minutes: number) { return breaks.find(([from, to]) => minutes > from && minutes < to)?.[0] ?? minutes; }
function addDays(day: string, count: number) { const next = new Date(`${day}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + count); return next.toISOString().slice(0, 10); }
function suggestSchedule(plan: Plan, item: Item, employeeId: string, executionDate: string, durationMinutes: number | null) {
  const index = plan.items.findIndex((value) => value.id === item.id);
  const previousSlots = plan.items.slice(0, index)
    .filter((value) => value.assignments.some((assignment) => assignment.employeeId === employeeId))
    .flatMap((value) => value.scheduleSlots)
    .filter((slot) => slot.endTime);
  const startOf = (day: string) => skipBreaks(Math.max(defaultWorkStart, ...previousSlots.filter((slot) => date(slot.executionDate) === day).map((slot) => roundBreakStart(toMinutes(slot.endTime!)))));
  let day = executionDate || sundayOfIsoWeek(plan.year, plan.weekNumber);
  let start = startOf(day);
  while (start >= lastMinute) {
    day = addDays(day, 1);
    start = startOf(day);
  }
  const endMinutes = durationMinutes ? Math.min(addWorkMinutes(start, durationMinutes), lastMinute) : null;
  return { executionDate: day, startTime: toTime(start), endTime: endMinutes === null ? "" : toTime(endMinutes) };
}

export function PlanApprovalPage({ initialPlans, employees, teamLeaderCandidates }: { initialPlans: Plans; employees: Employees; teamLeaderCandidates: TeamLeaderCandidates }) {
  const [plans, setPlans] = useState(initialPlans);
  const [selectedId, setSelectedId] = useState(initialPlans[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [sectionName, setSectionName] = useState("");
  const [scheduleForms, setScheduleForms] = useState<Record<string, { executionDate: string; startTime: string; endTime: string; notes: string }>>({});
  const [manualOpen, setManualOpen] = useState(false);
  const selected = plans.find((plan) => plan.id === selectedId) ?? null;

  const refresh = async () => setPlans(await listPlansForReview());
  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    try { await action(); await refresh(); toast.success(success); return true; }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not save changes."); return false; }
    finally { setBusy(false); }
  }

  async function saveItem(item: Item, form: FormData) {
    if (!selected) return;
    const rawMinutes = String(form.get("durationMinutes") ?? "").trim();
    await run(() => updatePlanItem(selected.id, item.id, {
      sectionId: String(form.get("sectionId") ?? "") || null,
      description: String(form.get("description") ?? ""),
      workOrderType: String(form.get("workOrderType") ?? ""),
      functionalLocation: String(form.get("functionalLocation") ?? ""),
      durationMinutes: rawMinutes ? Number(rawMinutes) : null,
      notes: String(form.get("notes") ?? ""),
    }), "Work item updated.");
  }

  async function saveAssignments(item: Item, form: FormData) {
    if (!selected) return;
    await run(() => saveItemAssignments(selected.id, item.id, form.getAll("employeeIds").map(String)), "Assignments updated.");
  }

  async function addSchedule(item: Item) {
    if (!selected) return;
    const input = scheduleForms[item.id] ?? emptySchedule(selected);
    await run(() => saveItemSchedule(selected.id, item.id, input), "Schedule slot added.");
    setScheduleForms((current) => ({ ...current, [item.id]: emptySchedule(selected) }));
  }

  async function addManual(input: ManualWorkInput) {
    if (!selected) return false;
    return run(() => addAdditionalItem(selected.id, input), "Manual work added.");
  }

  async function approve() {
    if (!selected) return;
    await run(() => approvePlan(selected.id), `${selected.title} approved and moved to Planned.`);
  }

  async function revertToDraft() {
    if (!selected) return;
    await run(() => revertPlanToDraft(selected.id), `${selected.title} moved back to Draft.`);
  }

  async function exportPlan() {
    if (!selected) return;
    try { await exportPlanWorkbook(selected); }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not export the plan."); }
  }

  const checks = selected ? [
    { label: "Work items", detail: `${selected.itemCount} in plan`, ok: selected.itemCount > 0 },
    { label: "Descriptions", detail: selected.missingDescriptionCount ? `${selected.missingDescriptionCount} missing` : "All present", ok: selected.missingDescriptionCount === 0 },
       { label: "Categories", detail: selected.uncategorizedCount ? `${selected.uncategorizedCount} uncategorized` : `${selected.sectionCount} sections`, ok: selected.uncategorizedCount === 0 },
    { label: "Team leaders", detail: selected.sections.filter((section) => selected.items.some((item) => item.sectionId === section.id) && !section.teamLeaderId).length ? `${selected.sections.filter((section) => selected.items.some((item) => item.sectionId === section.id) && !section.teamLeaderId).length} missing` : "All assigned", ok: selected.sections.filter((section) => selected.items.some((item) => item.sectionId === section.id)).every((section) => Boolean(section.teamLeaderId)) },
    { label: "Assignments", detail: selected.unassignedCount ? `${selected.unassignedCount} unassigned` : "All assigned", ok: selected.unassignedCount === 0 },
    { label: "Schedule slots", detail: selected.unscheduledCount ? `${selected.unscheduledCount} unscheduled` : "All scheduled", ok: selected.unscheduledCount === 0 },
  ] : [];
  const ready = checks.slice(0, 3).every((item) => item.ok);

  return <div className="min-h-screen bg-[#f5f6f4] text-slate-900 lg:pl-60"><header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8"><p className="text-xs text-slate-400">Maintenance <span className="mx-2">/</span><span className="font-medium text-slate-700">Plan review</span></p><form action={signOut}><button type="submit" className="text-xs font-medium text-slate-500 hover:text-slate-900">Sign out</button></form></header>
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10"><div className="mb-8"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#527268]">Weekly planning</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Review and approve</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Resolve plan-item details, assignments, and schedule slots here before approval.</p></div>
      {plans.length === 0 ? <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center"><p className="text-sm font-semibold">No plans to review</p><p className="mt-2 text-xs text-slate-500">Create a plan in Master data to start a weekly plan review.</p></section> : <>
        <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"><div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold">Plans</h2><p className="mt-1 text-xs text-slate-500">Choose a draft to edit or a planned week to inspect.</p></div><div className="divide-y divide-slate-100">{plans.map((plan) => <button key={plan.id} type="button" onClick={() => setSelectedId(plan.id)} className={`block w-full px-5 py-4 text-left transition hover:bg-slate-50 ${selectedId === plan.id ? "bg-[#f3f7f4]" : "bg-white"}`}><span className="flex items-center justify-between gap-3"><span className="text-sm font-semibold">{plan.title}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${plan.status === "DRAFT" ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>{plan.status === "DRAFT" ? "Draft" : "Planned"}</span></span><span className="mt-1 block text-xs text-slate-500">Week {plan.weekNumber}, {plan.year} · {dateLabel(plan.startDate)} – {dateLabel(plan.endDate)}</span><span className="mt-2 block text-[11px] text-slate-400">{plan.itemCount} work items · {plan.sectionCount} sections</span></button>)}</div></div>
          {selected && <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6"><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#527268]">Review checklist</p><h2 className="mt-2 text-lg font-semibold">{selected.title}</h2><p className="mt-1 text-xs text-slate-500">Week {selected.weekNumber}, {selected.year} · {selected.status}</p><ul className="mt-5 space-y-3">{checks.map((check) => <li key={check.label} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs"><span className="flex items-center gap-2"><span className={`grid size-5 place-items-center rounded-full ${check.ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{check.ok ? "✓" : "!"}</span>{check.label}</span><span className={check.ok ? "text-slate-500" : "font-medium text-amber-800"}>{check.detail}</span></li>)}</ul><p className="mt-4 rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">Resolve descriptions and categories before approval. Assignments and schedules can be completed here but are not approval blockers. The schema does not store approver identity or approval history.</p><button type="button" disabled={busy || selected.status !== "DRAFT" || !ready} onClick={() => void approve()} className="mt-5 w-full rounded-lg bg-[#183b35] px-4 py-3 text-sm font-semibold text-white hover:bg-[#24554b] disabled:opacity-40">{busy ? "Saving…" : selected.status === "PLANNED" ? "Already planned" : ready ? "Approve plan" : "Resolve required checks"}</button>{selected.status === "PLANNED" && <><button type="button" onClick={() => void exportPlan()} className="mt-3 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Export Excel</button><button type="button" disabled={busy} onClick={() => void revertToDraft()} className="mt-3 w-full rounded-lg px-4 py-3 text-sm font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40">Revert to draft</button></>}</aside>}</section>

        {selected && selected.sections.some((section) => selected.items.some((item) => item.sectionId === section.id)) && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><div className="mb-4"><h2 className="text-lg font-semibold">Category team leaders</h2><p className="mt-1 text-xs text-slate-500">Set one team leader for each category that has a work item in this plan. Only active employees with the Team Leader position can be chosen. Every used category needs a team leader before approval.</p>{teamLeaderCandidates.length === 0 && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">No active employee has the Team Leader position yet. Set a position of &quot;Team Leader&quot; for an employee in Master data.</p>}</div><div className="grid gap-3 sm:grid-cols-2">{selected.sections.filter((section) => selected.items.some((item) => item.sectionId === section.id)).map((section) => <form key={section.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3" action={async (form) => { await run(() => saveSectionTeamLeader(selected.id, section.id, String(form.get("employeeId") ?? "")), `Team leader saved for ${section.name}.`); }}><label className="min-w-0 flex-1"><span className="mb-1 block truncate text-xs font-semibold text-slate-700">{section.name}</span><select name="employeeId" defaultValue={section.teamLeaderId ?? ""} disabled={selected.status !== "DRAFT"} className={inputClass}><option value="">No team leader</option>{teamLeaderCandidates.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} · {employee.employeeNo}</option>)}{section.teamLeader && !teamLeaderCandidates.some((employee) => employee.id === section.teamLeader!.id) && <option value={section.teamLeader.id}>{section.teamLeader.name} · {section.teamLeader.employeeNo} (not a Team Leader)</option>}</select></label>{selected.status === "DRAFT" && <button disabled={busy} className="mt-5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Save</button>}</form>)}</div></section>}

        {selected && <section className="mt-6"><div className="mb-4 flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-lg font-semibold">Work items</h2><p className="mt-1 text-xs text-slate-500">Edit descriptions, area, estimates, assignments, and planning slots. Only draft plans can be changed.</p></div>{selected.status === "DRAFT" && <div className="flex flex-wrap gap-2"><form className="flex gap-2" action={async (form) => { const name = String(form.get("sectionName") ?? ""); await run(async () => { const section = await createPlanSection(selected.id, name); setSectionName(""); return section; }, "Section created."); }}><input name="sectionName" aria-label="New section name" value={sectionName} onChange={(e) => setSectionName(e.target.value)} placeholder="New section" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/><button disabled={busy || !sectionName.trim()} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">＋ Add section</button></form><button type="button" onClick={() => setManualOpen((open) => !open)} aria-expanded={manualOpen} className="rounded-lg bg-[#183b35] px-3 py-2 text-xs font-semibold text-white hover:bg-[#24554b]">{manualOpen ? "Close" : "＋ Add manual work"}</button></div>}</div>
          {manualOpen && selected.status === "DRAFT" && <ManualWorkForm sections={selected.sections} busy={busy} onSubmit={addManual} onCancel={() => setManualOpen(false)}/>}
          {selected.items.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No work items yet. Import SAP work orders to this plan first.</div> : <div className="space-y-4">{selected.items.map((item) => <ItemEditor key={item.id} item={item} plan={selected} employees={employees} busy={busy} scheduleValue={scheduleForms[item.id] ?? emptySchedule(selected)} onScheduleChange={(value) => setScheduleForms((current) => ({ ...current, [item.id]: value }))} onSave={(form) => void saveItem(item, form)} onAssignments={(form) => void saveAssignments(item, form)} onAddSchedule={() => void addSchedule(item)} onDeleteSchedule={(slotId) => { if (selected) void run(() => deleteItemSchedule(selected.id, item.id, slotId), "Schedule slot removed."); }}/>)}</div>}
        </section>}
      </>}
    </main><Toaster position="bottom-right"/></div>;
}

type ManualWorkInput = { description: string; sectionId: string | null; workOrderType: string; functionalLocation: string; durationMinutes: number | null; notes: string };

function ManualWorkForm({ sections, busy, onSubmit, onCancel }: { sections: Plan["sections"]; busy: boolean; onSubmit: (input: ManualWorkInput) => Promise<boolean>; onCancel: () => void }) {
  const [description, setDescription] = useState("");
  const [workOrderType, setWorkOrderType] = useState("");
  const [functionalLocation, setFunctionalLocation] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [notes, setNotes] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onSubmit({ description, sectionId: sectionId || null, workOrderType, functionalLocation, durationMinutes: durationMinutes.trim() ? Number(durationMinutes) : null, notes });
    if (saved) { setDescription(""); setWorkOrderType(""); setFunctionalLocation(""); setSectionId(""); setDurationMinutes(""); setNotes(""); onCancel(); }
  }

  return <form onSubmit={submit} className="mb-4 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
    <div className="sm:col-span-2"><p className="text-sm font-semibold">New manual work</p><p className="mt-1 text-xs text-slate-500">Work without an SAP order. It is saved to this draft plan only and does not create a work order in master data.</p></div>
    <label className="grid gap-1.5 text-xs font-medium text-slate-600 sm:col-span-2">Description<input value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="e.g. Replace pump seal on line 2" className={inputClass}/></label>
    <label className="grid gap-1.5 text-xs font-medium text-slate-600">Type WO<input value={workOrderType} onChange={(e) => setWorkOrderType(e.target.value)} placeholder="e.g. PM02" className={inputClass}/></label>
    <label className="grid gap-1.5 text-xs font-medium text-slate-600">Functional location<input value={functionalLocation} onChange={(e) => setFunctionalLocation(e.target.value)} placeholder="Optional" className={inputClass}/></label>
    <label className="grid gap-1.5 text-xs font-medium text-slate-600">Section<select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className={inputClass}><option value="">Uncategorized</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label>
    <label className="grid gap-1.5 text-xs font-medium text-slate-600">Duration (minutes)<input type="number" min="1" step="1" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} placeholder="Optional" className={inputClass}/></label>
    <label className="grid gap-1.5 text-xs font-medium text-slate-600">Notes<input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" className={inputClass}/></label>
    <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={onCancel} className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700">Cancel</button><button type="submit" disabled={busy || !description.trim()} className="rounded-lg bg-[#183b35] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save manual work"}</button></div>
  </form>;
}

function ItemEditor({ item, plan, employees, busy, scheduleValue, onScheduleChange, onSave, onAssignments, onAddSchedule, onDeleteSchedule }: { item: Item; plan: Plan; employees: Employees; busy: boolean; scheduleValue: { executionDate: string; startTime: string; endTime: string; notes: string }; onScheduleChange: (value: { executionDate: string; startTime: string; endTime: string; notes: string }) => void; onSave: (form: FormData) => void; onAssignments: (form: FormData) => void; onAddSchedule: () => void; onDeleteSchedule: (id: string) => void }) {
  const editable = plan.status === "DRAFT";
  const [tab, setTab] = useState<"details" | "people" | "schedule">("details");
  return <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-semibold">{item.customTitle || item.description || item.workOrder?.description || "Untitled work item"}</h3><p className="mt-1 text-xs text-slate-500">{item.isAdditional ? "Additional work" : `SAP order ${item.workOrder?.number ?? "—"}`} · {item.functionalLocation || "No functional location"}</p>{(item.assignments.length === 0 || item.scheduleSlots.length === 0) && <div className="mt-2 flex flex-wrap gap-1.5">{item.assignments.length === 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Belum ada PIC</span>}{item.scheduleSlots.length === 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Belum dijadwalkan</span>}</div>}</div><div className="flex gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Work item editor"><button type="button" role="tab" aria-selected={tab === "details"} onClick={() => setTab("details")} className={`rounded-md px-3 py-1.5 text-xs ${tab === "details" ? "bg-white font-semibold shadow-sm" : "text-slate-500"}`}>Details</button><button type="button" role="tab" aria-selected={tab === "people"} onClick={() => setTab("people")} className={`rounded-md px-3 py-1.5 text-xs ${tab === "people" ? "bg-white font-semibold shadow-sm" : "text-slate-500"}`}>People ({item.assignments.length})</button><button type="button" role="tab" aria-selected={tab === "schedule"} onClick={() => setTab("schedule")} className={`rounded-md px-3 py-1.5 text-xs ${tab === "schedule" ? "bg-white font-semibold shadow-sm" : "text-slate-500"}`}>Schedule ({item.scheduleSlots.length})</button></div></header>
    {tab === "details" && <form key={JSON.stringify([item.description, item.workOrderType, item.functionalLocation, item.sectionId, item.durationMinutes, item.notes])} action={onSave} className="grid gap-4 p-5 sm:grid-cols-2">{item.isAdditional && <label className="grid gap-1.5 text-xs font-medium text-slate-600">Type WO<input name="workOrderType" defaultValue={item.workOrderType || ""} disabled={!editable} placeholder="e.g. PM02" className={inputClass}/></label>}{!item.isAdditional && <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:col-span-2"><p className="font-semibold text-slate-600 sm:col-span-2">SAP basic dates <span className="font-normal text-slate-400">· source information, not used for the plan schedule</span></p><div className="grid gap-1"><span className="text-slate-500">Basic start</span><span className="font-medium text-slate-800">{item.basicStart || "—"}</span></div><div className="grid gap-1"><span className="text-slate-500">Basic finish</span><span className="font-medium text-slate-800">{item.basicFinish || "—"}</span></div></div>}<label className="grid gap-1.5 text-xs font-medium text-slate-600 sm:col-span-2">Description<textarea name="description" required defaultValue={item.description || item.workOrder?.description || ""} disabled={!editable} rows={2} className={inputClass}/></label><label className="grid gap-1.5 text-xs font-medium text-slate-600">Functional location<input name="functionalLocation" defaultValue={item.functionalLocation || ""} disabled={!editable} className={inputClass}/></label><label className="grid gap-1.5 text-xs font-medium text-slate-600">Section<select name="sectionId" defaultValue={item.sectionId || ""} disabled={!editable} className={inputClass}><option value="">Uncategorized</option>{plan.sections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label><label className="grid gap-1.5 text-xs font-medium text-slate-600">Duration (minutes)<input name="durationMinutes" type="number" min="1" step="1" defaultValue={item.durationMinutes ?? ""} disabled={!editable} className={inputClass}/></label><label className="grid gap-1.5 text-xs font-medium text-slate-600 sm:col-span-2">Notes<textarea name="notes" rows={2} defaultValue={item.notes || ""} disabled={!editable} className={inputClass}/></label>{editable && <div className="sm:col-span-2"><button disabled={busy} className="rounded-lg bg-[#183b35] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Save item details</button></div>}</form>}
    {tab === "people" && <form key={item.assignments.map((assignment) => assignment.employeeId).join(",")} action={onAssignments} className="space-y-4 p-5"><p className="text-xs text-slate-500">Choose one active employee as the PIC Execution for this work order. Saving replaces its current PIC.</p>{employees.length === 0 ? <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">No active employees are available. Add or activate employees in Master data.</p> : <div className="grid gap-2 sm:grid-cols-2">{employees.map((employee) => <label key={employee.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-xs"><input type="radio" name="employeeIds" value={employee.id} defaultChecked={item.assignments.some((assignment) => assignment.employeeId === employee.id)} onChange={(e) => { if (e.target.checked) onScheduleChange({ ...scheduleValue, ...suggestSchedule(plan, item, employee.id, scheduleValue.executionDate, item.durationMinutes ?? item.workOrder?.durationMinutes ?? null) }); }} disabled={!editable} className="accent-[#183b35]"/><span><span className="block font-medium text-slate-800">{employee.name}</span><span className="text-slate-500">{employee.employeeNo} · {employee.department || "No department"}</span></span></label>)}</div>}{editable && <div className="flex flex-wrap gap-2"><button type="button" onClick={(e) => e.currentTarget.form?.querySelectorAll<HTMLInputElement>("input[name=employeeIds]").forEach((input) => { input.checked = false; })} className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Clear selection</button><button disabled={busy} className="rounded-lg bg-[#183b35] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Save PIC Execution</button></div>}</form>}
    {tab === "schedule" && <div className="space-y-4 p-5">{item.scheduleSlots.length > 0 && <ul className="space-y-2">{item.scheduleSlots.map((slot) => <li key={slot.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs"><span><span className="font-medium">{dateLabel(slot.executionDate)}</span><span className="ml-2 text-slate-500">{slot.startTime || "Time TBD"}{slot.endTime ? ` – ${slot.endTime}` : ""}</span>{slot.notes && <span className="ml-2 text-slate-500">· {slot.notes}</span>}</span>{editable && <button type="button" disabled={busy} onClick={() => onDeleteSchedule(slot.id)} className="text-red-700 hover:underline">Remove</button>}</li>)}</ul>}{editable && <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4"><label className="grid gap-1 text-xs text-slate-600">Execution date<input type="date" min={date(plan.startDate)} max={date(plan.endDate)} value={scheduleValue.executionDate} onChange={(e) => onScheduleChange({ ...scheduleValue, executionDate: e.target.value })} className={inputClass}/></label><label className="grid gap-1 text-xs text-slate-600">Start time<input type="time" value={scheduleValue.startTime} onChange={(e) => onScheduleChange({ ...scheduleValue, startTime: e.target.value })} className={inputClass}/></label><label className="grid gap-1 text-xs text-slate-600">End time<input type="time" value={scheduleValue.endTime} onChange={(e) => onScheduleChange({ ...scheduleValue, endTime: e.target.value })} className={inputClass}/></label><label className="grid gap-1 text-xs text-slate-600">Notes<input value={scheduleValue.notes} onChange={(e) => onScheduleChange({ ...scheduleValue, notes: e.target.value })} className={inputClass}/></label><button type="button" disabled={busy || !scheduleValue.executionDate} onClick={onAddSchedule} className="rounded-lg bg-[#183b35] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50 sm:col-span-2 lg:col-span-4">＋ Add schedule slot</button></div>}</div>}
  </article>;
}
