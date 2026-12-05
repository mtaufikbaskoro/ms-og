import type { listPlansForReview } from "@/app/dashboard/plan-approval/actions";

type Plan = Awaited<ReturnType<typeof listPlansForReview>>[number];

const hours = Array.from({ length: 17 }, (_, index) => 7 + index);
const breakHours = [12, 19];
const pad = (value: number) => String(value).padStart(2, "0");
const hourLabel = (hour: number) => `${pad(hour)}:00-${pad(hour + 1 === 24 ? 0 : hour + 1)}:00`;
const headers = ["NO", "Type WO", "NOMOR WORK ORDER", "DESCRIPTION WORK ORDER", "FUNCLOCK LOCATION", "TEAM LEADER", "DUR. (MIN)", "DUR. (HOUR)", "PIC EXECUTION", ...hours.map((hour) => (breakHours.includes(hour) ? `${hourLabel(hour)}\nISTIRAHAT` : hourLabel(hour))), "ACT. TIME", "Hari", "Tanggal", "NOTE"];
const firstHourColumn = 10;
const hariColumn = firstHourColumn + hours.length + 1;
const thin = { style: "thin" as const, color: { argb: "FFCBD5E1" } };
const border = { top: thin, left: thin, bottom: thin, right: thin };

function toMinutes(time: string) {
  const [hour, minute] = time.slice(0, 5).split(":").map(Number);
  return hour * 60 + minute;
}

function dayOf(value: string) {
  return value.slice(0, 10);
}

function formatDate(day: string) {
  const [year, month, date] = day.split("-");
  return `${date}-${month}-${year}`;
}

function weekdayOf(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", timeZone: "UTC" });
}

type Block = { name: string; teamLeader: string; items: Plan["items"]; additional: Plan["items"] };

function blocksOf(plan: Plan): Block[] {
  const blocks: Block[] = plan.sections.map((section) => ({
    name: section.name,
    teamLeader: section.teamLeader?.name ?? "",
    items: plan.items.filter((item) => !item.isAdditional && item.sectionId === section.id),
    additional: plan.items.filter((item) => item.isAdditional && item.sectionId === section.id),
  }));
  const uncategorized = plan.items.filter((item) => !item.sectionId || !plan.sections.some((section) => section.id === item.sectionId));
  const unassignedAdditional = uncategorized.filter((item) => item.isAdditional);
  const unassigned = uncategorized.filter((item) => !item.isAdditional);
  if (unassigned.length) blocks.push({ name: "Tanpa kategori", teamLeader: "", items: unassigned, additional: [] });
  if (unassignedAdditional.length) blocks.push({ name: "", teamLeader: "", items: [], additional: unassignedAdditional });
  return blocks.filter((block) => block.items.length || block.additional.length);
}

