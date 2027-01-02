import "server-only";
import { database } from "@/lib/packages/store";
import { requireMarketplace } from "@/lib/learning/access";

export type MarketplaceProject = {
  id: string; title: string; description: string; category: string; required_skills: string[];
  objectives: string[]; deliverables: string[]; duration_weeks: number;
  starts_on: Date | string | null; ends_on: Date | string | null; application_deadline: Date | string | null;
  capacity: number; available_places: number; company_name: string;
  supervisor_name: string | null; supervisor_job_title: string | null; total_count: number;
};
export type MarketplaceFilters = { search: string; category: string; skill: string; page: number };
const pageSize = 12;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listMarketplaceProjects(filters: MarketplaceFilters) {
  const buyer = await requireMarketplace();
  if (buyer.actor !== "student") throw new Error("Registered Student sign-in required.");
  return database().begin("isolation level repeatable read read only", async tx => {
    await tx`select set_config('ezra.directory_actor','student',true),set_config('ezra.project_student',${buyer.space},true)`;
    const rows = await tx`select * from ezra_profiles.student_marketplace_projects(${filters.search},${filters.category},${filters.skill},${(filters.page-1)*pageSize},${pageSize},null)`;
    const countRows = !rows.length && filters.page > 1
      ? await tx`select total_count from ezra_profiles.student_marketplace_projects(${filters.search},${filters.category},${filters.skill},0,1,null)`
      : rows;
    const [facets] = await tx`select ezra_profiles.student_marketplace_facets() as value`;
    return { projects: rows as unknown as MarketplaceProject[], total: Number(countRows[0]?.total_count ?? 0),
      categories: (facets.value.categories ?? []) as string[], skills: (facets.value.skills ?? []) as string[], pageSize };
  });
}

export async function getMarketplaceProject(projectId: string): Promise<MarketplaceProject | null> {
  const buyer = await requireMarketplace();
  if (buyer.actor !== "student") throw new Error("Registered Student sign-in required.");
  if (!uuid.test(projectId)) return null;
  return database().begin("isolation level repeatable read read only", async tx => {
    await tx`select set_config('ezra.directory_actor','student',true),set_config('ezra.project_student',${buyer.space},true)`;
    const [row] = await tx`select * from ezra_profiles.student_marketplace_projects('','','',0,1,${projectId}::uuid)`;
    return row as MarketplaceProject | undefined ?? null;
  });
}
