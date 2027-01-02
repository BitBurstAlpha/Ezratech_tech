import Link from "next/link";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { SMECard } from "@/components/sme/dashboard-ui";
import type { SMEProjectRecord } from "@/lib/projects/store";
import { summarizeSMEProjects } from "@/lib/projects/metrics";

export type ProjectIdentity = { contact: string; company: string; initials: string };
export function projectLabel(project: SMEProjectRecord) {
  if (project.availability_status === "archived") return "Archived";
  if (project.availability_status === "suspended") return "Suspended";
  if (project.status === "approved" && project.pending_revision) return project.published ? "Published · Revision Pending" : "Revision Pending";
  if (project.status === "approved" && project.published && project.latest_review_decision === "changes_requested") return "Published · Changes Requested";
  if (project.status === "approved" && project.published && project.latest_review_decision === "rejected") return "Published · Revision Rejected";
  if (project.status === "approved" && project.availability_status === "applications_closed") return "Applications Closed";
  if (project.status === "approved" && project.published) return "Approved & Published";
  if (project.status === "submitted") return "Pending Approval";
  if (project.status === "changes_requested") return "Changes Requested";
  if (project.status === "rejected") return "Rejected";
  return "Draft";
}

export function ManagedProjectDashboard({ projects, identity }: { projects: SMEProjectRecord[]; identity: ProjectIdentity }) {
  const analytics = summarizeSMEProjects(projects);
  const counts = [
    { label: "Total Projects", value: analytics.totalProjects },
    { label: "Draft Projects", value: analytics.drafts },
    { label: "Pending Approval", value: analytics.pendingApprovals },
    { label: "Approved & Published", value: analytics.published },
    { label: "Applications Received", value: analytics.totalApplications },
    { label: "Active Applicants", value: analytics.activeApplicants },
    { label: "Applications Under Review", value: analytics.applicationsUnderReview },
    { label: "Selected Students", value: analytics.selectedStudents },
    { label: "Available Project Places", value: analytics.availablePlaces },
  ];
  return <SMEDashboardShell activeItem="Projects" title="Projects" subtitle="Create projects, follow Admin review and track student applications." identity={identity}>
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">Your company projects</p><Link href="/sme/projects/new" className="rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-dashboard-blue">Create Project</Link></div>
    <section aria-label="Project totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{counts.map(item => <SMECard key={item.label} title={item.label}><p className="text-3xl font-semibold text-primary">{item.value}</p></SMECard>)}</section>
    <p className="text-xs text-muted">Applications Received includes withdrawn and rejected submissions. Active Applicants excludes them. Available places count published projects still accepting applications.</p>
    <SMECard title="Your Company Projects">{projects.length ? <div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-sm"><thead className="border-b border-border bg-section text-xs text-muted"><tr>{["Project Title","Assigned Supervisor","Approval Status","Capacity","Applications","Active Applicants","Under Review","Selected","Available Places","Actions"].map(label => <th scope="col" className="px-3 py-3 font-semibold" key={label}>{label}</th>)}</tr></thead><tbody>{projects.map(project => <tr key={project.id} className="border-b border-border last:border-0"><td className="px-3 py-4 font-semibold">{project.title}</td><td className="px-3 py-4">{project.supervisor_name ?? "Not assigned"}</td><td className="px-3 py-4"><span className="rounded-full bg-blue-light px-3 py-1 text-xs font-semibold text-primary">{projectLabel(project)}</span></td><td className="px-3 py-4">{project.capacity}</td><td className="px-3 py-4">{project.applications_count}</td><td className="px-3 py-4">{project.active_applicants_count}</td><td className="px-3 py-4">{project.under_review_count}</td><td className="px-3 py-4">{project.selected_count}</td><td className="px-3 py-4">{project.available_places}</td><td className="px-3 py-4"><div className="flex gap-3"><Link href={`/sme/projects/${project.id}`} className="font-semibold text-primary hover:underline">View</Link><Link href={`/sme/projects/${project.id}/applicants`} className="font-semibold text-primary hover:underline">Applicants</Link>{!project.pending_revision && project.availability_status !== "archived" && <Link href={`/sme/projects/${project.id}/edit`} className="font-semibold text-primary hover:underline">{["changes_requested","rejected"].includes(project.latest_review_decision ?? "") ? "Review Feedback" : "Edit"}</Link>}</div></td></tr>)}</tbody></table></div> : <div className="py-8 text-center"><p className="text-sm text-muted">No projects yet. Create a draft to begin.</p><Link href="/sme/projects/new" className="mt-4 inline-block text-sm font-semibold text-primary">Create Project</Link></div>}</SMECard>
  </SMEDashboardShell>;
}
