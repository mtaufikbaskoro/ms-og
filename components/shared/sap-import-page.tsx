"use client";

import { useEffect, useMemo, useState } from "react";
import { signOut } from "@/app/actions";
import { importSapOrders, listImportPlans, type SapImportRow } from "@/app/dashboard/sap-import/actions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";

type Plan = Awaited<ReturnType<typeof listImportPlans>>[number];
type PreviewRow = SapImportRow & { area: string; durationMinutes: number | null; issue: string; duplicate: boolean };
const field = (row: Record<string, unknown>, ...keys: string[]) => {
  const key = Object.keys(row).find((candidate) => keys.includes(candidate.trim().toLowerCase()));
  return key ? String(row[key] ?? "").trim() : "";
};

export function SapImportPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planId, setPlanId] = useState("");
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [filename, setFilename] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof importSapOrders>> | null>(null);

  useEffect(() => { void listImportPlans().then((value) => { setPlans(value); if (value[0]) setPlanId(value[0].id); }).catch((e) => setError(e instanceof Error ? e.message : "Could not load draft plans.")); }, []);
  const counts = useMemo(() => ({ missing: rows.filter((r) => r.issue).length, duplicates: rows.filter((r) => r.duplicate).length, unmatched: new Set(rows.filter((r) => r.location && !r.area).map((r) => r.location)).size, orders: new Set(rows.filter((r) => r.order).map((r) => r.order)).size }), [rows]);

  async function parse(file?: File) {
    setError(""); setResult(null); setRows([]);
    if (!file) return;
    setFilename(file.name); setBusy(true);
    try {
      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.worksheets[0];
      if (!sheet || sheet.rowCount < 2) throw new Error("The workbook has no data rows.");
      const headers: string[] = [];
      sheet.getRow(1).eachCell((cell, index) => { headers[index] = String(cell.value ?? "").trim(); });
      const parsed: SapImportRow[] = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const data: Record<string, unknown> = {};
        headers.forEach((header, index) => { if (header) data[header] = row.getCell(index).text.trim(); });
        if (Object.values(data).some(Boolean)) parsed.push({ rowNumber, order: field(data, "order", "order number"), type: field(data, "order type", "type"), description: field(data, "description", "short text"), location: field(data, "functional location", "funcloc", "fun loc"), basicStart: field(data, "bsc start", "basic start"), basicFinish: field(data, "basic fin.", "basic fin", "bsc finish", "basic finish"), status: field(data, "system status", "status") });
      });
      if (!parsed.length) throw new Error("No work-order rows were found. Check that the first row contains column headers.");
      const routines = await (await import("@/app/dashboard/master-data/actions")).listMasterData();
       const routineByKey = new Map(routines.routines.map((r) => [`${r.functionalLocation.trim().toUpperCase()}\u0000${r.durationWeeks}`, r]));
      const seen = new Set<string>();
      setRows(parsed.map((row) => {
         const durationWeeks = Number(row.description.match(/(\d+)\s*WK\b/i)?.[1]);
          const hasDurationWeeks = Number.isInteger(durationWeeks) && durationWeeks > 0;
          const routine = row.location
            ? hasDurationWeeks
              ? routineByKey.get(`${row.location.toUpperCase()}\u0000${durationWeeks}`)
              : routines.routines.find((item) => item.functionalLocation.trim().toUpperCase() === row.location.toUpperCase())
            : undefined;
         const duplicate = !!row.order && seen.has(row.order);
        if (row.order) seen.add(row.order);
          return { ...row, durationWeeks: hasDurationWeeks ? durationWeeks : null, area: routine?.area ?? "", durationMinutes: hasDurationWeeks ? routine?.durationMinutes ?? null : null, issue: !row.order || !row.description ? "Order number and description are required" : "", duplicate };
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read this workbook."); }
    finally { setBusy(false); }
  }

  async function confirmImport() {
    setBusy(true); setError("");
    try { setResult(await importSapOrders(planId, rows)); }
    catch (e) { setError(e instanceof Error ? e.message : "Import failed. No changes were committed."); }
    finally { setBusy(false); }
  }

  return <div className="min-h-screen bg-[#f5f6f4] text-slate-900"><DashboardSidebar active="sap-import"/><div className="lg:pl-60">
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8"><p className="text-xs text-slate-400">Maintenance <span className="mx-2">/</span><span className="font-medium text-slate-700">Import SAP data</span></p><form action={signOut}><button className="text-xs font-medium text-slate-500 hover:text-slate-900" type="submit">Sign out</button></form></header>
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10"><div className="mb-8"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#527268]">Weekly planning</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Import SAP work orders</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Review this week’s SAP selection, match routine references, then add eligible orders to a draft plan.</p></div>
      {result && <section role="status" aria-live="polite" className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold text-emerald-950">Import completed</h2><p className="mt-1 text-xs text-emerald-800">{result.outcomes.filter((x) => x.status === "added").length} added · {result.outcomes.filter((x) => x.status === "updated").length} updated · {result.outcomes.filter((x) => x.status === "unchanged").length} unchanged · {result.outcomes.filter((x) => x.status === "rejected" || x.status === "duplicate").length} skipped</p></div><button type="button" onClick={() => setResult(null)} className="text-xs font-medium text-emerald-800 underline">Dismiss</button></div>{result.unmatchedLocations.length > 0 && <p className="mt-2 text-xs text-emerald-800">Unmatched locations (imported without section): {result.unmatchedLocations.join(", ")}</p>}<details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-emerald-900">View row-by-row results</summary><ul className="mt-2 max-h-48 space-y-1 overflow-auto text-xs text-emerald-950">{result.outcomes.map((o) => <li key={`${o.rowNumber}-${o.status}`}>Excel row {o.rowNumber} · SAP order {o.order || "(missing)"}: <span className="font-semibold">{o.status}</span>{o.reason ? ` — ${o.reason}` : ""}</li>)}</ul></details></section>}
      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]"><div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"><h2 className="text-sm font-semibold">Target draft plan</h2><select aria-label="Target draft plan" value={planId} onChange={(e) => setPlanId(e.target.value)} className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm" disabled={!plans.length || busy}><option value="">{plans.length ? "Choose a plan" : "No draft plans available"}</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.title} · Week {p.weekNumber}, {p.year}</option>)}</select>
        <h2 className="mt-7 text-sm font-semibold">Choose weekly SAP export</h2><p className="mt-1 text-xs leading-5 text-slate-500">Excel workbook (.xlsx). SAP basic dates and status remain source information.</p>
        <label className="mt-4 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#fafbf9] px-5 text-center hover:border-[#527268] focus-within:ring-2 focus-within:ring-[#527268]"><span className="text-sm font-semibold text-slate-700">{busy ? "Working…" : filename || "Select a workbook to preview"}</span><span className="mt-2 text-xs text-slate-400">Browse files · .xlsx format</span><input aria-label="Select SAP workbook" type="file" accept=".xlsx" disabled={busy} onChange={(e) => void parse(e.target.files?.[0])} className="sr-only"/></label>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>}
        {rows.length > 0 && <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><p className="text-xs text-slate-500">{rows.length} rows · {filename}</p><button type="button" onClick={() => { setRows([]); setFilename(""); setResult(null); }} className="text-xs font-medium text-slate-500 hover:text-slate-900">Clear</button></div>}
      </div><aside className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-sm font-semibold">Import review</h2><dl className="mt-5 space-y-3 text-xs"><div className="flex justify-between"><dt className="text-slate-500">Rows</dt><dd className="font-semibold">{rows.length}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Unique orders</dt><dd className="font-semibold">{counts.orders}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Missing required values</dt><dd className="font-semibold text-amber-700">{counts.missing}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Duplicate rows</dt><dd className="font-semibold text-amber-700">{counts.duplicates}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Unmatched locations</dt><dd className="font-semibold text-amber-700">{counts.unmatched}</dd></div></dl>
        <button type="button" disabled={!planId || !rows.length || busy || rows.every((r) => r.issue || r.duplicate)} onClick={() => void confirmImport()} className="mt-6 w-full rounded-lg bg-[#183b35] px-4 py-3 text-sm font-semibold text-white hover:bg-[#24554b] disabled:cursor-not-allowed disabled:opacity-40">{busy ? "Importing…" : "Confirm import"}</button><p className="mt-3 text-[11px] leading-5 text-slate-400">Invalid and repeated rows are skipped. Unmatched locations are imported without a guessed section.</p></aside></section>
      {rows.length > 0 && <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold">Work-order preview</h2><p className="mt-1 text-xs text-slate-400">Routine matches suggest the plan section and standard duration.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-xs"><thead className="bg-[#fafbf9] text-[10px] uppercase tracking-wider text-slate-400"><tr>{["Row", "SAP order", "Description", "Functional location", "Routine area", "Duration min", "Validation"].map((x) => <th key={x} className="px-4 py-3 font-semibold">{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.map((r) => <tr key={r.rowNumber}><td className="px-4 py-3 text-slate-400">{r.rowNumber}</td><td className="px-4 py-3 font-mono">{r.order || "—"}</td><td className="px-4 py-3">{r.description || "—"}</td><td className="px-4 py-3 font-mono">{r.location || "—"}</td><td className="px-4 py-3">{r.area || (r.location ? "Unmatched" : "—")}</td><td className="px-4 py-3">{r.durationMinutes ?? "—"}</td><td className="px-4 py-3">{r.issue || (r.duplicate ? "Duplicate in file" : r.location && !r.area ? "Review: no routine match" : "Ready")}</td></tr>)}</tbody></table></div></section>}
    </main></div></div>;
}
