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
  durationMinutes: number | null;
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

export async function saveRoutine(input: Omit<RoutineRecord, "id"> & { id?: string }) {
  await requireAccess();
  const functionalLocation = input.functionalLocation.trim();
  const area = input.area.trim();
  if (!functionalLocation || !area) throw new Error("Functional location and area are required.");
  if (input.durationMinutes !== null && (!Number.isInteger(input.durationMinutes) || input.durationMinutes <= 0)) {
    throw new Error("Duration must be a positive whole number of minutes.");
  }
  const values = {
    functionalLocation,
    area,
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
  const byLocation = new Map(existing.map((item) => [item.functionalLocation, item]));
  let added = 0;
  let updated = 0;
  for (const row of input) {
    const functionalLocation = row.functionalLocation.trim();
    const area = row.area.trim();
    if (!functionalLocation || !area) continue;
    const current = byLocation.get(functionalLocation);
    const values = { functionalLocation, area, durationMinutes: row.durationMinutes };
    if (current) {
      await db.orm.public.RoutineMaster.where({ id: current.id }).update(values);
      updated++;
    } else {
      const created = await db.orm.public.RoutineMaster.create(values);
      byLocation.set(functionalLocation, created);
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

export async function deleteWorkOrder(id: string) {
  await requireAccess();
  const deleted = await db.orm.public.WorkOrder.where({ id }).delete();
  if (!deleted) throw new Error("Work order not found.");
}
