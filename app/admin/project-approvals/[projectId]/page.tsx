import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminProjectReviewActions } from "@/components/admin/projects/review-actions";
import { getAdminProjectDetails } from "@/lib/projects/admin";
import { managementAdministrator, session } from "@/lib/packages/session";
import type { ProjectInput } from "@/lib/projects/model";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const date = (value: string | null | undefined) => value ? String(value).slice(0,10) : "Not set";
const text = (value: unknown) => Array.isArray(value) ? value.join(", ") : value == null || value === "" ? "Not set" : String(value);
const fields: { key: keyof ProjectInput; label: string }[] = [
  { key: "title", label: "Title" }, { key: "description", label: "Description" },
  { key: "category", label: "Category" }, { key: "required_skills", label: "Required Skills" },
  { key: "objectives", label: "Objectives" }, { key: "deliverables", label: "Deliverables" },
  { key: "duration_weeks", label: "Duration (weeks)" }, { key: "starts_on", label: "Start Date" },
  { key: "ends_on", label: "End Date" }, { key: "application_deadline", label: "Application Deadline" },
  { key: "capacity", label: "Student Capacity" }, { key: "primary_supervisor_id", label: "Primary Supervisor" },
];
export default async function AdminProjectApprovalDetails({ params }: { params: Promise<{ projectId: string }> }) {
  if (!managementAdministrator(await session())) return <AdminShell title="Project Review"><p className="rounded-xl border border-border bg-white p-6 text-sm">Platform Admin access required.</p></AdminShell>;
  const { projectId } = await params;
  if (!uuid.test(projectId)) notFound();
  const record = await getAdminProjectDetails(projectId);
  if (!record) notFound();
  const { project, revisions, supervisors } = record;
  const pending = revisions.find(item => item.decision === null);
  const proposed = pending?.payload ?? revisions[0]?.payload;
  const approved = project.approved_revision ? Object.fromEntries(fields.map(item => [item.key, project[item.key]])) as unknown as ProjectInput : null;
  const supervisor = (id: unknown) => supervisors.find(item => item.id === id)?.name ?? (id ? String(id) : "Not assigned");
  const fieldText = (key: keyof ProjectInput, value: unknown) => key === "primary_supervisor_id" ? supervisor(value) : text(value);
  return <AdminShell activeItem="Project Reviews" title={proposed?.title ?? project.title} subtitle={`${project.company_name} · Revision ${pending?.revision ?? revisions[0]?.revision ?? project.revision}`}>
    <div className="flex flex-wrap items-center justify-between gap-4"><Link href="/admin/project-approvals" className="text-sm font-semibold text-primary">← Approval Queue</Link><Link href={`/admin/smes/${project.company_id}`} className="text-sm font-semibold text-primary">View SME Details</Link></div>
    <div className="grid gap-6 xl:grid-cols-3"><section className="rounded-xl border border-border bg-white p-5 xl:col-span-2"><h2 className="text-lg font-semibold">{pending ? "Proposed Revision" : "Latest Submission"}</h2><p className="mt-2 text-sm text-muted">Submitted {date(pending?.submitted_at ?? revisions[0]?.submitted_at)} · Revision {pending?.revision ?? revisions[0]?.revision}</p>{proposed && <dl className="mt-5 space-y-3">{fields.map(({ key, label }) => { const changed = approved && JSON.stringify(approved[key]) !== JSON.stringify(proposed[key]); return <div key={key} className={`rounded-lg border p-3 ${changed ? "border-amber-300 bg-amber-50" : "border-border"}`}><dt className="flex justify-between gap-3 text-xs font-semibold text-muted">{label}{changed && <span className="text-amber-800">Changed</span>}</dt><dd className="mt-1 whitespace-pre-wrap text-sm">{fieldText(key,proposed[key])}</dd></div>; })}</dl>}</section>
      <div className="space-y-6"><section className="rounded-xl border border-border bg-white p-5"><h2 className="font-semibold">SME & Supervision</h2><p className="mt-3 text-sm font-semibold">{project.company_name}</p><p className="mt-1 text-sm text-muted">{text(project.industry)}</p><p className="mt-3 text-sm">{text(project.company_description)}</p><p className="mt-3 text-sm">Contact: {text(project.contact_name)} · {text(project.contact_email)}</p><p className="mt-3 text-sm">Supervisor: {proposed ? supervisor(proposed.primary_supervisor_id) : text(project.supervisor_name)}</p>{proposed && supervisors.find(item => item.id === proposed.primary_supervisor_id) && <p className="mt-1 text-xs text-muted">{supervisors.find(item => item.id === proposed.primary_supervisor_id)?.email} · {supervisors.find(item => item.id === proposed.primary_supervisor_id)?.active ? "Active" : "Inactive"}</p>}</section><section className="rounded-xl border border-border bg-white p-5"><h2 className="font-semibold">Publication</h2><p className="mt-3 text-sm">{project.published ? "Approved version published" : "Not published"}</p><p className="mt-2 text-sm">Availability: {project.availability_status.replaceAll("_"," ")}</p>{project.approved_revision && <p className="mt-2 text-sm">Live approved revision: {project.approved_revision}</p>}</section></div></div>
    {approved && pending && <section className="rounded-xl border border-blue-200 bg-blue-light p-5"><h2 className="text-lg font-semibold">Currently Approved Version</h2><p className="mt-2 text-sm">Students continue seeing this version while revision {pending.revision} is reviewed.</p><dl className="mt-4 grid gap-3 md:grid-cols-2">{fields.map(({ key, label }) => <div key={key} className="rounded-lg bg-white p-3 text-sm"><dt className="text-xs font-semibold text-muted">{label}</dt><dd className="mt-1 whitespace-pre-wrap">{fieldText(key,approved[key])}</dd></div>)}</dl></section>}
    {pending && <AdminProjectReviewActions projectId={projectId} revision={pending.revision} started={Boolean(pending.review_started_at)} />}
    <section className="rounded-xl border border-border bg-white p-5"><h2 className="text-lg font-semibold">Submission & Approval History</h2><ol className="mt-4 space-y-4">{revisions.map(item => <li key={item.revision} className="border-l-2 border-primary/30 pl-4 text-sm"><p className="font-semibold">Revision {item.revision} · {item.decision ? item.decision.replaceAll("_"," ") : item.review_started_at ? "Under Review" : "Pending Approval"}</p><p className="mt-1 text-muted">Submitted {date(item.submitted_at)}{item.decided_at ? ` · Decided ${date(item.decided_at)}` : ""}</p>{item.review_started_by && <p className="mt-1">Review started by {item.review_started_by}</p>}{item.reviewer_id && <p className="mt-1">Reviewer: {item.reviewer_id}</p>}{item.feedback && <p className="mt-2 whitespace-pre-wrap">{item.feedback}</p>}</li>)}</ol></section>
  </AdminShell>;
}
