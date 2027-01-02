import "server-only";
import { database } from "@/lib/packages/store";
import { session } from "@/lib/packages/session";
import { ProjectAccessError } from "./store";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type ApplicationStatus = "applied" | "under_review" | "selected" | "rejected" | "withdrawn";
export type ApplicationHistory = { status: ApplicationStatus; at: string; details: string | null };
export type StudentApplication = { id: string; project_id: string; project_title: string; company_name: string;
  applied_at: string; status: ApplicationStatus; reviewed_at: string | null; feedback: string | null; history: ApplicationHistory[] };
export type SMEApplicant = { id: string; project_id: string; student_id: string; student_name: string;
  career_goal: string; skills: string[]; applied_at: string; status: ApplicationStatus;
  reviewed_at: string | null; decision_details: string | null; history: ApplicationHistory[] };

export async function listStudentApplications(): Promise<StudentApplication[]> {
  const actor = await session();
  if (actor?.role !== "student" || actor.actor !== "student") throw new ProjectAccessError("Registered Student sign-in required.");
  return database().begin("isolation level repeatable read read only", async tx => {
    await tx`select set_config('ezra.directory_actor','student',true),set_config('ezra.project_student',${actor.space},true)`;
    return await tx`select * from ezra_profiles.student_project_applications()` as unknown as StudentApplication[];
  });
}

export async function listSMEApplicants(projectId: string): Promise<SMEApplicant[]> {
  const actor = await session();
  if (actor?.role !== "sme" || actor.actor !== "sme" || !uuid.test(projectId)) throw new ProjectAccessError("SME project access required.");
  return database().begin("isolation level repeatable read read only", async tx => {
    await tx`select set_config('app.sme_account_id',${actor.space},true)`;
    return await tx`select * from ezra_profiles.sme_project_applicants(${projectId}::uuid)` as unknown as SMEApplicant[];
  });
}
