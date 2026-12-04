"use client";

import { useMemo, useState } from "react";
import { signOut } from "@/app/actions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { deleteEmployee, deleteWorkOrder, saveEmployee, saveWorkOrder, type EmployeeRecord, type RoutineRecord, type WorkOrderRecord } from "@/app/dashboard/master-data/actions";
import Link from "next/link";

type Employee = EmployeeRecord;
type Order = WorkOrderRecord;

function Icon({ children }: { children: React.ReactNode }) { return <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-slate-100 text-slate-600">{children}</span>; }
function Spinner() { return <span aria-hidden="true" className="inline-block size-3 animate-spin rounded-full border-2 border-current border-r-transparent" />; }

function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const buttonClass = "grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527268]";
  return <div className="flex justify-end gap-1">
    <button type="button" aria-label="Edit record" title="Edit" onClick={onEdit} className={buttonClass}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4"><path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 2.651 2.651M4 20l4.5-.9L19.4 8.2a1.875 1.875 0 0 0-2.65-2.65L5.85 16.45 4 20Z"/></svg></button>
    <button type="button" aria-label={deleting ? "Deleting record" : "Delete record"} title={deleting ? "Deleting…" : "Delete"} disabled={deleting} onClick={async () => { setDeleting(true); try { await onDelete(); } finally { setDeleting(false); } }} className={`${buttonClass} hover:bg-red-50 hover:text-red-700 disabled:cursor-wait disabled:opacity-60`}>{deleting ? <Spinner /> : <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4"><path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16m-10 4v6m4-6v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg>}</button>
  </div>;
}

export function MasterDataPage({ initialEmployees, initialOrders, initialRoutines }: { initialEmployees: Employee[]; initialOrders: Order[]; initialRoutines: RoutineRecord[] }) {
  const [tab, setTab] = useState<"employees" | "orders">("employees");
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [locationInput, setLocationInput] = useState("");
  const [durationInput, setDurationInput] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Employee | Order | null>(null);
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tab === "employees"
      ? employees.filter((x) => `${x.employeeNo} ${x.name} ${x.department} ${x.position}`.toLowerCase().includes(q))
      : orders.filter((x) => `${x.number} ${x.type} ${x.description} ${x.functionalLocation}`.toLowerCase().includes(q));
  }, [employees, orders, search, tab]);
  const openNew = () => {
    setLocationInput("");
    setDurationInput("");
    setEditing(tab === "employees"
      ? { id: "", employeeNo: "", name: "", department: "", position: "", isActive: true }
      : { id: "", number: "", type: "", description: "", functionalLocation: "", durationMinutes: null });
  };
  const openEdit = (row: Employee | Order) => {
    if (tab === "orders") {
      const order = row as Order;
      setLocationInput(order.functionalLocation ?? "");
      setDurationInput(order.durationMinutes === null ? "" : String(order.durationMinutes));
    }
    setEditing(row);
  };
  const matchingRoutine = tab === "orders" ? initialRoutines.find((routine) => routine.functionalLocation.trim().toUpperCase() === locationInput.trim().toUpperCase()) : undefined;
  const save = async (form: FormData) => {
    try {
    setIsSaving(true);
    if (tab === "employees") {
      const current = editing as Employee;
      const item = await saveEmployee({ id: current.id || undefined, employeeNo: String(form.get("code")).trim(), name: String(form.get("name")).trim(), department: String(form.get("department")), position: String(form.get("position")), isActive: form.get("active") === "on" });
      setEmployees((old) => current.id ? old.map((x) => x.id === item.id ? item : x) : [...old, item]);
    } else {
      const current = editing as Order;
      const submittedDuration = String(form.get("minutes") ?? "").trim();
      const item = await saveWorkOrder({ id: current.id || undefined, number: String(form.get("number")).trim(), type: String(form.get("type")), description: String(form.get("description")).trim(), functionalLocation: String(form.get("location")), durationMinutes: submittedDuration ? Number(submittedDuration) : matchingRoutine?.durationMinutes ?? null });
      setOrders((old) => current.id ? old.map((x) => x.id === item.id ? item : x) : [...old, item]);
    }
    setEditing(null); setNotice("Master record saved."); setIsSaving(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save this record.");
      setIsSaving(false);
    }
  };
  const remove = async (id: string) => {
    setDeletingId(id);
    try {
      if (tab === "employees") await deleteEmployee(id); else await deleteWorkOrder(id);
      if (tab === "employees") setEmployees((x) => x.filter((r) => r.id !== id)); else setOrders((x) => x.filter((r) => r.id !== id));
      setNotice("Record deleted.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not delete this record."); }
    finally { setDeletingId(null); setPendingDelete(null); }
  };

  return <div aria-busy={isSaving || deletingId !== null} className="min-h-screen bg-[#f5f6f4] text-slate-900">
    <DashboardSidebar active="master-data" />
    <div className="lg:pl-60"><header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8"><p className="text-xs text-slate-400">Maintenance <span className="mx-2">/</span><span className="font-medium text-slate-700">Master data</span></p><div className="flex items-center gap-4"><span className="hidden text-xs text-slate-500 sm:block">Planning workspace</span><form action={signOut}><button className="text-xs font-medium text-slate-500 hover:text-slate-900" type="submit">Sign out</button></form></div></header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#527268]">Workspace settings</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Master data</h1><p className="mt-2 text-sm text-slate-500">Maintain reusable records. Changes here do not rewrite finalized plan history.</p><Link href="/dashboard/master-data/routines" className="mt-3 inline-flex text-xs font-semibold text-[#315e52] hover:underline">Manage routine reference →</Link></div><button disabled={isSaving} onClick={openNew} className="rounded-xl bg-[#183b35] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#24554b] disabled:opacity-60">＋ Add {tab === "employees" ? "employee" : "work order"}</button></div>
        <section className="grid gap-4 sm:grid-cols-2"><article className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5"><Icon>◎</Icon><div><p className="text-xs text-slate-500">Employees</p><p className="mt-1 text-xl font-semibold">{employees.length}<span className="ml-2 text-xs font-normal text-slate-400">· {employees.filter((x) => x.isActive).length} active</span></p></div></article><article className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5"><Icon>⌁</Icon><div><p className="text-xs text-slate-500">SAP work orders</p><p className="mt-1 text-xl font-semibold">{orders.length}<span className="ml-2 text-xs font-normal text-slate-400">· reusable references</span></p></div></article></section>
        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6"><div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Master data type"><button role="tab" aria-selected={tab === "employees"} onClick={() => { setTab("employees"); setSearch(""); }} className={`rounded-lg px-4 py-2 text-xs font-medium ${tab === "employees" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>Employees <span className="ml-1 text-slate-400">{employees.length}</span></button><button role="tab" aria-selected={tab === "orders"} onClick={() => { setTab("orders"); setSearch(""); }} className={`rounded-lg px-4 py-2 text-xs font-medium ${tab === "orders" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>Work orders <span className="ml-1 text-slate-400">{orders.length}</span></button></div><label className="relative"><span className="sr-only">Search master data</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"><circle cx="10.8" cy="10.8" r="6.3"/><path strokeLinecap="round" d="m15.5 15.5 4 4"/></svg><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === "employees" ? "Search people…" : "Search orders…"} className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#527268] sm:w-64" /></label></div>
          {notice && <p role="status" className="border-b border-emerald-100 bg-emerald-50 px-6 py-2 text-xs text-emerald-800">{notice}<button onClick={() => setNotice("")} className="float-right font-semibold">Dismiss</button></p>}
          <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left"><thead className="bg-[#fafbf9] text-[10px] uppercase tracking-wider text-slate-400"><tr>{(tab === "employees" ? ["Employee", "Department", "Position", "Status"] : ["SAP order", "Type", "Description", "Functional location", "Standard duration"]).map((x) => <th key={x} className="px-6 py-3 font-semibold">{x}</th>)}<th className="px-6 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100 text-xs">{rows.map((row) => tab === "employees" ? <tr key={row.id} className="hover:bg-slate-50/70"><td className="px-6 py-4"><div className="font-semibold">{(row as Employee).name}</div><div className="mt-1 font-mono text-[10px] text-slate-400">{(row as Employee).employeeNo}</div></td><td className="px-6 py-4 text-slate-600">{(row as Employee).department || "—"}</td><td className="px-6 py-4 text-slate-600">{(row as Employee).position || "—"}</td><td className="px-6 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${(row as Employee).isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{(row as Employee).isActive ? "Active" : "Inactive"}</span></td><td className="px-6 py-4"><RowActions onEdit={() => openEdit(row)} onDelete={() => setPendingDelete(row.id)} /></td></tr> : <tr key={row.id} className="hover:bg-slate-50/70"><td className="px-6 py-4 font-mono font-medium">{(row as Order).number}</td><td className="px-6 py-4 text-slate-600">{(row as Order).type || "—"}</td><td className="max-w-xs px-6 py-4 text-slate-700">{(row as Order).description}</td><td className="px-6 py-4 font-mono text-slate-600">{(row as Order).functionalLocation || "—"}</td><td className="px-6 py-4 text-slate-600">{(row as Order).durationMinutes ? `${(row as Order).durationMinutes} min` : "—"}</td><td className="px-6 py-4"><RowActions onEdit={() => openEdit(row)} onDelete={() => setPendingDelete(row.id)} /></td></tr>)}</tbody></table>{rows.length === 0 && <p className="px-6 py-12 text-center text-sm text-slate-400">No matching records.</p>}</div>
          <div className="border-t border-slate-100 px-6 py-3 text-[10px] text-slate-400">Showing {rows.length} of {tab === "employees" ? employees.length : orders.length} records</div>
        </section>
      </main></div>
      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => { if (!open && deletingId === null) setPendingDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this record?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone. Existing plans should retain their historical snapshots.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingId !== null}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={deletingId !== null} onClick={() => { if (pendingDelete !== null) void remove(pendingDelete); }} className="bg-red-600 text-white hover:bg-red-700">{deletingId !== null ? <span className="inline-flex items-center gap-2"><Spinner /> Deleting…</span> : "Delete record"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {editing && <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditing(null); }}><section role="dialog" aria-modal="true" aria-labelledby="dialog-title" className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"><div className="flex items-start justify-between border-b border-slate-100 px-6 py-5 sm:px-8"><div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#527268]">Master data</p><h2 id="dialog-title" className="mt-1 text-xl font-semibold">{editing.id ? "Edit" : "Add"} {tab === "employees" ? "employee" : "work order"}</h2><p className="mt-1 text-xs text-slate-500">{tab === "orders" ? "Maintain the SAP reference and its planning duration." : "Maintain employee details and availability."}</p></div><button type="button" aria-label="Close dialog" onClick={() => setEditing(null)} className="grid size-9 place-items-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527268]">×</button></div>
        <form action={save} className="grid gap-5 px-6 py-6 sm:grid-cols-2 sm:px-8">{tab === "employees" ? <><Field label="Employee number" name="code" value={(editing as Employee).employeeNo} required/><Field label="Full name" name="name" value={(editing as Employee).name} required/><Field label="Department" name="department" value={(editing as Employee).department}/><Field label="Position" name="position" value={(editing as Employee).position}/><label className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-700 sm:col-span-2"><input type="checkbox" name="active" defaultChecked={(editing as Employee).isActive} className="accent-[#183b35]"/> Employee is active</label></> : <><div className="grid gap-4 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_160px]"><Field label="SAP order number" name="number" value={(editing as Order).number} required/><Field label="Order type" name="type" value={(editing as Order).type}/></div><Field label="Description" name="description" value={(editing as Order).description} required wide/><div className="grid gap-4 rounded-xl border border-slate-200 bg-[#fbfcfa] p-4 sm:col-span-2 sm:grid-cols-2"><label className="grid content-start gap-1.5 text-xs font-medium text-slate-600"><span className="flex min-h-4 items-center">Functional location</span><input name="location" value={locationInput} onChange={(e) => setLocationInput(e.target.value)} placeholder="Enter SAP functional location" className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-none transition focus:border-[#527268] focus:ring-2 focus:ring-[#527268]/15"/><span className="font-normal text-slate-400">Used to look up a matching routine standard.</span></label><label className="grid content-start gap-1.5 text-xs font-medium text-slate-600"><span className="flex min-h-4 items-center justify-between">Standard duration <span className="text-[10px] font-normal uppercase tracking-wide text-slate-400">Minutes</span></span><input name="minutes" type="number" min="1" step="1" value={durationInput} onChange={(e) => setDurationInput(e.target.value)} required={!matchingRoutine || matchingRoutine.durationMinutes === null} placeholder={matchingRoutine?.durationMinutes ? String(matchingRoutine.durationMinutes) : "Required without routine match"} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-none transition focus:border-[#527268] focus:ring-2 focus:ring-[#527268]/15"/>{matchingRoutine && matchingRoutine.durationMinutes !== null ? <span className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] leading-4 text-emerald-800"><span className="font-semibold">Routine match</span> · {matchingRoutine.functionalLocation} provides {matchingRoutine.durationMinutes} min when left blank.</span> : <span className="text-[11px] font-normal leading-4 text-slate-500">{locationInput.trim() ? "No routine match. Enter a duration to continue." : "Enter a functional location to check the routine master."}</span>}</label></div></>}<div className="-mx-6 mt-1 flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-[#fafbf9] px-6 py-4 sm:col-span-2 sm:-mx-8 sm:px-8"><button type="button" onClick={() => setEditing(null)} className="rounded-lg px-4 py-2.5 text-xs font-medium text-slate-500 transition hover:bg-white hover:text-slate-900">Cancel</button><button disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-[#183b35] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#24554b] disabled:cursor-wait disabled:opacity-70">{isSaving && <Spinner />}{isSaving ? "Saving…" : "Save record"}</button></div></form></section></div>}
    </div>;
}

function Field({ label, name, value, required, type = "text", wide = false }: { label: string; name: string; value: string | number | null; required?: boolean; type?: string; wide?: boolean }) { return <label className={`grid gap-1.5 text-xs font-medium text-slate-600 ${wide ? "sm:col-span-2" : ""}`}>{label}<input name={name} type={type} required={required} min={type === "number" ? 1 : undefined} defaultValue={value ?? ""} className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-[#527268]"/></label>; }
