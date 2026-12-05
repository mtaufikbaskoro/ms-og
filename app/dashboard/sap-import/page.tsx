import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasDashboardAccess } from "@/app/actions";
import { SapImportPage } from "@/components/shared/sap-import-page";

export const metadata = { title: "Import SAP data · MS OG" };
export const instant = false;

export default async function Page() {
  await connection();
  if (!(await hasDashboardAccess())) redirect("/");
  return <SapImportPage />;
}
