import Link from "next/link";
import { redirect } from "next/navigation";
import { session } from "@/lib/packages/session";
import { listStudentApplications } from "@/lib/projects/applications";
import { listRegisteredWorkspaces } from "@/lib/projects/workspaces";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { WithdrawApplicationButton } from "@/components/student/projects/application-controls";

const label = (value: string) => value.replaceAll("_"," ").replace(/^./,letter=>letter.toUpperCase());
const date = (value: string) => new Date(value).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
export default async function MyApplicationsPage() {
  const actor = await session();
  if (actor?.role !== "student" || actor.actor !== "student") redirect("/student/sign-in");
  const [applications,workspaces] = await Promise.all([listStudentApplications(),listRegisteredWorkspaces("student")]);
  const workspaceByApplication = new Map(workspaces.map(item => [item.application_id,item.id]));
  return <DashboardShell activePath="/student/applications" title="My Applications" subtitle="Track your submitted project applications and SME decisions.">
    <div className="flex justify-end"><Link href="/student/projects" className="text-sm font-semibold text-primary">Explore Projects</Link></div>
    {applications.length ? <div className="space-y-4">{applications.map(item=><article key={item.id} className="rounded-xl border border-border bg-white p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{item.project_title}</h2><p className="mt-1 text-sm text-muted">{item.company_name} · Applied {date(item.applied_at)}</p></div><span className="rounded-full bg-blue-light px-3 py-1 text-xs font-semibold text-primary">{workspaceByApplication.has(item.id) ? "Project Started" : item.status === "applied" ? "Waiting for Review" : label(item.status)}</span></div>
      {item.feedback && <p className="mt-4 rounded-lg bg-section p-3 text-sm">SME feedback: {item.feedback}</p>}
      <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold text-primary">Application history</summary><ol className="mt-3 space-y-2">{item.history.map((event,index)=><li key={`${event.at}-${index}`}>{label(event.status)} · {date(event.at)}{event.details ? ` · ${event.details}` : ""}</li>)}</ol></details>
      <div className="mt-5 flex flex-wrap items-center gap-3"><Link href={`/student/projects/${item.project_id}`} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-primary hover:bg-section">View Project</Link>{workspaceByApplication.has(item.id) ? <Link href={`/student/workspace/${workspaceByApplication.get(item.id)}`} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Open Workspace</Link> : item.status === "selected" ? <Link href={`/student/applications/${item.id}/initiation`} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Complete Initiation</Link> : ["applied","under_review"].includes(item.status) ? <span className="text-sm text-muted">{item.status === "applied" ? "Waiting for Review" : "Under Review"}</span> : null}{["applied","under_review"].includes(item.status) && <WithdrawApplicationButton applicationId={item.id} />}</div>
    </article>)}</div> : <section className="rounded-xl border border-border bg-white p-8 text-center"><h2 className="font-semibold">No applications yet</h2><p className="mt-2 text-sm text-muted">Explore an available project and apply when you are ready.</p><Link href="/student/projects" className="mt-4 inline-block text-sm font-semibold text-primary">Browse Projects</Link></section>}
  </DashboardShell>;
}
