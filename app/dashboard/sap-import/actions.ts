"use server";

import { revalidatePath } from "next/cache";
import { hasDashboardAccess } from "@/app/actions";
import { db } from "@/src/prisma/db";

export type SapImportRow = {
  rowNumber: number;
  order: string;
  type: string;
  description: string;
  location: string;
  basicStart: string;
  basicFinish: string;
  status: string;
};

async function requireAccess() {
  if (!(await hasDashboardAccess())) throw new Error("Unauthorized");
}

export async function listImportPlans() {
  await requireAccess();
  const plans = await db.orm.public.MaintenancePlan.all();
  return plans.filter((plan) => plan.status === "DRAFT").sort((a, b) => b.year - a.year || b.weekNumber - a.weekNumber);
}

export async function importSapOrders(planId: string, rows: SapImportRow[]) {
  await requireAccess();
  if (!planId || !rows.length) throw new Error("Choose a draft plan and provide valid rows.");

  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  if (!plan || plan.status !== "DRAFT") throw new Error("The selected plan is unavailable or is no longer a draft.");

  const valid: SapImportRow[] = [];
  const seen = new Set<string>();
  const duplicateRows = new Set<number>();
  const rejected: Array<{ rowNumber: number; reason: string }> = [];
  for (const row of rows) {
    const order = String(row.order ?? "").trim();
    const description = String(row.description ?? "").trim();
    if (!order || !description) {
      rejected.push({ rowNumber: row.rowNumber, reason: "Order number and description are required." });
      continue;
    }
    if (seen.has(order)) {
      duplicateRows.add(row.rowNumber);
      continue;
    }
    seen.add(order);
    valid.push({ ...row, order, description, location: String(row.location ?? "").trim() });
  }

  const [routines, existingOrders, existingItems, sections] = await Promise.all([
    db.orm.public.RoutineMaster.all(),
    db.orm.public.WorkOrder.all(),
    db.orm.public.PlanItem.all(),
    db.orm.public.PlanSection.all(),
  ]);
  const routineByLocation = new Map(routines.map((r) => [r.functionalLocation.trim().toUpperCase(), r]));
  const ordersByNumber = new Map(existingOrders.map((o) => [o.number, o]));
  const itemsByOrderId = new Map(existingItems.filter((item) => item.planId === planId && item.workOrderId).map((item) => [item.workOrderId!, item]));
  const sectionByName = new Map(sections.filter((s) => s.planId === planId).map((s) => [s.name.toLowerCase(), s]));
  const outcomes: Array<{ rowNumber: number; order: string; status: "added" | "updated" | "unchanged" | "rejected" | "duplicate"; reason?: string }> = [];

  for (const row of rows) {
    if (duplicateRows.has(row.rowNumber)) outcomes.push({ rowNumber: row.rowNumber, order: row.order, status: "duplicate", reason: "Repeated order number in this file." });
    else {
      const failure = rejected.find((item) => item.rowNumber === row.rowNumber);
      if (failure) outcomes.push({ rowNumber: row.rowNumber, order: row.order, status: "rejected", reason: failure.reason });
    }
  }

  await db.transaction(async (tx) => {
    for (const row of valid) {
      const routine = row.location ? routineByLocation.get(row.location.toUpperCase()) : undefined;
      let sectionId: string | null = null;
      if (routine) {
        let section = sectionByName.get(routine.area.toLowerCase());
        if (!section) {
          section = await tx.orm.public.PlanSection.create({ planId, parentId: null, name: routine.area, type: "AREA", sortOrder: sectionByName.size });
          sectionByName.set(routine.area.toLowerCase(), section);
        }
        sectionId = section.id;
      }

      const nextOrder = {
        number: row.order,
        type: row.type || null,
        description: row.description,
        functionalLocation: row.location || null,
        durationMinutes: routine?.durationMinutes ?? null,
      };
      const currentOrder = ordersByNumber.get(row.order);
      const needsUpdate = currentOrder && (currentOrder.type !== nextOrder.type || currentOrder.description !== nextOrder.description || currentOrder.functionalLocation !== nextOrder.functionalLocation || (routine && currentOrder.durationMinutes !== routine.durationMinutes));
      const workOrder = currentOrder
        ? needsUpdate ? await tx.orm.public.WorkOrder.where({ id: currentOrder.id }).update(nextOrder) : currentOrder
        : await tx.orm.public.WorkOrder.create(nextOrder);
      if (!workOrder) throw new Error(`Could not save SAP order ${row.order}.`);
      ordersByNumber.set(row.order, workOrder);

      const existingItem = itemsByOrderId.get(workOrder.id);
      if (!existingItem) {
        const item = await tx.orm.public.PlanItem.create({
          planId, sectionId, workOrderId: workOrder.id, sortOrder: itemsByOrderId.size,
          customTitle: null, description: row.description, functionalLocation: row.location || null,
          durationMinutes: routine?.durationMinutes ?? null,
          basicStart: row.basicStart || null, basicFinish: row.basicFinish || null,
          isAdditional: false, notes: null,
        });
        itemsByOrderId.set(workOrder.id, item);
        outcomes.push({ rowNumber: row.rowNumber, order: row.order, status: "added" });
      } else {
        const changed = existingItem.sectionId !== sectionId || existingItem.description !== row.description || existingItem.functionalLocation !== (row.location || null) || (routine && existingItem.durationMinutes !== routine.durationMinutes) || existingItem.basicStart !== (row.basicStart || null) || existingItem.basicFinish !== (row.basicFinish || null);
        if (changed) {
          await tx.orm.public.PlanItem.where({ id: existingItem.id }).update({
            sectionId, description: row.description, functionalLocation: row.location || null,
            durationMinutes: routine?.durationMinutes ?? existingItem.durationMinutes,
            basicStart: row.basicStart || null, basicFinish: row.basicFinish || null,
          });
          outcomes.push({ rowNumber: row.rowNumber, order: row.order, status: "updated" });
        } else outcomes.push({ rowNumber: row.rowNumber, order: row.order, status: "unchanged" });
      }
    }
  });

  revalidatePath("/dashboard/plan-approval");
  return { outcomes, unmatchedLocations: [...new Set(valid.filter((r) => r.location && !routineByLocation.has(r.location.toUpperCase())).map((r) => r.location))] };
}
