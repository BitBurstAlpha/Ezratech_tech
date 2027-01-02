import { notFound } from "next/navigation";
import { requireMarketplace } from "@/lib/learning/access";
import { mockProjects } from "@/components/student/projects/details/project-details-data";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { DashboardCard, DashboardLink } from "@/components/student/dashboard/dashboard-card";
import { getMarketplaceProject } from "@/lib/projects/marketplace";
import { marketplaceDate } from "@/components/student/projects/database-marketplace";
import { ApplyProjectButton } from "@/components/student/projects/application-controls";

export default async function ProjectPage({ params }: PageProps<"/student/projects/[projectId]">) {
  const buyer = await requireMarketplace();
  const { projectId } = await params;
  if (buyer.actor === "student") {
    const project = await getMarketplaceProject(projectId);
    if (!project) notFound();
    return <DashboardShell activePath="/student/projects" title={project.title} subtitle={project.company_name}>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]"><div className="space-y-6">
        <DashboardCard title="Project Description"><p className="whitespace-pre-wrap text-sm leading-7">{project.description}</p></DashboardCard>
        <DashboardCard title="Project Objectives"><ul className="list-inside list-disc space-y-2 text-sm">{project.objectives.map(value=><li key={value}>{value}</li>)}</ul></DashboardCard>
        <DashboardCard title="Expected Deliverables"><ul className="list-inside list-disc space-y-2 text-sm">{project.deliverables.map(value=><li key={value}>{value}</li>)}</ul></DashboardCard>
        <DashboardCard title="Required Skills"><div className="flex flex-wrap gap-2">{project.required_skills.map(value=><span key={value} className="rounded-md bg-section px-3 py-1.5 text-xs">{value}</span>)}</div></DashboardCard>
      </div><div className="space-y-6"><DashboardCard title="Project Summary"><dl className="space-y-3 text-sm">{[
        ["Company",project.company_name],["Category",project.category],["Duration",`${project.duration_weeks} weeks`],
        ["Start date",marketplaceDate(project.starts_on)],["End date",marketplaceDate(project.ends_on)],
        ["Application deadline",marketplaceDate(project.application_deadline)],
        ["Available places",`${project.available_places} of ${project.capacity}`],
        ["Supervisor",project.supervisor_name ? `${project.supervisor_name}${project.supervisor_job_title ? ` · ${project.supervisor_job_title}` : ""}` : "To be confirmed"],
      ].map(([label,value])=><div key={label} className="flex justify-between gap-3"><dt className="text-muted">{label}</dt><dd className="text-right font-medium">{value}</dd></div>)}</dl></DashboardCard>
      <DashboardCard title="Apply for this project"><ApplyProjectButton projectId={project.id} /><p className="mt-3 text-xs leading-5 text-muted">Applications are saved to your account and can be tracked in My Applications.</p></DashboardCard></div></div>
      <div className="mt-6"><DashboardLink href="/student/projects">Back to Project Marketplace</DashboardLink></div>
    </DashboardShell>;
  }
  const project = mockProjects.find(item => item.id === projectId);
  if (!project) notFound();

  return <DashboardShell activePath="/student/projects" title={project.title} subtitle={project.company}>
    <DashboardCard title="Project brief">
      <p>{project.description}</p>
      <p className="my-4 text-sm text-muted">{project.category} · {project.workingStyle} · {project.duration} weeks · {project.weeklyCommitment} hours per week</p>
      <p className="text-sm">Required skills · {project.requiredSkills.join(", ")}</p>
    </DashboardCard>
    <DashboardCard title="Why this project matches your profile">
      <ul className="list-inside list-disc space-y-2 text-sm">{project.matchReasons.map(reason => <li key={reason.text}>{reason.text}</li>)}</ul>
    </DashboardCard>
    <DashboardLink href="/student/projects">Back to Project Marketplace</DashboardLink>
  </DashboardShell>;
}
