import { WorkspaceOverview } from "@/components/sme/workspace/workspace-overview";
import { ManagedProjectDashboard } from "@/components/sme/projects/managed-project-dashboard";
import { session } from "@/lib/packages/session";
import { listSMEProjects } from "@/lib/projects/store";
import { projectIdentity } from "@/lib/projects/identity";
export default async function ProjectsPage() {
  if ((await session())?.actor !== "sme") return <WorkspaceOverview projectsPage />;
  const [projects, identity] = await Promise.all([listSMEProjects(), projectIdentity()]);
  return <ManagedProjectDashboard projects={projects} identity={identity} />;
}
