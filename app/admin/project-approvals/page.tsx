import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { adminProjectCounts, listAdminProjectQueue, type QueueStatus } from "@/lib/projects/admin";
import { managementAdministrator, session } from "@/lib/packages/session";

const filters: { value: QueueStatus; label: string }[] = [
  { value: "pending", label: "Pending Approval" }, { value: "under_review", label: "Under Review" },
  { value: "changes_requested", label: "Changes Requested" }, { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" }, { value: "all", label: "All Submissions" },
];
const date = (value: string) => String(value).slice(0,10);
export default async function AdminProjectApprovalsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  if (!managementAdministrator(await session())) return <AdminShell activeItem="Project Reviews" title="Project Approval Queue"><p className="rounded-xl border border-border bg-white p-6 text-sm">Sign in as a Platform Admin to review submitted SME projects. <Link href="/admin/dashboard#review-queue" className="font-semibold text-primary">View presenter demo</Link></p></AdminShell>;
  const query = await searchParams;
  const status = filters.some(item => item.value === query.status) ? query.status as QueueStatus : "pending";
  const search = query.q ?? "";
  const page = Number(query.page ?? 1);
  const [queue, counts] = await Promise.all([listAdminProjectQueue(status, search, page), adminProjectCounts()]);
  const href = (nextStatus: QueueStatus, nextPage = 1) => `/admin/project-approvals?status=${nextStatus}&q=${encodeURIComponent(search)}&page=${nextPage}`;
  return <AdminShell activeItem="Project Reviews" title="Project Approval Queue" subtitle="Review SME submissions and proposed revisions.">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
      ["Pending Approval",counts.pending],["Under Review",counts.underReview],["Approved & Published",counts.approved],["Rejected Submissions",counts.rejected],
    ].map(([label, value]) => <div key={label} className="rounded-xl border border-border bg-white p-5"><p className="text-sm text-muted">{label}</p><p className="mt-3 text-3xl font-semibold text-primary">{value}</p></div>)}</div>
    <section className="rounded-xl border border-border bg-white"><div className="space-y-4 border-b border-border p-5"><div className="flex flex-wrap gap-2" role="group" aria-label="Review status">{filters.map(item => <Link key={item.value} href={href(item.value)} aria-current={status === item.value ? "page" : undefined} className={`rounded-lg px-3 py-2 text-xs font-semibold ${status === item.value ? "bg-primary text-white" : "bg-section text-muted hover:text-primary"}`}>{item.label}</Link>)}</div><form action="/admin/project-approvals" method="get" className="flex flex-wrap gap-2"><input type="hidden" name="status" value={status} /><label className="sr-only" htmlFor="project-approval-search">Search by project or SME</label><input id="project-approval-search" name="q" type="search" defaultValue={search} placeholder="Search by project or SME" className="min-w-[240px] flex-1 rounded-lg border border-border px-3 py-2 text-sm" /><button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Search</button></form></div>
      {queue.rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="border-b border-border bg-section text-xs text-muted"><tr>{["Project","SME","Supervisor","Submitted","Category","Status","Revision","Action"].map(label => <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{queue.rows.map(row => <tr key={row.id} className="border-b border-border last:border-0"><td className="px-4 py-4 font-semibold">{row.title}</td><td className="px-4 py-4"><Link href={`/admin/smes/${row.company_id}`} className="text-primary hover:underline">{row.company_name}</Link></td><td className="px-4 py-4">{row.supervisor_name ?? "Not assigned"}{row.supervisor_name && <span className="block text-xs text-muted">{row.supervisor_active ? "Active" : "Inactive"}</span>}</td><td className="px-4 py-4">{date(row.submitted_at)}</td><td className="px-4 py-4">{row.category}</td><td className="px-4 py-4"><span className="rounded-full bg-blue-light px-2.5 py-1 text-xs font-semibold text-primary">{filters.find(item => item.value === row.review_status)?.label}</span></td><td className="px-4 py-4">{row.revision}</td><td className="px-4 py-4"><Link href={`/admin/project-approvals/${row.id}`} className="font-semibold text-primary hover:underline">Review</Link></td></tr>)}</tbody></table></div> : <p className="p-8 text-sm text-muted">No submissions match this filter.</p>}
      <div className="flex items-center justify-between gap-4 border-t border-border p-5 text-sm"><p>{queue.total} submissions · Page {queue.page}</p><div className="flex gap-3">{queue.page > 1 && <Link href={href(status,queue.page-1)} className="font-semibold text-primary">Previous</Link>}{queue.page * queue.pageSize < queue.total && <Link href={href(status,queue.page+1)} className="font-semibold text-primary">Next</Link>}</div></div>
    </section>
  </AdminShell>;
}
