import Link from "next/link";
import type { MarketplaceFilters, MarketplaceProject } from "@/lib/projects/marketplace";

const input = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink";
function query(filters: MarketplaceFilters, page: number) {
  const values = new URLSearchParams();
  if (filters.search) values.set("search",filters.search);
  if (filters.category) values.set("category",filters.category);
  if (filters.skill) values.set("skill",filters.skill);
  if (page>1) values.set("page",String(page));
  return `/student/projects?${values}`;
}
function date(value: Date | string | null) {
  if (!value) return "Not specified";
  const day = value instanceof Date ? (Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0,10)) : value.slice(0,10);
  const parsed = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? "Not specified" : parsed.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
}

export function DatabaseMarketplace({ projects,total,categories,skills,pageSize,filters }: {
  projects: MarketplaceProject[]; total: number; categories: string[]; skills: string[]; pageSize: number; filters: MarketplaceFilters;
}) {
  return <div className="space-y-6">
    <section aria-label="Search and filter projects" className="rounded-xl border border-border bg-white p-5 sm:p-6">
      <form action="/student/projects" method="get" className="grid gap-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
        <label className="text-sm font-semibold">Search projects<input className={`${input} mt-2`} type="search" name="search" defaultValue={filters.search} placeholder="Title or description" /></label>
        <label className="text-sm font-semibold">Category<select className={`${input} mt-2`} name="category" defaultValue={filters.category}><option value="">All categories</option>{categories.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="text-sm font-semibold">Required skill<select className={`${input} mt-2`} name="skill" defaultValue={filters.skill}><option value="">All skills</option>{skills.map(value=><option key={value}>{value}</option>)}</select></label>
        <button className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover" type="submit">Search</button>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted"><p role="status">{total} approved {total===1?"project":"projects"} found</p><div className="flex gap-4"><Link href="/student/applications" className="font-semibold text-primary">My Applications</Link><Link href="/student/projects" className="font-semibold text-primary">Clear filters</Link></div></div>
    </section>
    {projects.length ? <div className="grid gap-5 lg:grid-cols-2">{projects.map(project=><article key={project.id} className="flex flex-col rounded-xl border border-border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold text-primary">{project.company_name}</p><span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">Open for applications</span></div>
      <h2 className="mt-3 text-xl font-semibold">{project.title}</h2><p className="mt-1 text-xs text-muted">{project.category}</p>
      <p className="mt-4 line-clamp-3 text-sm leading-6 text-muted">{project.description}</p>
      <div className="mt-4 flex flex-wrap gap-2">{project.required_skills.map(skill=><span key={skill} className="rounded-md bg-section px-2.5 py-1 text-xs text-muted">{skill}</span>)}</div>
      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs"><div><dt className="text-muted">Duration</dt><dd className="mt-1 font-semibold">{project.duration_weeks} weeks</dd></div><div><dt className="text-muted">Deadline</dt><dd className="mt-1 font-semibold">{date(project.application_deadline)}</dd></div><div><dt className="text-muted">Available places</dt><dd className="mt-1 font-semibold">{project.available_places} of {project.capacity}</dd></div><div><dt className="text-muted">Status</dt><dd className="mt-1 font-semibold">Published</dd></div></dl>
      <Link href={`/student/projects/${project.id}`} prefetch={false} className="mt-5 inline-flex justify-center rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover">View Details</Link>
    </article>)}</div> : <section className="rounded-xl border border-border bg-white p-8 text-center"><h2 className="text-lg font-semibold">No matching published projects</h2><p className="mt-2 text-sm text-muted">Try a different title, category or skill.</p><Link href="/student/projects" className="mt-4 inline-block text-sm font-semibold text-primary">Clear filters</Link></section>}
    <nav aria-label="Project pages" className="flex justify-between text-sm font-semibold">{filters.page>1?<Link href={query(filters,filters.page-1)} className="text-primary">Previous page</Link>:<span/>}{total>filters.page*pageSize&&<Link href={query(filters,filters.page+1)} className="text-primary">Next page</Link>}</nav>
  </div>;
}
export { date as marketplaceDate };
