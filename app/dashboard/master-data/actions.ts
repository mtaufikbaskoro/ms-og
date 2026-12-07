"use server";

import { hasDashboardAccess } from "@/app/actions";
import { db } from "@/src/prisma/db";

export type EmployeeRecord = {
  id: string;
  employeeNo: string;
  name: string;
  department: string | null;
  position: string | null;
  isActive: boolean;
};

export type WorkOrderRecord = {
  id: string;
  number: string;
  type: string | null;
  description: string;
  functionalLocation: string | null;
  durationMinutes: number | null;
};

export type RoutineRecord = {
  id: string;
  functionalLocation: string;
  area: string;
  durationWeeks: number;
  durationMinutes: number | null;
};

export type PlanRecord = {
  id: string;
  title: string;
  weekNumber: number;
  year: number;
  startDate: string;
  endDate: string;
  status: string;
  notes: string | null;
};

async function requireAccess() {
  if (!(await hasDashboardAccess())) throw new Error("Unauthorized");
}

export async function listMasterData() {
  await requireAccess();
  const [employees, workOrders, routines] = await Promise.all([
    db.orm.public.Employee.all(),
    db.orm.public.WorkOrder.all(),
    db.orm.public.RoutineMaster.all(),
  ]);
  return { employees, workOrders, routines };
}

export async function listPlans() {
  await requireAccess();
  return db.orm.public.MaintenancePlan.all();
}

function isoWeekDates(year: number, weekNumber: number) {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const weekday = jan4.getUTCDay() || 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - weekday + 1 + (weekNumber - 1) * 7);
  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);
  if (thursday.getUTCFullYear() !== year) return null;
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { monday, sunday };
}

export async function savePlan(input: Omit<PlanRecord, "id" | "status"> & { id?: string }) {
  await requireAccess();
  const title = input.title.trim();
  if (!title) throw new Error("Plan title is required.");
  if (!Number.isInteger(input.year) || input.year < 2000 || input.year > 2200) throw new Error("Enter a valid plan year.");
  if (!Number.isInteger(input.weekNumber) || input.weekNumber < 1 || input.weekNumber > 53) throw new Error("ISO week must be between 1 and 53.");
  const expected = isoWeekDates(input.year, input.weekNumber);
  if (!expected) throw new Error(`Week ${input.weekNumber} does not exist in ${input.year}.`);
  const startDate = typeof input.startDate === "string" ? input.startDate.slice(0, 10) : new Date(input.startDate).toISOString().slice(0, 10);
  const endDate = typeof input.endDate === "string" ? input.endDate.slice(0, 10) : new Date(input.endDate).toISOString().slice(0, 10);
  const isoDate = (value: Date) => value.toISOString().slice(0, 10);
  if (startDate !== isoDate(expected.monday) || endDate !== isoDate(expected.sunday)) {
    throw new Error(`Dates must match ISO week ${input.weekNumber}: ${isoDate(expected.monday)} to ${isoDate(expected.sunday)}.`);
  }
  const values = { title, weekNumber: input.weekNumber, year: input.year, startDate, endDate, notes: input.notes?.trim() || null };
  if (input.id) {
    const record = await db.orm.public.MaintenancePlan.where({ id: input.id }).update(values);
    if (!record) throw new Error("Plan not found.");
    return record;
  }
  return db.orm.public.MaintenancePlan.create(values);
}

export async function deletePlan(id: string) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id }).first();
  if (!plan) throw new Error("Plan not found.");
  if (plan.status !== "DRAFT") throw new Error("Only draft plans can be deleted.");
  await db.orm.public.MaintenancePlan.where({ id }).delete();
}

export async function saveRoutine(input: Omit<RoutineRecord, "id"> & { id?: string }) {
  await requireAccess();
  const functionalLocation = input.functionalLocation.trim();
  const area = input.area.trim();
  if (!functionalLocation || !area) throw new Error("Functional location and area are required.");
  if (!Number.isInteger(input.durationWeeks) || input.durationWeeks <= 0) throw new Error("Total duration in weeks must be a positive whole number.");
  if (input.durationMinutes !== null && (!Number.isInteger(input.durationMinutes) || input.durationMinutes <= 0)) {
    throw new Error("Duration must be a positive whole number of minutes.");
  }
  const values = {
    functionalLocation,
    area,
    durationWeeks: input.durationWeeks,
    durationMinutes: input.durationMinutes,
  };
  if (input.id) {
    const record = await db.orm.public.RoutineMaster.where({ id: input.id }).update(values);
    if (!record) throw new Error("Routine record not found.");
    return record;
  }
  return db.orm.public.RoutineMaster.create(values);
}

