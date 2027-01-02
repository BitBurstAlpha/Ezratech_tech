import { notFound, redirect } from "next/navigation";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { RegisteredWorkspacePreview } from "@/components/projects/registered-workspace-preview";
import { session } from "@/lib/packages/session";
import { getRegisteredWorkspace } from "@/lib/projects/workspaces";
import { listStudentApplications } from "@/lib/projects/applications";
import { ProjectAccessError } from "@/lib/projects/store";

export default async function RegisteredStudentWorkspacePage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const actor = await session();
  if (actor?.actor !== "student") redirect("/student/sign-in");
  const { workspaceId } = await params;
  const workspace = await getRegisteredWorkspace(workspaceId,"student").catch(error => {
    if (error instanceof ProjectAccessError || error?.code === "42501") return null;
    throw error;
  });
  if (!workspace) notFound();
  const application = (await listStudentApplications()).find(item => item.id === workspace.application_id);
  if (!application) notFound();
  return <DashboardShell activePath="/student/workspace" title={workspace.project_snapshot.title} subtitle="Your project Workspace">
    <RegisteredWorkspacePreview workspace={workspace} studentName={actor.name} companyName={application.company_name} role="student" />
  </DashboardShell>;
}
