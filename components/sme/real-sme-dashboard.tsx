import Link from "next/link";
import { SMEDashboardShell } from "./dashboard-shell";
import { SMEAction, SMECard } from "./dashboard-ui";
import type { readSMEDashboard } from "@/lib/sme/dashboard";

type Dashboard = Awaited<ReturnType<typeof readSMEDashboard>>;
const initials = (name: string) => name.split(/\s+/).slice(0,2).map(part => part[0]).filter(Boolean).join("").toUpperCase() || "ET";

export function RealSMEDashboard({ data }: { data: Dashboard }) {
  const { company, completion, completionPercent } = data;
  const identity = { contact: company.contactName || "SME contact", company: company.name, initials: initials(company.contactName) };
  return <SMEDashboardShell title={`Welcome back, ${company.name}`} subtitle="Track your company profile and prepare for future project opportunities." identity={identity}>
    <div className="grid gap-6 md:grid-cols-3">
      <SMECard title="Company profile"><div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-blue-light text-sm font-bold text-primary">{initials(company.name)}</span><div><p className="text-2xl font-semibold text-ink">{completionPercent}%</p><p className="text-xs text-muted">{completion.completed} of {completion.total} required details</p></div></div><p className="mt-4 text-sm text-muted">{completion.complete ? "Profile details complete" : "Complete the missing details in your company profile."}</p><Link href="/sme/profile" className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">Edit company profile</Link></SMECard>
      <SMECard title="Projects"><p className="text-2xl font-semibold text-ink">—</p><p className="mt-2 text-sm leading-6 text-muted">No company-owned project data source is connected for this account yet.</p></SMECard>
      <SMECard title="Student applications"><p className="text-2xl font-semibold text-ink">—</p><p className="mt-2 text-sm leading-6 text-muted">Application data is not available for this company account yet.</p></SMECard>
    </div>
    {company.status !== "complete" && <SMECard title="Complete your company onboarding"><p className="mb-4 text-sm leading-6 text-muted">Your saved progress is at step {company.step + 1} of 4. Finish the remaining steps to complete onboarding.</p><SMEAction href="/sme/onboarding" primary>Continue onboarding</SMEAction></SMECard>}
    {company.status === "complete" && <SMECard title="Onboarding status"><p className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">Completed</p><p className="mt-3 text-sm text-muted">Your onboarding details are saved. Company profile completeness is tracked separately.</p></SMECard>}
    <SMECard title="Project overview" id="projects"><div className="rounded-lg border border-dashed border-border bg-section p-6 text-center"><h3 className="font-semibold">No persisted projects available</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">The existing project workflow is a presenter demo. Company-owned project records are not connected to this account yet.</p></div></SMECard>
    <div className="grid items-start gap-6 lg:grid-cols-12"><SMECard title="Quick actions" className="lg:col-span-8"><div className="grid gap-3 sm:grid-cols-2"><Link href="/sme/profile" className="rounded-lg border border-border p-4 text-sm font-semibold text-primary hover:border-primary hover:bg-blue-light">Edit company profile →</Link><Link href="/sme/onboarding" className="rounded-lg border border-border p-4 text-sm font-semibold text-primary hover:border-primary hover:bg-blue-light">{company.status === "complete" ? "Review onboarding" : "Complete onboarding"} →</Link><span aria-disabled="true" className="rounded-lg border border-border bg-section p-4 text-sm font-medium text-muted">Manage company projects · unavailable</span></div></SMECard><SMECard title="Recent activity" className="lg:col-span-4"><p className="text-sm leading-6 text-muted">No persisted company activity is available yet.</p></SMECard></div>
  </SMEDashboardShell>;
}
