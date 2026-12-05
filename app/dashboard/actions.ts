"use server";

import { hasDashboardAccess } from "@/app/actions";
import { db } from "@/src/prisma/db";

const PLAN_STATUS: Record<string, { label: string; tone: string }> = {
  DRAFT: { label: "Draft", tone: "bg-slate-100 text-slate-700" },
  PLANNED: { label: "Planned", tone: "bg-blue-100 text-blue-800" },
  IN_PROGRESS: { label: "In progress", tone: "bg-amber-100 text-amber-800" },
  COMPLETED: { label: "Completed", tone: "bg-emerald-100 text-emerald-800" },
  CANCELLED: { label: "Cancelled", tone: "bg-rose-100 text-rose-700" },
};

const PLAN_COLORS = ["bg-violet-100 text-violet-700", "bg-sky-100 text-sky-700", "bg-rose-100 text-rose-700"];

async function requireAccess() {
  if (!(await hasDashboardAccess())) throw new Error("Unauthorized");
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateKey(value: unknown) {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

function formatDay(key: string) {
  return new Date(`${key}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function initialsOf(title: string) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0] ?? "").join("").toUpperCase();
}

export async function getDashboardOverview() {
  await requireAccess();
  const [plans, items, slots, employees] = await Promise.all([
    db.orm.public.MaintenancePlan.all(),
    db.orm.public.PlanItem.all(),
    db.orm.public.ScheduleSlot.all(),
    db.orm.public.Employee.all(),
  ]);

  const now = new Date();
  const today = localDateKey(now);
  const weekAhead = new Date(now);
  weekAhead.setDate(now.getDate() + 6);
  const weekAheadKey = localDateKey(weekAhead);

  const completedItemIds = new Set(slots.filter((slot) => slot.actualEnd).map((slot) => slot.planItemId));
  const openSlots = slots.filter((slot) => !slot.actualEnd);
  const planById = new Map(plans.map((plan) => [plan.id, plan]));
  const itemById = new Map(items.map((item) => [item.id, item]));

  const upcomingSlots = openSlots.filter((slot) => {
    const key = dateKey(slot.executionDate);
    return key >= today && key <= weekAheadKey;
  });

  const upcoming = openSlots
    .filter((slot) => dateKey(slot.executionDate) >= today)
    .sort((a, b) => dateKey(a.executionDate).localeCompare(dateKey(b.executionDate)))
    .slice(0, 5)
    .map((slot) => {
      const item = itemById.get(slot.planItemId);
      const plan = item ? planById.get(item.planId) : undefined;
      const key = dateKey(slot.executionDate);
      return {
        id: slot.id,
        title: item ? item.customTitle || item.description || "Untitled item" : "Untitled item",
        planTitle: plan?.title ?? "—",
        dateLabel: formatDay(key),
        day: String(Number(key.slice(8, 10))),
      };
    });

  const recentPlans = [...plans]
    .sort((a, b) => b.year - a.year || b.weekNumber - a.weekNumber)
    .slice(0, 3)
    .map((plan, index) => {
      const planItems = items.filter((item) => item.planId === plan.id);
      const completed = planItems.filter((item) => completedItemIds.has(item.id)).length;
      const status = PLAN_STATUS[plan.status] ?? { label: plan.status, tone: "bg-slate-100 text-slate-700" };
      return {
        id: plan.id,
        name: plan.title,
        detail: `Week ${plan.weekNumber}, ${plan.year} · ${planItems.length} items`,
        status: status.label,
        tone: status.tone,
        initials: initialsOf(plan.title),
        color: PLAN_COLORS[index % PLAN_COLORS.length]!,
        progress: planItems.length ? Math.round((completed * 100) / planItems.length) : 0,
      };
    });

  return {
    greeting: now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening",
    dateLabel: now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
    summary: {
      activePlans: plans.filter((plan) => plan.status === "PLANNED" || plan.status === "IN_PROGRESS").length,
      draftPlans: plans.filter((plan) => plan.status === "DRAFT").length,
      totalItems: items.length,
      completedItems: items.filter((item) => completedItemIds.has(item.id)).length,
      upcomingSlots: upcomingSlots.length,
      activeEmployees: employees.filter((employee) => employee.isActive).length,
      inactiveEmployees: employees.filter((employee) => !employee.isActive).length,
    },
    plans: recentPlans,
    upcoming,
  };
}

export type DashboardOverview = Awaited<ReturnType<typeof getDashboardOverview>>;
