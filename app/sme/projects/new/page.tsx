import type { Metadata } from "next";
import { SMEProjectCreation } from "@/components/sme/projects/project-creation";
import { ManagedProjectForm } from "@/components/sme/projects/managed-project-form";
import { session } from "@/lib/packages/session";
import { listSupervisors } from "@/lib/sme/supervisors";
import { projectIdentity } from "@/lib/projects/identity";
import { emptyProjectInput } from "@/lib/projects/model";
export const metadata: Metadata = { title: "Create a New Project | EzraTech" };
export default async function NewSMEProjectPage({ searchParams }: { searchParams: Promise<{ supervisor?: string }> }) {
  if ((await session())?.actor !== "sme") return <SMEProjectCreation />;
  const [supervisors, identity, query] = await Promise.all([listSupervisors(), projectIdentity(), searchParams]);
  const selected = supervisors.find(item => item.id === query.supervisor && item.active);
  return <ManagedProjectForm initial={{ ...emptyProjectInput, primary_supervisor_id: selected ? String(selected.id) : null }} supervisors={supervisors.map(item => ({ id: String(item.id), name: String(item.name), jobTitle: String(item.jobTitle), active: Boolean(item.active) }))} identity={identity} />;
}
