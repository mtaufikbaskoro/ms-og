"use server";

import { hasDashboardAccess } from "@/app/actions";
import { db } from "@/src/prisma/db";

async function requireAccess() {
  if (!(await hasDashboardAccess())) throw new Error("Unauthorized");
}

export async function listPlansForReview() {
  await requireAccess();
  const [plans, items, sections, assignments, slots, orders, employees, routines] = await Promise.all([
    db.orm.public.MaintenancePlan.all(),
    db.orm.public.PlanItem.all(),
    db.orm.public.PlanSection.all(),
    db.orm.public.PlanAssignment.all(),
    db.orm.public.ScheduleSlot.all(),
    db.orm.public.WorkOrder.all(),
    db.orm.public.Employee.all(),
    db.orm.public.RoutineMaster.all(),
  ]);
  return plans.filter((plan) => plan.status === "DRAFT" || plan.status === "PLANNED")
    .sort((a, b) => b.year - a.year || b.weekNumber - a.weekNumber)
    .map((plan) => {
        const planItems = items.filter((item) => item.planId === plan.id);
      return {
        ...plan,
        itemCount: planItems.length,
        uncategorizedCount: planItems.filter((item) => !item.sectionId).length,
        missingDescriptionCount: planItems.filter((item) => !(item.customTitle || item.description || "").trim()).length,
        missingDurationCount: 0,
        unassignedCount: planItems.filter((item) => !assignments.some((assignment) => assignment.planItemId === item.id && assignment.role === "EXECUTOR")).length,
        unscheduledCount: planItems.filter((item) => !slots.some((slot) => slot.planItemId === item.id)).length,
        sectionCount: sections.filter((section) => section.planId === plan.id).length,
        sections: (() => {
          const planSections = sections.filter((section) => section.planId === plan.id);
          const names = new Set(planSections.map((section) => section.name.trim().toLowerCase()));
          const routineAreas = [...new Set(routines.map((routine) => routine.area.trim()).filter(Boolean))]
            .filter((name) => !names.has(name.toLowerCase()))
            .map((name, index) => ({
              id: `routine-area:${encodeURIComponent(name)}`,
              planId: plan.id,
              parentId: null,
              name,
              type: "AREA" as const,
              sortOrder: planSections.length + index,
              teamLeaderId: null,
              teamLeader: null,
              routineArea: true,
            }));
          return [
            ...planSections.sort((a, b) => a.sortOrder - b.sortOrder).map((section) => ({ ...section, teamLeader: employees.find((employee) => employee.id === section.teamLeaderId) ?? null, routineArea: false })),
            ...routineAreas,
          ];
        })(),
        items: planItems.sort((a, b) => a.sortOrder - b.sortOrder).map((item) => ({
          ...item,
          workOrder: orders.find((order) => order.id === item.workOrderId) ?? null,
          assignments: assignments.filter((assignment) => assignment.planItemId === item.id).map((assignment) => ({ ...assignment, employee: employees.find((employee) => employee.id === assignment.employeeId) ?? null })),
          scheduleSlots: slots.filter((slot) => slot.planItemId === item.id),
        })),
      };
    });
}

export async function listReviewEmployees() {
  await requireAccess();
  return (await db.orm.public.Employee.all()).filter((employee) => employee.isActive && !isTeamLeaderPosition(employee.position));
}

function isTeamLeaderPosition(position: string | null) {
  return (position ?? "").trim().toLowerCase() === "team leader";
}

export async function listTeamLeaderCandidates() {
  await requireAccess();
  return (await db.orm.public.Employee.all()).filter((employee) => employee.isActive && isTeamLeaderPosition(employee.position));
}

