import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { session } from "@/lib/packages/session";
import { readInitiation, studentChecks, smeChecks, agreementDocuments, isAgreementKey } from "@/lib/projects/initiation";
import { listRegisteredWorkspaces } from "@/lib/projects/workspaces";
import { InitiationAgreement } from "@/components/projects/initiation-agreement";
import { confirmStudentCheck } from "./actions";

export default async function StudentInitiationPage({ params, searchParams }: {
  params: Promise<{ applicationId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  if ((await session())?.actor !== "student") redirect("/student/sign-in");
  const { applicationId } = await params;
  const record = await readInitiation(applicationId, "student").catch(() => null);
  if (!record) notFound();
  const workspace = record.status === "started" ? (await listRegisteredWorkspaces("student")).find(item => item.application_id === applicationId) : null;
  const project = record.project_snapshot;
  const error = (await searchParams).error;
  return <DashboardShell activePath="/student/projects" title="Project Initiation" subtitle={project.title}>
    <Link href="/student/applications" className="text-sm font-semibold text-primary">← My Applications</Link>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm">{error === "terms" ? "Approved terms are unavailable or have changed. Refresh this page before confirming." : error === "acknowledgement" ? "Review the approved document and select the acknowledgement checkbox." : "Confirmation could not be saved. Please try again."}</p>}
    <section className="rounded-xl border border-border bg-white p-6">
      <h2 className="text-lg font-semibold">{project.title}</h2>
      <p className="mt-2 text-sm text-muted">{project.company} · Supervisor: {project.supervisor || "To be confirmed"}</p>
      <p className="mt-2 text-sm text-muted">Expected dates: {project.starts_on || "To be agreed"} – {project.ends_on || "To be agreed"}</p>
      <h3 className="mt-5 font-semibold">Objectives</h3><ul className="mt-2 list-disc pl-5 text-sm">{project.objectives.map((x, i) => <li key={i}>{x}</li>)}</ul>
      <h3 className="mt-5 font-semibold">Deliverables</h3><ul className="mt-2 list-disc pl-5 text-sm">{project.deliverables.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </section>
    <section className="rounded-xl border border-border bg-white p-6"><h2 className="text-lg font-semibold">Your confirmations</h2><p className="mt-2 text-sm text-muted">Review the project details and confirm each item individually.</p>
      <div className="mt-4 space-y-3">{studentChecks.filter(([key]) => !isAgreementKey(key)).map(([key, label]) => <div key={key} className="flex items-center justify-between gap-4 rounded-lg border border-border p-3"><span className="text-sm">{label}</span>{record.student_checks[key] ? <span className="text-sm text-green-700">Confirmed</span> : <form action={confirmStudentCheck.bind(null, applicationId, key)}><button disabled={record.status === "started"} className="text-sm font-semibold text-primary">Confirm</button></form>}</div>)}</div>
    </section>
    <section className="rounded-xl border border-border bg-white p-6"><h2 className="text-lg font-semibold">Required agreements</h2><p className="mt-2 text-sm text-muted">Each approved document must be reviewed and acknowledged separately.</p><div className="mt-4 space-y-4">{studentChecks.filter(([key]) => isAgreementKey(key)).map(([key]) => {
      if (!isAgreementKey(key)) return null;
      const meta = agreementDocuments[key];
      const document = record.documents.find(item => item.document_key === meta.documentKey);
      return <InitiationAgreement key={key} title={meta.title} document={document} completed={Boolean(record.student_checks[key] && document?.accepted_at)} started={record.status === "started"} action={confirmStudentCheck.bind(null, applicationId, key)} />;
    })}</div></section>
    <section className="rounded-xl border border-border bg-white p-6"><h2 className="font-semibold">SME preparation</h2><p className="mt-2 text-sm text-muted">{smeChecks.filter(([key]) => !isAgreementKey(key) && record.sme_checks[key]).length} of {smeChecks.length-1} operational checks recorded. The SME agreement is verified separately before project start.</p><p className="mt-3 text-sm font-semibold">{record.status === "started" ? `Project started ${new Date(record.started_at!).toLocaleDateString("en-GB")}.` : "Project has not started. The Workspace remains locked."}</p>{workspace && <Link href={`/student/workspace/${workspace.id}`} className="mt-3 inline-block text-sm font-semibold text-primary">Open Workspace</Link>}</section>
  </DashboardShell>;
}
