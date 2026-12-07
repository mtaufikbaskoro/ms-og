"use client";

import { useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Download03Icon, FileUploadIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { signOut } from "@/app/actions";
import { deleteRoutines, importRoutines, saveRoutine, type RoutineRecord } from "@/app/dashboard/master-data/actions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Routine = RoutineRecord;

export function RoutineMasterPage({ initialRows }: { initialRows: Routine[] }) {
  const [rows, setRows] = useState(initialRows);
  const [parsed, setParsed] = useState<Omit<Routine, "id">[]>([]);
  const [fileName, setFileName] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Routine | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<Routine[] | null>(null);
  const filtered = useMemo(() => { const q = search.toLowerCase().trim(); return rows.filter((r) => `${r.area} ${r.functionalLocation} ${r.durationWeeks}`.toLowerCase().includes(q)); }, [rows, search]);

  async function parse(file?: File) {
    setNotice(""); setParsed([]);
    if (!file) return;
    setBusy(true); setFileName(file.name);
    try {
      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.worksheets[0];
      if (!sheet) throw new Error("No worksheet was found.");
      const headers: string[] = [];
      sheet.getRow(1).eachCell((cell, i) => { headers[i] = String(cell.value ?? "").trim().toLowerCase(); });
      // ExcelJS row/column indexes are 1-based; the `headers` array above
      // retains those indexes, so use the matching index directly here.
      const indexes = { area: headers.indexOf("area"), location: headers.indexOf("funloc"), duration: headers.indexOf("duration"), durationWeeks: headers.indexOf("durationweeks") };
      if (indexes.area < 1 || indexes.location < 1 || indexes.duration < 1 || indexes.durationWeeks < 1) throw new Error("Expected columns: Area, FunLoc, Duration, DurationWeeks.");
      const result: Omit<Routine, "id">[] = [];
      const seen = new Set<string>();
      const errors: string[] = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const area = row.getCell(indexes.area).text.trim();
        const functionalLocation = row.getCell(indexes.location).text.trim();
        const raw = row.getCell(indexes.duration).text.trim();
        const rawWeeks = row.getCell(indexes.durationWeeks).text.trim();
        if (!area && !functionalLocation && !raw && !rawWeeks) return;
        const durationHours = Number(raw.replace(",", "."));
        const durationWeeks = Number(rawWeeks);
        if (!area || !functionalLocation || !raw || !Number.isFinite(durationHours) || durationHours <= 0 || !Number.isInteger(durationWeeks) || durationWeeks <= 0) { errors.push(`Row ${rowNumber}: require Area, FunLoc, positive Duration hours, and positive whole-number DurationWeeks.`); return; }
        const key = `${durationWeeks}\u0000${functionalLocation.toUpperCase()}`;
        if (seen.has(key)) { errors.push(`Row ${rowNumber}: duplicate FunLoc ${functionalLocation} with DurationWeeks ${durationWeeks}.`); return; }
        seen.add(key);
      result.push({ area, functionalLocation, durationWeeks, durationMinutes: Math.round(durationHours * 60) });
      });
      if (!result.length) throw new Error(errors[0] || "No valid routine rows found.");
      setParsed(result);
      if (errors.length) setNotice(`${errors.length} row(s) skipped: ${errors.slice(0, 3).join(" ")}`);
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not read workbook."); }
    finally { setBusy(false); }
  }

  async function confirmImport() {
    setBusy(true);
    try {
      const result = await importRoutines(parsed);
      const fresh = await (await import("@/app/dashboard/master-data/actions")).listMasterData();
      setRows(fresh.routines);
      setNotice(`Import complete: ${result.added} added, ${result.updated} updated, ${result.skipped} skipped.`);
      setParsed([]); setFileName("");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not import routine data."); }
    finally { setBusy(false); }
  }

  async function save(form: FormData) {
    if (!editing) return;
    setBusy(true);
    try {
      const durationHours = Number(String(form.get("hours")));
      const item = await saveRoutine({ id: editing.id || undefined, area: String(form.get("area")), functionalLocation: String(form.get("location")), durationWeeks: Number(form.get("durationWeeks")), durationMinutes: Math.round(durationHours * 60) });
      setRows((current) => editing.id ? current.map((r) => r.id === item.id ? item : r) : [...current, item]);
      setEditing(null); setNotice("Routine master record saved.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not save routine."); }
    finally { setBusy(false); }
  }

  const filteredIds = filtered.map((r) => r.id);
  const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id));
  const someFilteredSelected = filteredIds.some((id) => selectedIds.has(id));

  function toggleOne(id: string) {
    setSelectedIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function toggleAllFiltered() {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allFilteredSelected) filteredIds.forEach((id) => next.delete(id));
      else filteredIds.forEach((id) => next.add(id));
      return next;
    });
  }

  async function confirmDelete() {
    if (!pendingDelete?.length) return;
    const ids = pendingDelete.map((r) => r.id);
    setBusy(true);
    try {
      const deleted = await deleteRoutines(ids);
      const removed = new Set(ids);
      setRows((current) => current.filter((r) => !removed.has(r.id)));
      setSelectedIds((current) => new Set([...current].filter((id) => !removed.has(id))));
      setNotice(`${deleted} routine ${deleted === 1 ? "record" : "records"} deleted.`);
      setPendingDelete(null);
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not delete routines."); }
    finally { setBusy(false); }
  }

  return <div className="min-h-screen bg-[#f5f6f4] text-slate-900"><DashboardSidebar active="master-data"/><div className="lg:pl-60"><header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8"><p className="text-xs text-slate-400">Maintenance / Master data / <span className="font-medium text-slate-700">Routine reference</span></p><form action={signOut}><button className="text-xs text-slate-500" type="submit">Sign out</button></form></header>
     <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10"><div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#527268]">Reference data</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Routine master</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Match a routine by FunLoc and total duration in weeks. Duration is the work estimate in minutes; weeks only select its variant.</p></div><button onClick={() => setEditing({ id: "", area: "", functionalLocation: "", durationWeeks: 1, durationMinutes: null })} className="rounded-xl bg-[#183b35] px-4 py-2.5 text-xs font-semibold text-white">＋ Add routine</button></div>
      <section className="mb-6 grid gap-4 sm:grid-cols-[1fr_1fr_1.5fr]"><article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Routine variants</p><p className="mt-2 text-2xl font-semibold">{rows.length}</p></article><article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Areas</p><p className="mt-2 text-2xl font-semibold">{new Set(rows.map((r) => r.area)).size}</p></article><article className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eaf1ed] text-[#315e52]"><HugeiconsIcon icon={FileUploadIcon} size={20}/></span><div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">Import routine reference</h2><p className="mt-1 text-xs leading-5 text-slate-500">Excel workbook · .xlsx · Area, FunLoc, Duration, DurationWeeks</p><div className="mt-4 flex flex-wrap gap-2"><a href="/routine-reference-template.xlsx" download className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527268]"><HugeiconsIcon icon={Download03Icon} size={16}/>Download template</a><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#183b35] px-3 py-2 text-xs font-semibold text-white hover:bg-[#24554b] focus-within:ring-2 focus-within:ring-[#527268] focus-within:ring-offset-2">{busy ? "Reading workbook…" : "Choose workbook"}<input type="file" accept=".xlsx" className="sr-only" disabled={busy} onChange={(e) => void parse(e.target.files?.[0])}/></label></div></div></div></article></section>
      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{notice}</p>}
      {parsed.length > 0 && <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#c9d8ce] bg-[#eef4ef] p-5"><div><p className="text-sm font-semibold">{fileName}: {parsed.length} valid rows ready</p><p className="mt-1 text-xs text-slate-600">Rows update only when both FunLoc and DurationWeeks match; other variants remain intact.</p></div><div className="flex gap-2"><button onClick={() => setParsed([])} className="rounded-lg px-3 py-2 text-xs text-slate-600">Cancel</button><button disabled={busy} onClick={() => void confirmImport()} className="rounded-lg bg-[#183b35] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Import routine variants</button></div></section>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold">Routine records</h2><p className="mt-1 text-xs text-slate-400">Duration is decimal hours converted to minutes; DurationWeeks only selects the routine variant.</p></div><div className="flex flex-wrap items-center gap-2">{selectedIds.size > 0 && <><span className="text-xs text-slate-500">{selectedIds.size} selected</span><button type="button" onClick={() => setSelectedIds(new Set())} className="rounded-lg px-3 py-2 text-xs text-slate-500 hover:bg-slate-100">Clear</button><button type="button" disabled={busy} onClick={() => setPendingDelete(rows.filter((r) => selectedIds.has(r.id)))} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">Delete selected</button></>}<input aria-label="Search routine records" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search area, FunLoc or weeks…" className="rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#527268]"/></div></div><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead className="bg-[#fafbf9] text-[10px] uppercase tracking-wider text-slate-400"><tr><th className="w-12 px-5 py-3"><input type="checkbox" aria-label="Select all visible routine records" checked={allFilteredSelected} ref={(el) => { if (el) el.indeterminate = !allFilteredSelected && someFilteredSelected; }} onChange={toggleAllFiltered} disabled={!filtered.length} className="accent-[#183b35]"/></th>{["Area", "Functional location (FunLoc)", "Duration weeks", "Duration", ""].map((x) => <th key={x} className="px-5 py-3 font-semibold">{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{filtered.map((r) => <tr key={r.id} className={selectedIds.has(r.id) ? "bg-[#f3f7f4]" : undefined}><td className="w-12 px-5 py-3"><input type="checkbox" aria-label={`Select routine ${r.functionalLocation}`} checked={selectedIds.has(r.id)} onChange={() => toggleOne(r.id)} className="accent-[#183b35]"/></td><td className="px-5 py-3 font-medium">{r.area}</td><td className="px-5 py-3 font-mono">{r.functionalLocation}</td><td className="px-5 py-3">{r.durationWeeks}</td><td className="px-5 py-3">{r.durationMinutes ?? "—"} min</td><td className="px-5 py-3 text-right"><div className="inline-flex gap-1"><button type="button" aria-label={`Edit routine ${r.functionalLocation}`} title="Edit routine" onClick={() => setEditing(r)} className="inline-grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-[#183b35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#527268]"><HugeiconsIcon icon={PencilEdit02Icon} size={18} strokeWidth={1.7} /></button><button type="button" aria-label={`Delete routine ${r.functionalLocation}`} title="Delete routine" onClick={() => setPendingDelete([r])} className="inline-grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4"><path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16m-10 4v6m4-6v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg></button></div></td></tr>)}{!filtered.length && <tr><td colSpan={5} className="px-5 py-12 text-center text-slate-400">No routine master records yet. Import the routine workbook to begin.</td></tr>}</tbody></table></div><p className="border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400">Showing {filtered.length} of {rows.length} records</p></section>
    </main></div>
    <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => { if (!open && !busy) setPendingDelete(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete routine record?</AlertDialogTitle>
          <AlertDialogDescription>{pendingDelete?.length === 1 ? `${pendingDelete[0].functionalLocation} (${pendingDelete[0].area}) will be removed from the routine reference.` : `${pendingDelete?.length ?? 0} routine records will be removed from the routine reference.`} Existing plans keep their saved sections and items.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void confirmDelete(); }} className="bg-red-600 text-white hover:bg-red-700">{busy ? "Deleting…" : pendingDelete?.length === 1 ? "Delete record" : `Delete ${pendingDelete?.length ?? 0} records`}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {editing && <div className="fixed inset-0 z-30 grid place-items-center bg-slate-950/35 p-4"><section role="dialog" aria-modal="true" aria-labelledby="routine-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"><h2 id="routine-title" className="text-xl font-semibold">{editing.id ? "Edit" : "Add"} routine master</h2><p className="mt-1 text-xs text-slate-500">Changes here affect future routine matching and duration suggestions.</p><form action={save} className="mt-6 grid gap-4"><label className="grid gap-1.5 text-xs font-medium text-slate-600">Area<input name="area" required defaultValue={editing.area} className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"/></label><label className="grid gap-1.5 text-xs font-medium text-slate-600">Functional location (FunLoc)<input name="location" required defaultValue={editing.functionalLocation} className="rounded-lg border border-slate-200 px-3 py-2.5 font-mono text-sm"/></label><label className="grid gap-1.5 text-xs font-medium text-slate-600">Total duration (whole weeks; used only to match SAP) <input name="durationWeeks" type="number" min="1" step="1" required defaultValue={editing.durationWeeks} className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"/></label><label className="grid gap-1.5 text-xs font-medium text-slate-600">Duration (hours for editing; saved as minutes)<input name="hours" type="number" min="0.01" step="0.01" required defaultValue={editing.durationMinutes !== null ? (editing.durationMinutes / 60).toFixed(2) : ""} className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"/></label><div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setEditing(null)} className="rounded-lg px-4 py-2 text-xs text-slate-500">Cancel</button><button disabled={busy} className="rounded-lg bg-[#183b35] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Save changes</button></div></form></section></div>}
  </div>;
}
