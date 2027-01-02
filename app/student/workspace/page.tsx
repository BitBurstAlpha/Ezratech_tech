import Link from "next/link";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { session } from "@/lib/packages/session";
import { listRegisteredWorkspaces } from "@/lib/projects/workspaces";

export default async function StudentWorkspacesPage() {
  if ((await session())?.actor !== "student") redirect("/student/workspace/northstar-sales-analysis");
  const workspaces = await listRegisteredWorkspaces("student");
  return <DashboardShell activePath="/student/workspace" title="My Workspaces" subtitle="Your started SME projects.">
    {workspaces.length ? <div className="grid gap-4 md:grid-cols-2">{workspaces.map(item => <article key={item.id} className="rounded-xl border border-border bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">{item.project_snapshot.title}</h2><p className="mt-2 text-sm text-muted">Supervisor: {item.project_snapshot.supervisor_name || "To be confirmed"}</p><p className="mt-3 text-xs text-muted">Started {new Date(item.activated_at).toLocaleDateString("en-GB")}</p><Link href={`/student/workspace/${item.id}`} className="mt-5 inline-block text-sm font-semibold text-primary">Open Workspace</Link></article>)}</div>
    : <section className="rounded-xl border border-border bg-white p-8 text-sm text-muted">No project Workspace is open yet. Your SME can start a selected project after both initiation checklists and approved agreements are complete. <Link href="/student/applications" className="font-semibold text-primary">View applications</Link></section>}
  </DashboardShell>;
}
