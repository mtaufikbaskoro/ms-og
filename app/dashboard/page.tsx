import { redirect } from "next/navigation";
import { hasDashboardAccess } from "../actions";
import { Dashboard } from "@/components/shared/dashboard";

export const metadata = {
  title: "Dashboard · MS OG",
};

export const instant = false;

export default async function DashboardPage() {
  if (!(await hasDashboardAccess())) redirect("/");
  return <Dashboard />;
}