export async function importRoutines(input: Array<Omit<RoutineRecord, "id">>) {
  await requireAccess();
  if (!input.length) throw new Error("The workbook contains no routine rows.");
  const existing = await db.orm.public.RoutineMaster.all();
  const byKey = new Map(existing.map((item) => [`${item.durationWeeks}\u0000${item.functionalLocation.trim().toUpperCase()}`, item]));
  let added = 0;
  let updated = 0;
  for (const row of input) {
    const functionalLocation = row.functionalLocation.trim();
    const area = row.area.trim();
    if (!functionalLocation || !area) continue;
    if (!Number.isInteger(row.durationWeeks) || row.durationWeeks <= 0) continue;
    const key = `${row.durationWeeks}\u0000${functionalLocation.toUpperCase()}`;
    const current = byKey.get(key);
    const values = { functionalLocation, area, durationWeeks: row.durationWeeks, durationMinutes: row.durationMinutes };
    if (current) {
      await db.orm.public.RoutineMaster.where({ id: current.id }).update(values);
      updated++;
    } else {
      const created = await db.orm.public.RoutineMaster.create(values);
      byKey.set(key, created);
      added++;
    }
  }
  return { added, updated, skipped: input.length - added - updated };
}

export async function saveEmployee(input: Omit<EmployeeRecord, "id"> & { id?: string }) {
  await requireAccess();
  const employeeNo = input.employeeNo.trim();
  const name = input.name.trim();
  if (!employeeNo || !name) throw new Error("Employee number and name are required.");
  const values = {
    employeeNo,
    name,
    department: input.department?.trim() || null,
    position: input.position?.trim() || null,
    isActive: input.isActive,
  };
  if (input.id) {
    const record = await db.orm.public.Employee.where({ id: input.id }).update(values);
    if (!record) throw new Error("Employee not found.");
    return record;
  }
  return db.orm.public.Employee.create(values);
}

export async function saveWorkOrder(input: Omit<WorkOrderRecord, "id"> & { id?: string }) {
  await requireAccess();
  const number = input.number.trim();
  const description = input.description.trim();
  if (!number || !description) throw new Error("SAP order number and description are required.");
  const functionalLocation = input.functionalLocation?.trim() || null;
  let durationMinutes = input.durationMinutes;
  if (durationMinutes === null) {
    const routines = functionalLocation ? await db.orm.public.RoutineMaster.all() : [];
    const routine = routines.find((item) => item.functionalLocation.trim().toUpperCase() === (functionalLocation ?? "").toUpperCase());
    if (!routine || routine.durationMinutes === null) {
      throw new Error("Duration is required when no routine duration matches this functional location.");
    }
    durationMinutes = routine.durationMinutes;
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    throw new Error("Duration must be a positive whole number of minutes.");
  }
  const values = {
    number,
    type: input.type?.trim() || null,
    description,
    functionalLocation,
    durationMinutes,
  };
  if (input.id) {
    const record = await db.orm.public.WorkOrder.where({ id: input.id }).update(values);
    if (!record) throw new Error("Work order not found.");
    return record;
  }
  return db.orm.public.WorkOrder.create(values);
}

export async function deleteEmployee(id: string) {
  await requireAccess();
  const deleted = await db.orm.public.Employee.where({ id }).delete();
  if (!deleted) throw new Error("Employee not found.");
}

export async function deleteEmployees(ids: string[]) {
  await requireAccess();
  const uniqueIds = [...new Set(ids)];
  if (!uniqueIds.length) throw new Error("Select at least one employee to delete.");
  return db.transaction(async (tx) => {
    for (const id of uniqueIds) {
      const count = await tx.orm.public.Employee.where({ id }).delete();
      if (!count) throw new Error("A selected employee was not found. No records were deleted.");
    }
    return uniqueIds.length;
  }).catch((error) => {
    throw new Error(`Could not delete the selected employees. Employees assigned to plans cannot be deleted, and no records were removed. ${error instanceof Error ? error.message : ""}`.trim());
  });
}

export async function deleteRoutines(ids: string[]) {
  await requireAccess();
  const uniqueIds = [...new Set(ids)];
  if (!uniqueIds.length) throw new Error("Select at least one routine record to delete.");
  return db.transaction(async (tx) => {
    let deleted = 0;
    for (const id of uniqueIds) {
      const count = await tx.orm.public.RoutineMaster.where({ id }).delete();
      if (!count) throw new Error("A selected routine record was not found. No records were deleted.");
      deleted++;
    }
    return deleted;
  });
}

export async function deleteWorkOrder(id: string) {
  await requireAccess();
  const deleted = await db.orm.public.WorkOrder.where({ id }).delete();
  if (!deleted) throw new Error("Work order not found.");
}

export async function deleteWorkOrders(ids: string[]) {
  await requireAccess();
  const uniqueIds = [...new Set(ids)];
  if (!uniqueIds.length) throw new Error("Select at least one work order to delete.");
  return db.transaction(async (tx) => {
    for (const id of uniqueIds) {
      const count = await tx.orm.public.WorkOrder.where({ id }).delete();
      if (!count) throw new Error("A selected work order was not found. No records were deleted.");
    }
    return uniqueIds.length;
  }).catch((error) => {
    throw new Error(`Could not delete the selected work orders. Work orders used in plans cannot be deleted, and no records were removed. ${error instanceof Error ? error.message : ""}`.trim());
  });
}
