import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasDashboardAccess } from "../actions";
import { getDashboardOverview } from "./actions";
import { Dashboard } from "@/components/shared/dashboard";

export const metadata = {
  title: "Dashboard · MS OG",
};

export const instant = false;

export default async function DashboardPage() {
  await connection();
  if (!(await hasDashboardAccess())) redirect("/");
  const data = await getDashboardOverview();
  return <Dashboard data={data} />;
}
