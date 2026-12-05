import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasDashboardAccess } from "@/app/actions";
import { db } from "@/src/prisma/db";
import { RoutineMasterPage } from "@/components/shared/routine-master-page";

export const metadata = { title: "Routine master data · MS OG" };
export const instant = false;

export default async function Page() {
  await connection();
  if (!(await hasDashboardAccess())) redirect("/");
  const routines = await db.orm.public.RoutineMaster.all();
  return <RoutineMasterPage initialRows={routines} />;
}
