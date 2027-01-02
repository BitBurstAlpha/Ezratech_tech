import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { managementAdministrator, session } from "@/lib/packages/session";
import { adminProjectCounts, listAdminProjectQueue } from "@/lib/projects/admin";
export const metadata: Metadata = { title: "Administration | EzraTech" };
export default async function AdminDashboardPage() {
  if (!managementAdministrator(await session())) return <AdminDashboard />;
  const [counts, queue] = await Promise.all([adminProjectCounts(), listAdminProjectQueue("all", "", 1)]);
  return <AdminDashboard projectData={{ counts, queue: queue.rows }} />;
}
