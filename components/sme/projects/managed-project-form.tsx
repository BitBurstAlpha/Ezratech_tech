"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { SMECard } from "@/components/sme/dashboard-ui";
import { smePrimary, smeSecondary } from "@/components/sme/sme-shell";
import { saveSMEProjectAction, submitSMEProjectAction } from "@/app/sme/projects/actions";
import { validateProjectInput, type ProjectInput } from "@/lib/projects/model";
import type { ProjectIdentity } from "./managed-project-dashboard";

type Supervisor = { id: string; name: string; jobTitle: string; active: boolean };
const field = "mt-2 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-light";
const label = "block text-sm font-semibold";

export function ManagedProjectForm({ projectId = null, initial, supervisors, identity, revision = false }:
  { projectId?: string | null; initial: ProjectInput; supervisors: Supervisor[]; identity: ProjectIdentity; revision?: boolean }) {
  const [value, setValue] = useState<ProjectInput>(initial);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  const activeSupervisors = supervisors.filter(item => item.active);
  const router = useRouter();
  const set = <K extends keyof ProjectInput>(key: K, next: ProjectInput[K]) => setValue(current => ({ ...current, [key]: next }));
  const lines = (key: "required_skills" | "objectives" | "deliverables", title: string, hint: string) =>
    <label className={label}>{title}<span className="mt-1 block text-xs font-normal text-muted">{hint}</span><textarea rows={4} className={field} value={value[key].join("\n")} onChange={event => set(key, event.target.value.split(/\r?\n/).map(item => item.trim()).filter(Boolean))} /></label>;
  function run(action: "save" | "submit") {
    setError("");
    if (value.primary_supervisor_id && !activeSupervisors.some(item => item.id === value.primary_supervisor_id)) {
      setError("Choose an active supervisor from your company."); return;
    }
    const issue = validateProjectInput(value, action === "submit");
    if (issue) { setError(issue); return; }
    startTransition(async () => {
      const result = action === "save" ? await saveSMEProjectAction(projectId, value) : await submitSMEProjectAction(projectId, value);
      if (result.error) { setError(result.error); return; }
      router.push(`/sme/projects/${result.id}?${action === "save" ? "saved" : "submitted"}=1`);
      router.refresh();
    });
  }
  return <SMEDashboardShell activeItem="Projects" title={revision ? "Edit Project Revision" : projectId ? "Edit Project" : "Create New Project"}
    subtitle="Prepare a project brief for Admin approval." identity={identity}>
    <div className="flex flex-wrap items-center justify-between gap-3"><Link href={projectId ? `/sme/projects/${projectId}` : "/sme/projects"} className="text-sm font-semibold text-primary">← Back to Projects</Link><span className="rounded-full bg-blue-light px-3 py-1 text-xs font-semibold text-primary">{revision ? "Proposed revision" : "Draft"}</span></div>
    {revision && <p className="rounded-lg border border-blue-200 bg-blue-light p-4 text-sm">Your last approved project remains published until Admin approves this revision.</p>}
    {activeSupervisors.length === 0 && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">Add or reactivate a company supervisor before submitting. <Link href="/sme/supervisors" className="font-semibold underline">Manage Supervisors</Link></p>}
    {preview ? <SMECard title="Project Preview"><div className="space-y-4 text-sm"><div><h2 className="text-xl font-semibold">{value.title}</h2><p className="mt-2 text-muted">{value.category} · {value.duration_weeks || "—"} weeks · {value.capacity || "—"} student places</p></div><p className="whitespace-pre-wrap">{value.description || "No description yet."}</p>{[["Required Skills",value.required_skills],["Objectives",value.objectives],["Deliverables",value.deliverables]].map(([title, items]) => <div key={title as string}><h3 className="font-semibold">{title as string}</h3><ul className="mt-2 list-inside list-disc">{(items as string[]).map(item => <li key={item}>{item}</li>)}</ul></div>)}<p>Supervisor: {supervisors.find(item => item.id === value.primary_supervisor_id)?.name ?? "Not assigned"}</p><p>Applications close: {value.application_deadline ?? "Not set"}</p></div><button type="button" className={`${smeSecondary} mt-6`} onClick={() => setPreview(false)}>Return to editing</button></SMECard> : <form onSubmit={event => { event.preventDefault(); run("submit"); }} className="space-y-6">
      <SMECard title="1. Basic Information"><div className="grid gap-5 sm:grid-cols-2"><label className={label}>Project title<input required maxLength={200} className={field} value={value.title} onChange={event => set("title", event.target.value)} /></label><label className={label}>Category<input className={field} maxLength={100} value={value.category} onChange={event => set("category", event.target.value)} placeholder="e.g. Data Analysis" /></label></div><label className={`${label} mt-5`}>Project description<textarea rows={5} maxLength={10000} className={field} value={value.description} onChange={event => set("description", event.target.value)} /></label></SMECard>
      <SMECard title="2. Project Requirements"><div className="grid gap-5 md:grid-cols-3">{lines("required_skills","Required skills","One skill per line")}{lines("objectives","Objectives","One objective per line")}{lines("deliverables","Expected deliverables","One deliverable per line")}</div></SMECard>
      <SMECard title="3. Project Planning"><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"><label className={label}>Expected duration (weeks)<input type="number" min={1} max={104} className={field} value={value.duration_weeks ?? ""} onChange={event => set("duration_weeks", event.target.value ? Number(event.target.value) : null)} /></label><label className={label}>Student capacity<input type="number" min={1} max={100} className={field} value={value.capacity ?? ""} onChange={event => set("capacity", event.target.value ? Number(event.target.value) : null)} /></label>{[["starts_on","Start date"],["ends_on","End date"],["application_deadline","Application deadline"]].map(([key, title]) => <label key={key} className={label}>{title}<input type="date" className={field} value={value[key as "starts_on"] ?? ""} onChange={event => set(key as "starts_on", event.target.value || null)} /></label>)}</div></SMECard>
      <SMECard title="4. Primary Supervisor"><label className={label}>Choose an active company supervisor<select className={field} value={value.primary_supervisor_id ?? ""} onChange={event => set("primary_supervisor_id", event.target.value || null)}><option value="">Select supervisor</option>{supervisors.map(item => <option key={item.id} value={item.id} disabled={!item.active}>{item.name} · {item.jobTitle}{item.active ? "" : " (Inactive — choose another)"}</option>)}</select></label><Link href="/sme/supervisors" className="mt-3 inline-block text-sm font-semibold text-primary">Manage Supervisors</Link></SMECard>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      <div className="flex flex-wrap gap-3"><button type="button" disabled={busy} onClick={() => run("save")} className={smeSecondary}>Save Draft</button><button type="button" disabled={busy} onClick={() => { setError(""); setPreview(true); }} className={smeSecondary}>Preview Project</button><button type="submit" disabled={busy || activeSupervisors.length === 0} className={smePrimary}>{busy ? "Saving..." : revision ? "Submit Revision for Admin Approval" : "Submit for Admin Approval"}</button></div>
    </form>}
  </SMEDashboardShell>;
}
