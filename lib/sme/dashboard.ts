import "server-only";
import { readCompanyProfile } from "./profile";
import { companyProfileCompletion } from "./profile-completion";

export async function readSMEDashboard() {
  const company = await readCompanyProfile();
  const completion = companyProfileCompletion(company);
  return { company, completion, completionPercent: Math.round(completion.completed / completion.total * 100),
    projects: { available: false as const, count: null },
    applications: { available: false as const, count: null },
    recentActivity: { available: false as const, items: [] as string[] },
  };
}
