"use client";

import { useMemo, useState } from "react";
import { signOut } from "@/app/actions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";

type SapRow = { order: string; type: string; description: string; location: string; basicStart: string; basicFinish: string; status: string };
const field = (row: Record<string, unknown>, ...keys: string[]) => {
  const key = Object.keys(row).find((candidate) => keys.includes(candidate.trim().toLowerCase()));
  return key ? String(row[key] ?? "").trim() : "";
};

export function SapImportPage() {
  const [rows, setRows] = useState<SapRow[]>([]);
  const [filename, setFilename] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const counts = useMemo(() => ({ missing: rows.filter((r) => !r.order || !r.description).length, locations: new Set(rows.filter((r) => r.location).map((r) => r.location)).size, orders: new Set(rows.filter((r) => r.order).map((r) => r.order)).size }), [rows]);

  async function parse(file?: File) {
    setError(""); setRows([]);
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
      const parsed: SapRow[] = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const data: Record<string, unknown> = {};
        headers.forEach((header, index) => { if (header) data[header] = row.getCell(index).text.trim(); });
        if (Object.values(data).some(Boolean)) parsed.push({
          order: field(data, "order", "order number"), type: field(data, "order type", "type"),
          description: field(data, "description", "short text"), location: field(data, "functional location", "funcloc", "fun loc"),
          basicStart: field(data, "basic start"), basicFinish: field(data, "basic fin.", "basic finish"), status: field(data, "system status", "status"),
        });
      });
      if (!parsed.length) throw new Error("No work-order rows were found. Check that the first row contains column headers.");
      setRows(parsed);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read this workbook."); }
    finally { setBusy(false); }
  }

  return <div className="min-h-screen bg-[#f5f6f4] text-slate-900"><DashboardSidebar active="sap-import"/><div className="lg:pl-60">
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8"><p className="text-xs text-slate-400">Maintenance <span className="mx-2">/</span><span className="font-medium text-slate-700">Import SAP data</span></p><form action={signOut}><button className="text-xs font-medium text-slate-500 hover:text-slate-900" type="submit">Sign out</button></form></header>
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10"><div className="mb-8"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#527268]">Weekly planning</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Import SAP work orders</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Upload the weekly SAP selection to review its work orders before they are added to a maintenance plan.</p></div>
      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]"><div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"><div className="flex items-start gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#eaf1ed] text-lg text-[#183b35]">⇧</span><div><h2 className="text-sm font-semibold">Choose weekly SAP export</h2><p className="mt-1 text-xs leading-5 text-slate-500">Excel workbook (.xlsx). Order identifiers are read as text; basic dates remain source details.</p></div></div>
        <label className="mt-7 flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#fafbf9] px-5 text-center transition hover:border-[#527268] hover:bg-[#f5f8f5] focus-within:ring-2 focus-within:ring-[#527268]"><span className="text-sm font-semibold text-slate-700">{busy ? "Reading workbook…" : filename || "Select a workbook to preview"}</span><span className="mt-2 text-xs text-slate-400">Browse files · .xlsx format</span><input aria-label="Select SAP workbook" type="file" accept=".xlsx" disabled={busy} onChange={(e) => void parse(e.target.files?.[0])} className="sr-only"/></label>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>}
        {rows.length > 0 && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><p className="text-xs text-slate-500">Preview ready · {rows.length} rows parsed</p><button type="button" onClick={() => { setRows([]); setFilename(""); }} className="text-xs font-medium text-slate-500 hover:text-slate-900">Clear file</button></div>}
      </div><aside className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-sm font-semibold">Import checklist</h2><ul className="mt-5 space-y-4 text-xs leading-5 text-slate-500"><li><span className="font-medium text-slate-800">1. Select a plan</span><br/>Choose the draft plan for this week&apos;s work.</li><li><span className="font-medium text-slate-800">2. Review the preview</span><br/>Check duplicates, required values, and routine matches.</li><li><span className="font-medium text-slate-800">3. Confirm import</span><br/>Nothing is written until import confirmation is available.</li></ul><div className="mt-6 rounded-xl bg-[#f5f7f4] p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Current preview</p><dl className="mt-3 space-y-2 text-xs"><div className="flex justify-between"><dt className="text-slate-500">Rows</dt><dd className="font-semibold">{rows.length}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Unique order numbers</dt><dd className="font-semibold">{counts.orders}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Missing order / description</dt><dd className={`font-semibold ${counts.missing ? "text-amber-700" : ""}`}>{counts.missing}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Functional locations</dt><dd className="font-semibold">{counts.locations}</dd></div></dl></div></aside></section>
      {rows.length > 0 && <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold">Work-order preview</h2><p className="mt-1 text-xs text-slate-400">Source dates and status are shown for review only; they do not set the plan schedule.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-[#fafbf9] text-[10px] uppercase tracking-wider text-slate-400"><tr>{["Row", "SAP order", "Type", "Description", "Functional location", "Basic start", "Basic finish", "Validation"].map((x) => <th key={x} className="px-4 py-3 font-semibold">{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.map((r, i) => <tr key={`${r.order}-${i}`} className="hover:bg-slate-50"><td className="px-4 py-3 text-slate-400">{i + 2}</td><td className="px-4 py-3 font-mono">{r.order || "—"}</td><td className="px-4 py-3">{r.type || "—"}</td><td className="max-w-xs px-4 py-3">{r.description || "—"}</td><td className="px-4 py-3 font-mono">{r.location || "—"}</td><td className="px-4 py-3">{r.basicStart || "—"}</td><td className="px-4 py-3">{r.basicFinish || "—"}</td><td className="px-4 py-3">{!r.order || !r.description ? <span className="text-amber-700">Missing required value</span> : "Ready to review"}</td></tr>)}</tbody></table></div><p className="border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400">{counts.orders < rows.filter((r) => r.order).length ? "Duplicate order numbers detected in this file." : "No duplicate SAP order numbers detected."} Import writes are not enabled until a target-plan and confirmation flow is connected.</p></section>}
    </main></div></div>;
}
