import "server-only";
import { readCompanyProfile } from "./profile";
import { companyProfileCompletion } from "./profile-completion";
import { listSMEProjects } from "@/lib/projects/store";
import { summarizeSMEProjects } from "@/lib/projects/metrics";

export async function readSMEDashboard() {
  const [company, projectRows] = await Promise.all([readCompanyProfile(), listSMEProjects()]);
  const completion = companyProfileCompletion(company);
  const analytics = summarizeSMEProjects(projectRows);
  return { company, completion, completionPercent: Math.round(completion.completed / completion.total * 100),
    analytics,
    projects: { available: true as const, count: projectRows.length },
    applications: { available: true as const, count: projectRows.reduce((sum, project) => sum + project.applications_count, 0) },
    recentActivity: { available: false as const, items: [] as string[] },
  };
}
