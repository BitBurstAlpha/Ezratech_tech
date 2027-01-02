import "server-only";
import { database } from "@/lib/packages/store";
import { managementAdministrator, session } from "@/lib/packages/session";
import { readLearning } from "@/lib/learning/store";
import { projectsAccessible } from "@/components/student/progress/progress-state";
import { validateProjectInput, type ProjectInput } from "./model";

/** Database calls stay server only. Never accept an actor, company, or student ID from a request body. */
export class ProjectAccessError extends Error {}

async function smeAccount() {
  const actor = await session();
  if (actor?.role !== "sme" || actor.actor !== "sme") throw new ProjectAccessError("SME sign-in required.");
  return actor.space;
}

async function platformAdmin() {
  const id = managementAdministrator(await session());
  if (!id) throw new ProjectAccessError("Platform Admin sign-in required.");
  return id;
}

export async function submitProject(projectId: string | null, payload: unknown) {
  const accountId = await smeAccount();
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new ProjectAccessError("Invalid project details.");
  const issue = validateProjectInput(payload as ProjectInput, true);
  if (issue) throw new ProjectAccessError(issue);
  return database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    const [company] = await tx`select id from ezra_profiles.companies where owner_account_id=${accountId}`;
    if (!company) throw new ProjectAccessError("Company profile unavailable.");
    const [result] = await tx`select ezra_profiles.submit_sme_project(${projectId}::uuid,${company.id}::uuid,${tx.json(payload as Record<string, string | number | string[]>)}::jsonb) as id`;
    return String(result.id);
  });
}

export async function saveProjectDraft(projectId: string | null, payload: unknown) {
  const accountId = await smeAccount();
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new ProjectAccessError("Invalid draft details.");
  const issue = validateProjectInput(payload as ProjectInput, false);
  if (issue) throw new ProjectAccessError(issue);
  return database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    const [company] = await tx`select id from ezra_profiles.companies where owner_account_id=${accountId}`;
    if (!company) throw new ProjectAccessError("Company profile unavailable.");
    const [result] = await tx`select ezra_profiles.save_sme_project_draft(${projectId}::uuid,${company.id}::uuid,${tx.json(payload as Record<string, string | number | string[]>)}::jsonb) as id`;
    return String(result.id);
  });
}

export type SMEProjectRecord = {
  id: string; title: string; description: string; category: string; required_skills: string[];
  objectives: string[]; deliverables: string[]; duration_weeks: number | null;
  starts_on: string | null; ends_on: string | null; application_deadline: string | null;
  capacity: number; primary_supervisor_id: string | null; supervisor_name: string | null;
  supervisor_email: string | null; supervisor_phone: string | null; supervisor_job_title: string | null;
  supervisor_active: boolean | null;
  status: string; availability_status: string; published: boolean; revision: number;
  approved_revision: number | null; created_at: string; updated_at: string;
  pending_revision: number | null; latest_review_decision: string | null;
  applications_count: number; active_applicants_count: number; under_review_count: number; selected_count: number;
  available_places: number;
};

export async function listSMEProjects(): Promise<SMEProjectRecord[]> {
  const accountId = await smeAccount();
  return database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    const rows = await tx`select p.*,s.name as supervisor_name,s.email as supervisor_email,
      s.phone as supervisor_phone,s.job_title as supervisor_job_title,s.active as supervisor_active,
      (select max(r.revision) from ezra_profiles.project_revisions r where r.project_id=p.id and not exists
       (select 1 from ezra_profiles.project_approval_history h where h.project_id=r.project_id and h.revision=r.revision)) as pending_revision,
      (select h.decision from ezra_profiles.project_approval_history h where h.project_id=p.id order by h.revision desc limit 1) as latest_review_decision,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id) as applications_count,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status not in ('withdrawn','rejected')) as active_applicants_count,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status='under_review') as under_review_count,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status='selected') as selected_count,
      case when p.status='approved' and p.published and p.availability_status='open' and
        (p.application_deadline is null or p.application_deadline>=current_date)
        then greatest(0,p.capacity-(select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status='selected')) else 0 end as available_places
      from ezra_profiles.sme_projects p left join ezra_profiles.supervisors s on s.id=p.primary_supervisor_id
      order by p.updated_at desc,p.id`;
    return rows as unknown as SMEProjectRecord[];
  });
}

