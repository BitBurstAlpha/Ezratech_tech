import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { session } from "@/lib/packages/session";
import { projectIdentity } from "@/lib/projects/identity";
import { readInitiation, studentChecks, smeChecks, agreementDocuments, isAgreementKey } from "@/lib/projects/initiation";
import { InitiationAgreement } from "@/components/projects/initiation-agreement";
import { confirmSMECheck, startSelectedProject } from "./actions";

export default async function SMEInitiationPage({ params, searchParams }: {
  params: Promise<{ projectId: string; applicationId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  if ((await session())?.actor !== "sme") redirect("/sme/sign-in");
  const { projectId, applicationId } = await params;
  const record = await readInitiation(applicationId, "sme").catch(() => null);
  if (!record || record.project_id !== projectId) notFound();
  const identity = await projectIdentity();
  const confirmed = (kind: "student" | "sme", key: string) => {
    if (isAgreementKey(key)) {
      const document = record.documents.find(item => item.document_key === agreementDocuments[key].documentKey);
      return Boolean(document?.accepted_at && (kind === "student" ? record.student_checks[key] : record.sme_checks[key]));
    }
    return Boolean(kind === "student" ? record.student_checks[key] : record.sme_checks[key]);
  };
  const ready = studentChecks.every(([key]) => confirmed("student",key)) && smeChecks.every(([key]) => confirmed("sme",key));
  const error = (await searchParams).error;
  return <SMEDashboardShell activeItem="Projects" title="Project Initiation" subtitle={record.project_snapshot.title} identity={identity}>
    <Link href={`/sme/projects/${projectId}/applicants`} className="text-sm font-semibold text-primary">← Applicants</Link>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm">{error === "project-unavailable" ? "This project is suspended, archived, or no longer published. An Admin must restore its availability before it can be started." : error === "start" ? "All required checks, including current approved agreements, must be complete before starting the project." : error === "terms" ? "Approved terms are unavailable or have changed. Refresh this page before confirming." : error === "acknowledgement" ? "Review the approved document and select the acknowledgement checkbox." : "Confirmation could not be saved."}</p>}
    <section className="rounded-xl border border-border bg-white p-6"><h2 className="text-lg font-semibold">{record.project_snapshot.title}</h2><p className="mt-2 text-sm text-muted">{record.project_snapshot.company} · Supervisor: {record.project_snapshot.supervisor || "To be confirmed"}</p><p className="mt-2 text-sm text-muted">Expected dates: {record.project_snapshot.starts_on || "To be agreed"} – {record.project_snapshot.ends_on || "To be agreed"}</p></section>
    <section className="rounded-xl border border-border bg-white p-6"><h2 className="font-semibold">Student confirmations</h2><ul className="mt-4 space-y-2 text-sm">{studentChecks.map(([key, label]) => <li key={key} className="flex justify-between gap-4"><span>{label}</span><span>{confirmed("student",key) ? "Confirmed" : "Pending"}</span></li>)}</ul></section>
    <section className="rounded-xl border border-border bg-white p-6"><h2 className="font-semibold">SME confirmations</h2><div className="mt-4 space-y-3">{smeChecks.filter(([key]) => !isAgreementKey(key)).map(([key, label]) => <div key={key} className="flex items-center justify-between gap-4 rounded-lg border border-border p-3"><span className="text-sm">{label}</span>{record.sme_checks[key] ? <span className="text-sm text-green-700">Confirmed</span> : <form action={confirmSMECheck.bind(null, projectId, applicationId, key)}><button disabled={record.status === "started"} className="text-sm font-semibold text-primary">Confirm</button></form>}</div>)}</div></section>
    <section className="rounded-xl border border-border bg-white p-6"><h2 className="font-semibold">Required agreement and confidentiality terms</h2><div className="mt-4 space-y-4">{smeChecks.filter(([key]) => isAgreementKey(key)).map(([key]) => {
      if (!isAgreementKey(key)) return null;
      const meta = agreementDocuments[key];
      const document = record.documents.find(item => item.document_key === meta.documentKey);
      return <InitiationAgreement key={key} title={meta.title} document={document} completed={confirmed("sme",key)} started={record.status === "started"} action={confirmSMECheck.bind(null, projectId, applicationId, key)} />;
    })}</div></section>
    <section className="rounded-xl border border-border bg-white p-6"><h2 className="font-semibold">Project start</h2><p className="mt-2 text-sm text-muted">{record.status === "started" ? `Started ${new Date(record.started_at!).toLocaleDateString("en-GB")}.` : ready ? "All checks are complete. You can start the project." : "Complete all Student and SME checks before starting."}</p>{record.status === "pending" && <form action={startSelectedProject.bind(null, projectId, applicationId)} className="mt-4"><button disabled={!ready} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Start Project</button></form>}</section>
  </SMEDashboardShell>;
}