export async function exportPlanWorkbook(plan: Plan) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`WK ${plan.weekNumber}`);
  const lastColumn = headers.length;
  const markBreaks = (row: { getCell: (column: number) => { fill: unknown } }) => {
    hours.forEach((hour, index) => {
      if (breakHours.includes(hour)) row.getCell(firstHourColumn + index).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } };
    });
  };

  sheet.addRow([`Rencana Maintenance WK ${plan.weekNumber}`]);
  sheet.mergeCells(1, 1, 1, lastColumn);
  sheet.getCell(1, 1).font = { bold: true, size: 14 };

  const groupRow = sheet.addRow(headers.map((_, index) => (index >= firstHourColumn - 1 && index < hariColumn - 1 ? "TIME EXECUTION" : "")));
  sheet.mergeCells(groupRow.number, firstHourColumn, groupRow.number, hariColumn - 1);
  groupRow.font = { bold: true };
  groupRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E5E0" } };
  });

  sheet.addRow(headers);
  const headerRow = sheet.getRow(3);
  headerRow.font = { bold: true };
  headerRow.height = 32;
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E5E0" } };
  });
  markBreaks(headerRow);

  let no = 0;
  const addItemRows = (items: Plan["items"], teamLeader: string) => {
    for (const item of items) {
      no++;
      const rowNumber = sheet.rowCount + 1;
      const minutes = item.durationMinutes ?? item.workOrder?.durationMinutes ?? null;
      const executor = item.assignments.find((assignment) => assignment.role === "EXECUTOR")?.employee?.name ?? "";
      const days = [...new Set(item.scheduleSlots.map((slot) => dayOf(slot.executionDate)))].sort();
      const notes = [item.notes, ...item.scheduleSlots.map((slot) => slot.notes)].filter(Boolean).join("; ");

      const row = sheet.addRow([
        no,
        item.isAdditional ? item.workOrderType ?? "" : item.workOrder?.type ?? "",
        item.isAdditional ? "" : item.workOrder?.number ?? "",
        item.customTitle || item.description || item.workOrder?.description || "",
        item.functionalLocation || item.workOrder?.functionalLocation || "",
        teamLeader,
        minutes ?? "",
        minutes ? { formula: `G${rowNumber}/60`, result: Math.round((minutes / 60) * 100) / 100 } : "",
        executor,
        ...hours.map(() => ""),
        "",
        days.map(weekdayOf).join(", "),
        days.map(formatDate).join(", "),
        notes,
      ]);

      markBreaks(row);

      for (const slot of item.scheduleSlots) {
        if (!slot.startTime) continue;
        const start = toMinutes(slot.startTime);
        let end = slot.endTime ? toMinutes(slot.endTime) : start + 60;
        if (end <= start) end = 24 * 60;
        hours.forEach((hour, index) => {
          if (breakHours.includes(hour)) return;
          if (start < (hour + 1) * 60 && end > hour * 60) {
            row.getCell(firstHourColumn + index).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF183B35" } };
          }
        });
      }
    }
  };

  const addTitleRow = (title: string, color: string) => {
    const titleRow = sheet.addRow([title]);
    sheet.mergeCells(titleRow.number, 1, titleRow.number, lastColumn);
    titleRow.font = { bold: true };
    titleRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } };
  };

  for (const block of blocksOf(plan)) {
    if (block.name) addTitleRow(block.name, "FFF3F7F4");
    addItemRows(block.items, block.teamLeader);
    if (block.additional.length) {
      addTitleRow("Pekerjaan Tambahan", "FFFDE68A");
      addItemRows(block.additional, block.teamLeader);
    }
  }

  sheet.columns = headers.map((_, index) => {
    if (index === 0) return { width: 6 };
    if (index === 1) return { width: 10 };
    if (index === 2) return { width: 16 };
    if (index === 3) return { width: 46 };
    if (index === 4) return { width: 24 };
    if (index === 5) return { width: 16 };
    if (index === 6 || index === 7) return { width: 11 };
    if (index === 8) return { width: 20 };
    if (index >= firstHourColumn - 1 && index < firstHourColumn - 1 + hours.length && breakHours.includes(hours[index - firstHourColumn + 1])) return { width: 12 };
    if (index >= firstHourColumn - 1 && index < hariColumn - 1) return { width: 7 };
    if (index === hariColumn - 1) return { width: 12 };
    if (index === hariColumn) return { width: 13 };
    return { width: 28 };
  });

  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber);
    row.eachCell({ includeEmpty: true }, (cell, column) => {
      cell.border = border;
      const centered = column === 1 || column === 7 || column === 8 || (column >= firstHourColumn && column < hariColumn);
      cell.alignment = { vertical: "middle", wrapText: column === 4 || column === lastColumn || rowNumber === 3, horizontal: centered ? "center" : "left" };
      if (column === 8 && rowNumber > 3) cell.numFmt = "0.00";
    });
  }

  sheet.views = [{ state: "frozen", xSplit: 0, ySplit: 3 }];

  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `Rencana Maintenance WK ${plan.weekNumber} ${plan.year}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}
