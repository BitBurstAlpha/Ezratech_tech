import { notFound, redirect } from "next/navigation";
import { session } from "@/lib/packages/session";
import { getSMEProject } from "@/lib/projects/store";
import { projectIdentity } from "@/lib/projects/identity";
import { listSupervisors } from "@/lib/sme/supervisors";
import { ManagedProjectForm } from "@/components/sme/projects/managed-project-form";
import type { ProjectInput } from "@/lib/projects/model";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default async function EditSMEProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  if ((await session())?.actor !== "sme") redirect("/sme/dashboard");
  const { projectId } = await params;
  if (!uuid.test(projectId)) notFound();
  const [record, identity, supervisors] = await Promise.all([getSMEProject(projectId), projectIdentity(), listSupervisors()]);
  if (!record) notFound();
  if (record.pending || record.project.availability_status === "archived") redirect(`/sme/projects/${projectId}`);
  const project = record.project;
  const initial: ProjectInput = record.working ??
    (["changes_requested", "rejected"].includes(project.latest_review_decision ?? "") ? record.lastReviewed : undefined) ?? {
      title: project.title, description: project.description, category: project.category,
      required_skills: project.required_skills, objectives: project.objectives, deliverables: project.deliverables,
      duration_weeks: project.duration_weeks, starts_on: project.starts_on && String(project.starts_on).slice(0,10),
      ends_on: project.ends_on && String(project.ends_on).slice(0,10),
      application_deadline: project.application_deadline && String(project.application_deadline).slice(0,10),
      capacity: project.capacity, primary_supervisor_id: project.primary_supervisor_id,
    };
  return <ManagedProjectForm projectId={projectId} initial={initial} supervisors={supervisors.map(item => ({ id: String(item.id), name: String(item.name), jobTitle: String(item.jobTitle), active: Boolean(item.active) }))} identity={identity} revision={project.approved_revision !== null} />;
}
