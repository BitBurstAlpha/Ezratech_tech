import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminSME } from "@/lib/projects/admin";
import { managementAdministrator, session } from "@/lib/packages/session";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const display = (value: string | null) => value || "Not provided";
export default async function AdminSMEDetailsPage({ params }: { params: Promise<{ companyId: string }> }) {
  if (!managementAdministrator(await session())) return <AdminShell activeItem="SMEs" title="SME Details"><p className="rounded-xl border border-border bg-white p-6 text-sm">Platform Admin access required.</p></AdminShell>;
  const { companyId } = await params;
  if (!uuid.test(companyId)) notFound();
  const record = await getAdminSME(companyId);
  if (!record) notFound();
  const { company, supervisors, projects } = record;
  const counts = [
    ["Projects Created",projects.length],["Published Projects",projects.filter(p => p.status === "approved" && p.published).length],
    ["Pending Approvals",projects.filter(p => p.pending_count > 0).length],
    ["Applications",projects.reduce((total,p) => total + p.applications_count,0)],
    ["Selected Students",projects.reduce((total,p) => total + p.selected_count,0)],
    ["Active Supervisors",supervisors.filter(person => person.active).length],
  ];
  return <AdminShell activeItem="SMEs" title={company.name} subtitle="SME details and project activity.">
    <Link href="/admin/smes" className="text-sm font-semibold text-primary">← SME Overview</Link>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">{counts.map(([label,value]) => <div key={label} className="rounded-xl border border-border bg-white p-4"><p className="text-xs text-muted">{label}</p><p className="mt-2 text-2xl font-semibold text-primary">{value}</p></div>)}</div>
    <div className="grid gap-6 lg:grid-cols-2"><section className="rounded-xl border border-border bg-white p-5"><h2 className="text-lg font-semibold">Company Overview</h2><dl className="mt-4 space-y-3 text-sm">{[
      ["Industry",company.industry],["Company size",company.company_size],["Description",company.description],
      ["Website",company.website],["Contact",company.contact_name],["Email",company.contact_email],
      ["Phone",company.contact_phone],["Location",[company.city,company.country].filter(Boolean).join(", ")],
    ].map(([label,value]) => <div key={label}><dt className="text-xs font-semibold text-muted">{label}</dt><dd className="mt-1 whitespace-pre-wrap">{display(value)}</dd></div>)}</dl></section><section className="rounded-xl border border-border bg-white p-5"><h2 className="text-lg font-semibold">Company Supervisors ({supervisors.length})</h2>{supervisors.length ? <ul className="mt-4 space-y-4">{supervisors.map(person => <li key={person.id} className="border-b border-border pb-3 text-sm"><p className="font-semibold">{person.name}</p><p className="text-muted">{person.job_title} · {person.department}</p><p className="text-muted">{person.email}</p><p className="mt-1 text-xs text-muted">{person.active ? "Active" : "Inactive"} · {person.project_count} assigned projects</p><ul className="mt-2 space-y-1">{projects.filter(project => project.primary_supervisor_id === person.id).map(project => <li key={project.id}><Link href={`/admin/project-approvals/${project.id}`} className="text-xs font-semibold text-primary">{project.title} · {project.status.replaceAll("_", " ")}</Link></li>)}</ul></li>)}</ul> : <p className="mt-4 text-sm text-muted">No supervisors recorded.</p>}</section></div>
    <section className="rounded-xl border border-border bg-white"><h2 className="border-b border-border p-5 text-lg font-semibold">SME Projects ({projects.length})</h2>{projects.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="border-b border-border bg-section text-xs text-muted"><tr>{["Project","Supervisor","Status","Applications","Active Applicants","Selected","Remaining Capacity","Action"].map(label => <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{projects.map(project => <tr key={project.id} className="border-b border-border last:border-0"><td className="px-4 py-4 font-semibold">{project.title}</td><td className="px-4 py-4">{project.supervisor_name ?? "Not assigned"}</td><td className="px-4 py-4">{project.pending_count ? "Pending Review" : project.status === "approved" && project.published ? "Published" : project.status.replaceAll("_"," ")}</td><td className="px-4 py-4">{project.applications_count}</td><td className="px-4 py-4">{project.active_applicants_count}</td><td className="px-4 py-4">{project.selected_count}</td><td className="px-4 py-4">{project.status === "approved" ? Math.max(0,project.capacity-project.selected_count) : "—"}</td><td className="px-4 py-4"><Link href={`/admin/project-approvals/${project.id}`} className="font-semibold text-primary">View Review</Link></td></tr>)}</tbody></table></div> : <p className="p-6 text-sm text-muted">This SME has no projects yet.</p>}</section>
  </AdminShell>;
}
