import { mockProjects } from "@/components/student/projects/details/project-details-data";
import { requireMarketplace } from "@/lib/learning/access";
import { AccessGate } from "@/components/student/progress/access-gate";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { ProjectMarketplace } from "@/components/student/projects/project-marketplace";
import { DatabaseMarketplace } from "@/components/student/projects/database-marketplace";
import { listMarketplaceProjects } from "@/lib/projects/marketplace";
export const metadata: Metadata = { title: "Project Opportunities | EzraTech", description: "Browse approved SME projects." };
type Search = Record<string,string|string[]|undefined>;
const field = (value: Search[string]) => (typeof value === "string" ? value : "").trim().slice(0,100);
export default async function StudentProjectsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const buyer = await requireMarketplace();
  if (buyer.actor === "student") {
    const params = await searchParams;
    const filters = { search: field(params.search), category: field(params.category), skill: field(params.skill),
      page: Math.min(1000,Math.max(1,Number.parseInt(field(params.page),10)||1)) };
    const data = await listMarketplaceProjects(filters);
    return <DashboardShell activePath="/student/projects" title="Project Opportunities" subtitle="Explore approved projects from SME partners."><DatabaseMarketplace {...data} filters={filters} /></DashboardShell>;
  }
  return <DashboardShell activePath="/student/projects" title="Project Opportunities" subtitle="Explore approved SME projects that align with your demonstrated skills, availability and career goals."><AccessGate kind="projects"><ProjectMarketplace projects={mockProjects} /></AccessGate></DashboardShell>;
}
