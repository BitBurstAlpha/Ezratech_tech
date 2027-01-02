import Link from "next/link";
import { SMEDashboardShell } from "./dashboard-shell";
import { SMEAction, SMECard } from "./dashboard-ui";
import type { readSMEDashboard } from "@/lib/sme/dashboard";

type Dashboard = Awaited<ReturnType<typeof readSMEDashboard>>;
const initials = (name: string) => name.split(/\s+/).slice(0,2).map(part => part[0]).filter(Boolean).join("").toUpperCase() || "ET";

export function RealSMEDashboard({ data }: { data: Dashboard }) {
  const { company, completion, completionPercent, projects, applications, analytics } = data;
  const metrics = [
    ["Total Projects",analytics.totalProjects],["Draft Projects",analytics.drafts],
    ["Pending Approvals",analytics.pendingApprovals],["Published Projects",analytics.published],
    ["Total Applications",analytics.totalApplications],["Active Applicants",analytics.activeApplicants],
    ["Applications Under Review",analytics.applicationsUnderReview],["Selected Students",analytics.selectedStudents],
    ["Available Project Places",analytics.availablePlaces],
  ] as const;
  const identity = { contact: company.contactName || "SME contact", company: company.name, initials: initials(company.contactName) };
  return <SMEDashboardShell title={`Welcome back, ${company.name}`} subtitle="Track your company profile and prepare for future project opportunities." identity={identity}>
    <div className="grid gap-6 md:grid-cols-3">
      <SMECard title="Company profile"><div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-blue-light text-sm font-bold text-primary">{initials(company.name)}</span><div><p className="text-2xl font-semibold text-ink">{completionPercent}%</p><p className="text-xs text-muted">{completion.completed} of {completion.total} required details</p></div></div><p className="mt-4 text-sm text-muted">{completion.complete ? "Profile details complete" : "Complete the missing details in your company profile."}</p><Link href="/sme/profile" className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">Edit company profile</Link></SMECard>
      <SMECard title="Projects"><p className="text-2xl font-semibold text-ink">{projects.count}</p><Link href="/sme/projects" className="mt-2 inline-block text-sm font-semibold text-primary">Manage projects</Link></SMECard>
      <SMECard title="Student applications"><p className="text-2xl font-semibold text-ink">{applications.count}</p><p className="mt-2 text-sm leading-6 text-muted">Applications received across your projects</p></SMECard>
    </div>
    <section aria-label="Company project analytics" className="space-y-3"><h2 className="text-lg font-semibold">Project & Application Analytics</h2><p className="text-xs text-muted">Active applicants exclude withdrawn and rejected applications. Available places count published projects accepting applications.</p><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(([label,value])=><div key={label} className="rounded-xl border border-border bg-white p-4"><p className="text-xs font-semibold text-muted">{label}</p><p className="mt-2 text-2xl font-semibold text-primary">{value}</p></div>)}</div></section>
    {company.status !== "complete" && <SMECard title="Complete your company onboarding"><p className="mb-4 text-sm leading-6 text-muted">Your saved progress is at step {company.step + 1} of 4. Finish the remaining steps to complete onboarding.</p><SMEAction href="/sme/onboarding" primary>Continue onboarding</SMEAction></SMECard>}
    {company.status === "complete" && <SMECard title="Onboarding status"><p className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">Completed</p><p className="mt-3 text-sm text-muted">Your onboarding details are saved. Company profile completeness is tracked separately.</p></SMECard>}
    <SMECard title="Project overview" id="projects"><div className="rounded-lg border border-dashed border-border bg-section p-6 text-center"><h3 className="font-semibold">{projects.count ? `${projects.count} company projects` : "No projects yet"}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">Create and submit project briefs for Admin review.</p><Link href="/sme/projects" className="mt-3 inline-block text-sm font-semibold text-primary">View Projects</Link></div></SMECard>
    <div className="grid items-start gap-6 lg:grid-cols-12"><SMECard title="Quick actions" className="lg:col-span-8"><div className="grid gap-3 sm:grid-cols-2"><Link href="/sme/profile" className="rounded-lg border border-border p-4 text-sm font-semibold text-primary hover:border-primary hover:bg-blue-light">Edit company profile →</Link><Link href="/sme/onboarding" className="rounded-lg border border-border p-4 text-sm font-semibold text-primary hover:border-primary hover:bg-blue-light">{company.status === "complete" ? "Review onboarding" : "Complete onboarding"} →</Link><Link href="/sme/projects/new" className="rounded-lg border border-border p-4 text-sm font-semibold text-primary hover:border-primary hover:bg-blue-light">Create Project →</Link></div></SMECard><SMECard title="Recent activity" className="lg:col-span-4"><p className="text-sm leading-6 text-muted">No persisted company activity is available yet.</p></SMECard></div>
  </SMEDashboardShell>;
}
