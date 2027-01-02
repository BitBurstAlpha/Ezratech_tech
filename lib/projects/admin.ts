import "server-only";
import type { TransactionSql } from "postgres";
import { database } from "@/lib/packages/store";
import { managementAdministrator, session } from "@/lib/packages/session";
import { ProjectAccessError } from "./store";
import type { ProjectInput } from "./model";

export type QueueStatus = "pending" | "under_review" | "changes_requested" | "approved" | "rejected" | "all";
export type AdminQueueRow = { id: string; company_id: string; title: string; company_name: string;
  supervisor_name: string | null; supervisor_active: boolean | null;
  category: string; review_status: Exclude<QueueStatus,"all">;
  revision: number; submitted_at: string; published: boolean; approved_revision: number | null };

async function withAdmin<T>(work: (tx: TransactionSql<Record<string, unknown>>) => Promise<T>): Promise<T> {
  const id = managementAdministrator(await session());
  if (!id) throw new ProjectAccessError("Platform Admin sign-in required.");
  return database().begin(async tx => {
    await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id',${id},true)`;
    return work(tx);
  }) as Promise<T>;
}

export async function listAdminProjectQueue(filter: QueueStatus, search: string, page: number) {
  const safeFilter: QueueStatus = ["pending","under_review","changes_requested","approved","rejected","all"].includes(filter) ? filter : "pending";
  const safeSearch = search.trim().slice(0, 100);
  const safePage = Number.isInteger(page) && page > 0 ? Math.min(page, 10000) : 1;
  const pageSize = 20;
  return withAdmin(async tx => {
    const [total] = await tx`select count(*)::int as count from ezra_profiles.admin_project_queue
      where (${safeFilter}='all' or review_status=${safeFilter}) and
      (${safeSearch}='' or title ilike ${`%${safeSearch}%`} or company_name ilike ${`%${safeSearch}%`})`;
    const rows = await tx`select * from ezra_profiles.admin_project_queue
      where (${safeFilter}='all' or review_status=${safeFilter}) and
      (${safeSearch}='' or title ilike ${`%${safeSearch}%`} or company_name ilike ${`%${safeSearch}%`})
      order by submitted_at desc,id limit ${pageSize} offset ${(safePage-1)*pageSize}`;
    return { rows: rows as unknown as AdminQueueRow[], total: Number(total.count), page: safePage, pageSize };
  });
}

export async function adminProjectCounts() {
  return withAdmin(async tx => {
    const [counts] = await tx`select
      count(*) filter(where review_status='pending')::int as pending,
      count(*) filter(where review_status='under_review')::int as under_review,
      count(*) filter(where review_status='rejected')::int as rejected
      from ezra_profiles.admin_project_queue`;
    const [totals] = await tx`select
      (select count(*)::int from ezra_profiles.companies) as total_smes,
      (select count(*)::int from ezra_profiles.sme_projects) as total_projects,
      (select count(*)::int from ezra_profiles.sme_projects where status='draft') as drafts,
      (select count(*)::int from ezra_profiles.sme_projects p where exists
        (select 1 from ezra_profiles.project_revisions r where r.project_id=p.id and not exists
          (select 1 from ezra_profiles.project_approval_history h where h.project_id=r.project_id and h.revision=r.revision))) as pending_approvals,
      (select count(*)::int from ezra_profiles.sme_projects where status='approved' and published and availability_status<>'archived') as published,
      (select count(*)::int from ezra_profiles.project_approval_history where decision='rejected') as rejected_submissions,
      (select count(*)::int from ezra_profiles.sme_projects where availability_status='applications_closed') as closed,
      (select count(*)::int from ezra_profiles.sme_projects where availability_status='archived') as archived,
      (select count(*)::int from ezra_profiles.project_applications) as total_applications,
      (select count(*)::int from ezra_profiles.project_applications where status='under_review') as applications_under_review,
      (select count(*)::int from ezra_profiles.project_applications where status='selected') as selected_students,
      (select count(*)::int from ezra_profiles.supervisors where active) as active_supervisors`;
    return { pending: Number(counts.pending), underReview: Number(counts.under_review),
      approved: Number(totals.published), rejected: Number(counts.rejected),
      totalSMEs: Number(totals.total_smes), totalProjects: Number(totals.total_projects),
      drafts: Number(totals.drafts), pendingApprovals: Number(totals.pending_approvals),
      published: Number(totals.published), rejectedSubmissions: Number(totals.rejected_submissions),
      closed: Number(totals.closed), archived: Number(totals.archived),
      totalApplications: Number(totals.total_applications), applicationsUnderReview: Number(totals.applications_under_review),
      selectedStudents: Number(totals.selected_students), activeSupervisors: Number(totals.active_supervisors) };
  });
}

