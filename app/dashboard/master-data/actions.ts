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

async function requireAccess() {
  if (!(await hasDashboardAccess())) throw new Error("Unauthorized");
}

export async function listMasterData() {
  await requireAccess();
  const [employees, workOrders] = await Promise.all([
    db.orm.public.Employee.all(),
    db.orm.public.WorkOrder.all(),
  ]);
  return { employees, workOrders };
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
  const values = {
    number,
    type: input.type?.trim() || null,
    description,
    functionalLocation: input.functionalLocation?.trim() || null,
    durationMinutes: input.durationMinutes,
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
