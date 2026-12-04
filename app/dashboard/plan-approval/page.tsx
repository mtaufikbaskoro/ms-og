import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasDashboardAccess } from "@/app/actions";
import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { PlanApprovalPage } from "@/components/shared/plan-approval-page";
import { listPlansForReview, listReviewEmployees, listTeamLeaderCandidates } from "./actions";

export const metadata = { title: "Plan review · MS OG" };
export const instant = false;

export default async function Page() {
  await connection();
  if (!(await hasDashboardAccess())) redirect("/");
  const [plans, employees, teamLeaderCandidates] = await Promise.all([listPlansForReview(), listReviewEmployees(), listTeamLeaderCandidates()]);
  return <><DashboardSidebar active="plan-approval"/><PlanApprovalPage initialPlans={plans} employees={employees} teamLeaderCandidates={teamLeaderCandidates}/></>;
}
