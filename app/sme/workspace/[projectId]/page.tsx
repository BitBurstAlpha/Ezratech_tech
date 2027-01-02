import { notFound } from "next/navigation";
import { mockSMEWorkspaces } from "@/components/sme/workspace/workspace-manager-data";
import { ManagedProjectWorkspace } from "@/components/sme/workspace/managed-project-workspace";
import { RegisteredWorkspacePreview } from "@/components/projects/registered-workspace-preview";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { session } from "@/lib/packages/session";
import { projectIdentity } from "@/lib/projects/identity";
import { listSMEApplicants } from "@/lib/projects/applications";
import { getRegisteredWorkspace } from "@/lib/projects/workspaces";
import { ProjectAccessError } from "@/lib/projects/store";
export function generateStaticParams() { return Object.keys(mockSMEWorkspaces).map(projectId => ({ projectId })); }
export default async function WorkspacePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  if ((await session())?.actor === "sme") {
    const workspace = await getRegisteredWorkspace(projectId,"sme").catch(error => {
      if (error instanceof ProjectAccessError || error?.code === "42501") return null;
      throw error;
    });
    if (!workspace) notFound();
    const [identity,applicants] = await Promise.all([projectIdentity(),listSMEApplicants(workspace.project_id)]);
    const studentName = applicants.find(item => item.id === workspace.application_id)?.student_name || "Selected Student";
    return <SMEDashboardShell activeItem="Workspace" title={workspace.project_snapshot.title} subtitle="Your project Workspace" identity={identity}>
      <RegisteredWorkspacePreview workspace={workspace} studentName={studentName} companyName={identity.company} role="sme" />
    </SMEDashboardShell>;
  }
  if (!Object.hasOwn(mockSMEWorkspaces, projectId)) notFound();
  return <ManagedProjectWorkspace key={projectId} projectId={projectId} />;
}
