import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { session } from "@/lib/packages/session";
import { getSMEProject } from "@/lib/projects/store";
import { listSMEApplicants } from "@/lib/projects/applications";
import { listRegisteredWorkspaces } from "@/lib/projects/workspaces";
import { projectIdentity } from "@/lib/projects/identity";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { ApplicantReviewForm } from "@/components/sme/projects/applicant-review-form";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const label = (value: string) => value.replaceAll("_"," ").replace(/^./,letter=>letter.toUpperCase());
export default async function SMEApplicantsPage({ params }: { params: Promise<{ projectId: string }> }) {
  if ((await session())?.actor !== "sme") redirect("/sme/sign-in");
  const { projectId } = await params;
  if (!uuid.test(projectId)) notFound();
  const [record,identity] = await Promise.all([getSMEProject(projectId),projectIdentity()]);
  if (!record) notFound();
  const [applicants,workspaces] = await Promise.all([listSMEApplicants(projectId),listRegisteredWorkspaces("sme")]);
  const workspaceByApplication = new Map(workspaces.filter(item => item.project_id===projectId).map(item => [item.application_id,item.id]));
  const selected = applicants.filter(item=>item.status==="selected").length;
  return <SMEDashboardShell activeItem="Projects" title="Applications Management" subtitle={record.project.title} identity={identity}>
    <Link href={`/sme/projects/${projectId}`} className="text-sm font-semibold text-primary">← Back to Project</Link>
    <section className="grid gap-4 sm:grid-cols-3">{[["Total applicants",applicants.length],["Selected students",selected],["Remaining places",Math.max(0,record.project.capacity-selected)]].map(([name,value])=><div key={name} className="rounded-xl border border-border bg-white p-5"><p className="text-xs text-muted">{name}</p><p className="mt-2 text-2xl font-semibold text-primary">{value}</p></div>)}</section>
    {applicants.length ? <div className="grid gap-5 lg:grid-cols-2">{applicants.map(item=><article key={item.id} className="rounded-xl border border-border bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-lg font-semibold">{item.student_name}</h2><p className="mt-1 text-sm text-muted">{item.career_goal || "Career goal not provided"}</p></div><span className="rounded-full bg-blue-light px-3 py-1 text-xs font-semibold text-primary">{label(item.status)}</span></div>
      <p className="mt-4 text-xs text-muted">Applied {new Date(item.applied_at).toLocaleDateString("en-GB")}</p>
      <div className="mt-4 flex flex-wrap gap-2">{item.skills.map(skill=><span key={skill} className="rounded-md bg-section px-2.5 py-1 text-xs">{skill}</span>)}</div>
      {item.decision_details && <p className="mt-4 text-sm">Decision notes: {item.decision_details}</p>}
      <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold text-primary">Application history</summary><ol className="mt-2 space-y-2">{item.history.map((event,index)=><li key={`${event.at}-${index}`}>{label(event.status)} · {new Date(event.at).toLocaleDateString("en-GB")}{event.details ? ` · ${event.details}` : ""}</li>)}</ol></details>
      <ApplicantReviewForm projectId={projectId} applicationId={item.id} status={item.status} />
      {item.status === "selected" && <Link href={`/sme/projects/${projectId}/applicants/${item.id}/initiation`} className="mt-4 inline-block text-sm font-semibold text-primary">{workspaceByApplication.has(item.id) ? "View Initiation Checklist" : "Complete Initiation Checklist"}</Link>}
      {workspaceByApplication.has(item.id) && <Link href={`/sme/workspace/${workspaceByApplication.get(item.id)}`} className="mt-4 ml-4 inline-block text-sm font-semibold text-primary">Open Workspace</Link>}
    </article>)}</div> : <div className="rounded-xl border border-border bg-white p-8 text-center text-sm text-muted">No applications for this project yet.</div>}
  </SMEDashboardShell>;
}
