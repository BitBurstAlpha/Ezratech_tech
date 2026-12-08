import "server-only";
import { redirect } from "next/navigation";
import { managementAdministrator, session } from "@/lib/packages/session";

export async function requireAdmin() {
  const actor = await session();
  if (actor?.role !== "admin") redirect("/admin/login");
  return actor;
}

export async function requireStudentAdministrator() {
  if (!managementAdministrator(await session())) redirect("/admin/login");
}