export async function getSMEProject(projectId: string) {
  const accountId = await smeAccount();
  return database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    const [project] = await tx`select p.*,s.name as supervisor_name,s.email as supervisor_email,
      s.phone as supervisor_phone,s.job_title as supervisor_job_title,s.active as supervisor_active,
      (select max(r.revision) from ezra_profiles.project_revisions r where r.project_id=p.id and not exists
       (select 1 from ezra_profiles.project_approval_history h where h.project_id=r.project_id and h.revision=r.revision)) as pending_revision,
      (select h.decision from ezra_profiles.project_approval_history h where h.project_id=p.id order by h.revision desc limit 1) as latest_review_decision,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id) as applications_count,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status not in ('withdrawn','rejected')) as active_applicants_count,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status='under_review') as under_review_count,
      (select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status='selected') as selected_count,
      case when p.status='approved' and p.published and p.availability_status='open' and
        (p.application_deadline is null or p.application_deadline>=current_date)
        then greatest(0,p.capacity-(select count(*)::int from ezra_profiles.project_applications a where a.project_id=p.id and a.status='selected')) else 0 end as available_places
      from ezra_profiles.sme_projects p left join ezra_profiles.supervisors s on s.id=p.primary_supervisor_id where p.id=${projectId}::uuid`;
    if (!project) return null;
    const [working] = await tx`select payload,updated_at from ezra_profiles.project_working_drafts where project_id=${projectId}::uuid`;
    const [pending] = await tx`select r.revision,r.payload,r.submitted_at from ezra_profiles.project_revisions r
      where r.project_id=${projectId}::uuid and not exists
      (select 1 from ezra_profiles.project_approval_history h where h.project_id=r.project_id and h.revision=r.revision)
      order by r.revision desc limit 1`;
    const history = await tx`select revision,reviewer_id,decision,feedback,decided_at from ezra_profiles.project_approval_history
      where project_id=${projectId}::uuid order by decided_at desc,id desc`;
    const submissions = await tx`select revision,submitted_at from ezra_profiles.project_revisions
      where project_id=${projectId}::uuid order by revision desc`;
    const [lastReviewed] = await tx`select r.payload from ezra_profiles.project_revisions r
      join ezra_profiles.project_approval_history h on h.project_id=r.project_id and h.revision=r.revision
      where r.project_id=${projectId}::uuid and h.decision in ('changes_requested','rejected')
      order by r.revision desc limit 1`;
    return { project: project as unknown as SMEProjectRecord,
      working: working?.payload as ProjectInput | undefined,
      pending: pending as { revision: number; payload: ProjectInput; submitted_at: string } | undefined,
      lastReviewed: lastReviewed?.payload as ProjectInput | undefined,
      history: history as unknown as { revision: number; reviewer_id: string; decision: string; feedback: string; decided_at: string }[],
      submissions: submissions as unknown as { revision: number; submitted_at: string }[] };
  });
}

export async function startProjectReview(projectId: string, expectedRevision: number) {
  const adminId = await platformAdmin();
  return database().begin(async tx => {
    await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id',${adminId},true)`;
    await tx`select ezra_profiles.start_sme_project_review(${projectId}::uuid,${expectedRevision})`;
  });
}

export async function reviewProject(projectId: string, expectedRevision: number, decision: "approved" | "changes_requested" | "rejected", feedback: string) {
  const adminId = await platformAdmin();
  return database().begin(async tx => {
    await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id',${adminId},true)`;
    await tx`select ezra_profiles.decide_sme_project(${projectId}::uuid,${expectedRevision},${decision},${feedback})`;
  });
}

export async function publishProject(projectId: string, published: boolean) {
  const adminId = await platformAdmin();
  return database().begin(async tx => {
    await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id',${adminId},true)`;
    await tx`select ezra_profiles.publish_sme_project(${projectId}::uuid,${published})`;
  });
}

export async function setProjectAvailability(projectId: string, status: "open" | "applications_closed" | "suspended" | "archived") {
  const adminId = await platformAdmin();
  return database().begin(async tx => {
    await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id',${adminId},true)`;
    await tx`select ezra_profiles.set_sme_project_availability(${projectId}::uuid,${status})`;
  });
}

/** Admin review receives the live approved row and the private pending payload separately. */
export async function getProjectReview(projectId: string) {
  const adminId = await platformAdmin();
  return database().begin(async tx => {
    await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id',${adminId},true)`;
    const [project] = await tx`select * from ezra_profiles.sme_projects where id=${projectId}::uuid`;
    if (!project) throw new ProjectAccessError("Project unavailable.");
    const [proposed] = await tx`select r.revision,r.payload,r.submitted_at from ezra_profiles.project_revisions r
      where r.project_id=${projectId}::uuid and not exists
      (select 1 from ezra_profiles.project_approval_history h where h.project_id=r.project_id and h.revision=r.revision)
      order by r.revision desc limit 1`;
    return { approved: project.approved_revision ? project : null, proposed: proposed ?? null, project };
  });
}

export async function applyToProject(projectId: string) {
  const actor = await session();
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) throw new ProjectAccessError("Project unavailable.");
  if (actor?.role !== "student" || actor.actor !== "student" || !projectsAccessible(await readLearning(actor.user)))
    throw new ProjectAccessError("Complete your mandatory courses before applying.");
  return database().begin(async tx => {
    await tx`select set_config('ezra.directory_actor','student',true),set_config('ezra.project_student',${actor.space},true)`;
    const [result] = await tx`select ezra_profiles.apply_to_sme_project(${projectId}::uuid,${actor.space}::uuid) as id`;
    return String(result.id);
  });
}

export async function decideApplication(applicationId: string, decision: "under_review" | "selected" | "rejected", details: string) {
  const accountId = await smeAccount();
  if (!/^[0-9a-f-]{36}$/i.test(applicationId) || details.length > 2000 || (decision === "rejected" && !details.trim()))
    throw new ProjectAccessError("Provide feedback when rejecting an application.");
  return database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    await tx`select ezra_profiles.decide_project_application(${applicationId}::uuid,${decision},${details})`;
  });
}

export async function withdrawApplication(applicationId: string) {
  const actor = await session();
  if (actor?.role !== "student" || actor.actor !== "student") throw new ProjectAccessError("Student sign-in required.");
  return database().begin(async tx => {
    await tx`select set_config('ezra.directory_actor','student',true),set_config('ezra.project_student',${actor.space},true)`;
    await tx`select ezra_profiles.withdraw_project_application(${applicationId}::uuid)`;
  });
}
