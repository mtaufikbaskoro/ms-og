import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasDashboardAccess } from "@/app/actions";
import { MasterDataPage } from "@/components/shared/master-data-page";
import { listMasterData } from "./actions";

export const metadata = { title: "Master data · MS OG" };
export const instant = false;

export default async function Page() {
  await connection();
  if (!(await hasDashboardAccess())) redirect("/");
  const data = await listMasterData();
  return <MasterDataPage initialEmployees={data.employees} initialOrders={data.workOrders} initialRoutines={data.routines} />;
}