export async function updatePlanItem(planId: string, itemId: string, input: { sectionId: string | null; description: string; workOrderType: string; functionalLocation: string; durationMinutes: number | null; notes: string }) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  const item = await db.orm.public.PlanItem.where({ id: itemId }).first();
  if (!plan || plan.status !== "DRAFT" || !item || item.planId !== planId) throw new Error("Only items in a draft plan can be edited.");
  const description = input.description.trim();
  if (!description) throw new Error("Work description is required.");
  if (input.durationMinutes !== null && (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 1)) throw new Error("Duration must be a positive whole number of minutes.");
  if (input.sectionId) {
      const section = input.sectionId.startsWith("routine-area:") ? null : await db.orm.public.PlanSection.where({ id: input.sectionId }).first();
    if (!section || section.planId !== planId) {
      const areas = [...new Set((await db.orm.public.RoutineMaster.all()).map((routine) => routine.area.trim()).filter(Boolean))];
      const area = input.sectionId.startsWith("routine-area:") ? decodeURIComponent(input.sectionId.slice("routine-area:".length)) : "";
      if (!area || !areas.some((name) => name.toLowerCase() === area.toLowerCase())) throw new Error("Selected section does not belong to this plan or routine master.");
      let persisted = (await db.orm.public.PlanSection.all()).find((candidate) => candidate.planId === planId && candidate.name.trim().toLowerCase() === area.toLowerCase());
      if (!persisted) persisted = await db.orm.public.PlanSection.create({ planId, parentId: null, name: areas.find((name) => name.toLowerCase() === area.toLowerCase())!, type: "AREA", sortOrder: (await db.orm.public.PlanSection.all()).filter((candidate) => candidate.planId === planId).length });
      input.sectionId = persisted.id;
    }
  }
  return db.orm.public.PlanItem.where({ id: itemId }).update({ sectionId: input.sectionId, description, ...(item.isAdditional ? { workOrderType: input.workOrderType.trim() || null } : {}), functionalLocation: input.functionalLocation.trim() || null, durationMinutes: input.durationMinutes, notes: input.notes.trim() || null });
}

export async function addAdditionalItem(planId: string, input: { description: string; sectionId: string | null; workOrderType: string; functionalLocation: string; durationMinutes: number | null; notes: string }) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  if (!plan || plan.status !== "DRAFT") throw new Error("Additional work can only be added to a draft plan.");
  const description = input.description.trim();
  if (!description) throw new Error("Work description is required.");
  if (input.sectionId) {
    const section = input.sectionId.startsWith("routine-area:") ? null : await db.orm.public.PlanSection.where({ id: input.sectionId }).first();
    if (!section || section.planId !== planId) throw new Error("Selected section does not belong to this plan.");
  }
  if (input.durationMinutes !== null && (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 1)) throw new Error("Duration must be a positive whole number of minutes.");
  const items = (await db.orm.public.PlanItem.all()).filter((item) => item.planId === planId);
  return db.orm.public.PlanItem.create({ planId, sectionId: input.sectionId, workOrderId: null, sortOrder: items.length, customTitle: description, description, workOrderType: input.workOrderType.trim() || null, functionalLocation: input.functionalLocation.trim() || null, durationMinutes: input.durationMinutes, isAdditional: true, notes: input.notes.trim() || null });
}

export async function createPlanSection(planId: string, nameInput: string) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  if (!plan || plan.status !== "DRAFT") throw new Error("Sections can only be added to draft plans.");
  const name = nameInput.trim();
  if (!name) throw new Error("Section name is required.");
  const sections = await db.orm.public.PlanSection.all();
  if (sections.some((section) => section.planId === planId && section.name.toLowerCase() === name.toLowerCase())) throw new Error("A section with this name already exists in the plan.");
  return db.orm.public.PlanSection.create({ planId, parentId: null, name, type: "OTHER", sortOrder: sections.filter((section) => section.planId === planId).length });
}

export async function saveSectionTeamLeader(planId: string, sectionId: string, employeeId: string) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  const section = await db.orm.public.PlanSection.where({ id: sectionId }).first();
  if (!plan || plan.status !== "DRAFT" || !section || section.planId !== planId) throw new Error("Team leaders can only be set for categories in a draft plan.");
  if (employeeId) {
    const employee = await db.orm.public.Employee.where({ id: employeeId }).first();
    if (!employee || !employee.isActive) throw new Error("Choose an active employee as team leader.");
    if (!isTeamLeaderPosition(employee.position)) throw new Error("Choose an employee whose position is Team Leader.");
  }
  return db.orm.public.PlanSection.where({ id: sectionId }).update({ teamLeaderId: employeeId || null });
}