export async function getAdminProjectDetails(projectId: string) {
  return withAdmin(async tx => {
    const [project] = await tx`select p.*,c.name as company_name,c.industry,c.description as company_description,
      c.contact_name,c.contact_email,s.name as supervisor_name,s.email as supervisor_email,
      s.phone as supervisor_phone,s.active as supervisor_active,s.job_title as supervisor_job_title from ezra_profiles.sme_projects p
      join ezra_profiles.companies c on c.id=p.company_id
      left join ezra_profiles.supervisors s on s.id=p.primary_supervisor_id where p.id=${projectId}::uuid`;
    if (!project) return null;
    const revisions = await tx`select r.revision,r.payload,r.submitted_at,r.review_started_at,r.review_started_by,
      h.decision,h.feedback,h.reviewer_id,h.decided_at from ezra_profiles.project_revisions r
      left join ezra_profiles.project_approval_history h on h.project_id=r.project_id and h.revision=r.revision
      where r.project_id=${projectId}::uuid order by r.revision desc`;
    const supervisors = await tx`select id,name,email,job_title,phone,active from ezra_profiles.supervisors where company_id=${project.company_id}::uuid`;
    return { project: project as Record<string, unknown> & {
      id: string; company_id: string; company_name: string; title: string; description: string;
      category: string; required_skills: string[]; objectives: string[]; deliverables: string[];
      duration_weeks: number; starts_on: string; ends_on: string; application_deadline: string;
      capacity: number; supervisor_name: string | null; status: string; published: boolean;
      approved_revision: number | null; revision: number; availability_status: string;
      industry: string | null; company_description: string | null; contact_name: string | null;
      contact_email: string | null; supervisor_email: string | null; supervisor_phone: string | null;
      supervisor_active: boolean | null; supervisor_job_title: string | null;
    }, revisions: revisions as unknown as { revision: number; payload: ProjectInput; submitted_at: string;
      review_started_at: string | null; review_started_by: string | null; decision: string | null;
      feedback: string | null; reviewer_id: string | null; decided_at: string | null }[],
      supervisors: supervisors as unknown as { id: string; name: string; email: string; job_title: string;
        phone: string | null; active: boolean }[] };
  });
}

export async function listAdminSMEs(search = "", page = 1) {
  const term = search.trim().slice(0,100);
  const safePage = Number.isInteger(page) && page > 0 ? Math.min(page,10000) : 1;
  const pageSize = 20;
  return withAdmin(async tx => {
    const [total] = await tx`select count(*)::int as count from ezra_profiles.companies c
      where ${term}='' or c.name ilike ${`%${term}%`}`;
    const rows = await tx`select c.id,c.name,c.industry,c.city,c.contact_name,
      (select count(*)::int from ezra_profiles.sme_projects p where p.company_id=c.id) as projects_count,
      (select count(*)::int from ezra_profiles.sme_projects p where p.company_id=c.id and p.status='approved' and p.published) as published_count,
      (select count(*)::int from ezra_profiles.sme_projects p where p.company_id=c.id and exists
       (select 1 from ezra_profiles.project_revisions r where r.project_id=p.id and not exists
        (select 1 from ezra_profiles.project_approval_history h where h.project_id=r.project_id and h.revision=r.revision))) as pending_count,
      (select count(*)::int from ezra_profiles.project_applications a join ezra_profiles.sme_projects p on p.id=a.project_id where p.company_id=c.id) as applications_count,
      (select count(*)::int from ezra_profiles.project_applications a join ezra_profiles.sme_projects p on p.id=a.project_id where p.company_id=c.id and a.status='selected') as selected_count,
      (select count(*)::int from ezra_profiles.supervisors s where s.company_id=c.id and s.active) as active_supervisors
      from ezra_profiles.companies c where ${term}='' or c.name ilike ${`%${term}%`}
      order by c.name,c.id limit ${pageSize} offset ${(safePage-1)*pageSize}`;
    return { rows: rows as unknown as { id: string; name: string; industry: string | null; city: string | null;
      contact_name: string | null; projects_count: number; published_count: number; pending_count: number;
      applications_count: number; selected_count: number; active_supervisors: number }[],
      total: Number(total.count), page: safePage, pageSize };
  });
}

export async function getAdminSME(companyId: string) {
  return withAdmin(async tx => {
    const [company] = await tx`select id,name,industry,company_size,website,description,contact_name,contact_email,
      contact_phone,country,city,business_address,created_at from ezra_profiles.companies where id=${companyId}::uuid`;
    if (!company) return null;
    const supervisors = await tx`select s.id,s.name,s.email,s.job_title,s.department,s.active,
      (select count(*)::int from ezra_profiles.sme_projects p where p.primary_supervisor_id=s.id) as project_count
      from ezra_profiles.supervisors s where s.company_id=${companyId}::uuid order by s.name`;
    const projects = await tx`select p.id,p.title,p.status,p.published,p.availability_status,p.capacity,p.created_at,p.primary_supervisor_id,
      s.name as supervisor_name,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id) as applications_count,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status not in ('withdrawn','rejected')) as active_applicants_count,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status='selected') as selected_count,
      (select count(*)::int from ezra_profiles.project_revisions r where r.project_id=p.id and not exists
       (select 1 from ezra_profiles.project_approval_history h where h.project_id=r.project_id and h.revision=r.revision)) as pending_count
      from ezra_profiles.sme_projects p left join ezra_profiles.supervisors s on s.id=p.primary_supervisor_id
      where p.company_id=${companyId}::uuid order by p.created_at desc`;
    return { company: company as { id: string; name: string; industry: string | null; company_size: string | null;
      website: string | null; description: string | null; contact_name: string | null; contact_email: string | null;
      contact_phone: string | null; country: string | null; city: string | null; business_address: string | null;
      created_at: string }, supervisors: supervisors as unknown as { id: string; name: string; email: string;
      job_title: string; department: string; active: boolean; project_count: number }[], projects: projects as unknown as { id: string; title: string;
      status: string; published: boolean; availability_status: string; capacity: number; created_at: string;
      primary_supervisor_id: string | null;
      supervisor_name: string | null; applications_count: number; active_applicants_count: number;
      selected_count: number; pending_count: number }[] };
  });
}
