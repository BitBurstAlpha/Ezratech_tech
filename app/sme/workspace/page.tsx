import Link from "next/link";
import { WorkspaceOverview } from "@/components/sme/workspace/workspace-overview";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { session } from "@/lib/packages/session";
import { projectIdentity } from "@/lib/projects/identity";
import { listSMEApplicants } from "@/lib/projects/applications";
import { listRegisteredWorkspaces } from "@/lib/projects/workspaces";

export default async function WorkspacesPage() {
  if ((await session())?.actor !== "sme") return <WorkspaceOverview />;
  const [workspaces,identity] = await Promise.all([listRegisteredWorkspaces("sme"),projectIdentity()]);
  const projectIds = [...new Set(workspaces.map(item => item.project_id))];
  const applicantLists = await Promise.all(projectIds.map(id => listSMEApplicants(id)));
  const names = new Map(applicantLists.flat().map(item => [item.id,item.student_name]));
  return <SMEDashboardShell activeItem="Workspace" title="Project Workspaces" subtitle="Started projects for your company." identity={identity}>
    {workspaces.length ? <div className="grid gap-4 md:grid-cols-2">{workspaces.map(item => <article key={item.id} className="rounded-xl border border-border bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">{item.project_snapshot.title}</h2><p className="mt-2 text-sm text-muted">Student: {names.get(item.application_id) || "Selected Student"}</p><p className="mt-1 text-sm text-muted">Supervisor: {item.project_snapshot.supervisor_name || "To be confirmed"}</p><p className="mt-3 text-xs text-muted">Started {new Date(item.activated_at).toLocaleDateString("en-GB")}</p><Link href={`/sme/workspace/${item.id}`} className="mt-5 inline-block text-sm font-semibold text-primary">Open Workspace</Link></article>)}</div>
    : <section className="rounded-xl border border-border bg-white p-8 text-sm text-muted">No projects have completed initiation and started yet. <Link href="/sme/projects" className="font-semibold text-primary">View projects</Link></section>}
  </SMEDashboardShell>;
}