export async function saveItemAssignments(planId: string, itemId: string, employeeIds: string[]) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  const item = await db.orm.public.PlanItem.where({ id: itemId }).first();
  if (!plan || plan.status !== "DRAFT" || !item || item.planId !== planId) throw new Error("Assignments can only be changed for draft-plan items.");
  const uniqueIds = [...new Set(employeeIds)];
  if (uniqueIds.length > 1) throw new Error("A work order can have only one PIC Execution.");
  const employees = await db.orm.public.Employee.all();
  const chosen = uniqueIds.map((id) => employees.find((employee) => employee.id === id));
  if (chosen.some((employee) => !employee || !employee.isActive)) throw new Error("Choose an active employee.");
  if (chosen.some((employee) => isTeamLeaderPosition(employee!.position))) throw new Error("Team leaders cannot be chosen as PIC Execution.");
  const current = await db.orm.public.PlanAssignment.all();
  for (const assignment of current.filter((value) => value.planItemId === itemId && value.role === "EXECUTOR")) await db.orm.public.PlanAssignment.where({ id: assignment.id }).delete();
  for (let index = 0; index < chosen.length; index++) {
    const employee = chosen[index]!;
    await db.orm.public.PlanAssignment.create({ planItemId: itemId, employeeId: employee.id, role: "EXECUTOR", sortOrder: index });
  }
}

export async function saveItemSchedule(planId: string, itemId: string, input: { executionDate: string; startTime: string; endTime: string; notes: string }) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  const item = await db.orm.public.PlanItem.where({ id: itemId }).first();
  if (!plan || plan.status !== "DRAFT" || !item || item.planId !== planId) throw new Error("Schedules can only be changed for draft-plan items.");
  const day = input.executionDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < plan.startDate || day > plan.endDate) throw new Error("Schedule date must be within the plan period.");
  if (input.startTime && input.endTime && input.endTime <= input.startTime) throw new Error("End time must be later than start time.");
  return db.orm.public.ScheduleSlot.create({ planItemId: itemId, executionDate: day, startTime: input.startTime || null, endTime: input.endTime || null, actualStart: null, actualEnd: null, notes: input.notes.trim() || null });
}

export async function deleteItemSchedule(planId: string, itemId: string, slotId: string) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  const item = await db.orm.public.PlanItem.where({ id: itemId }).first();
  const slot = await db.orm.public.ScheduleSlot.where({ id: slotId }).first();
  if (!plan || plan.status !== "DRAFT" || !item || item.planId !== planId || !slot || slot.planItemId !== itemId) throw new Error("Schedule slot is not editable.");
  await db.orm.public.ScheduleSlot.where({ id: slotId }).delete();
}

export async function approvePlan(planId: string) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  if (!plan || plan.status !== "DRAFT") throw new Error("Only an existing draft plan can be approved.");
  const items = (await db.orm.public.PlanItem.all()).filter((item) => item.planId === planId);
  if (!items.length || items.some((item) => !(item.customTitle || item.description || "").trim() || !item.sectionId)) throw new Error("Every work item needs a description and category before approval.");
  const updated = await db.orm.public.MaintenancePlan.where({ id: planId }).update({ status: "PLANNED" });
  if (!updated) throw new Error("Could not update the plan status.");
  return updated;
}

export async function revertPlanToDraft(planId: string) {
  await requireAccess();
  const plan = await db.orm.public.MaintenancePlan.where({ id: planId }).first();
  if (!plan || plan.status !== "PLANNED") throw new Error("Only a planned plan can be reverted to draft.");
  const updated = await db.orm.public.MaintenancePlan.where({ id: planId }).update({ status: "DRAFT" });
  if (!updated) throw new Error("Could not update the plan status.");
  return updated;
}
