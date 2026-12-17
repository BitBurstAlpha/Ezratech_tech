import "server-only";
import type { TransactionSql } from "postgres";
import { database } from "@/lib/packages/store";
import { session } from "@/lib/packages/session";

export class SupervisorError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9(). -]{7,30}$/;
type Input = { name: string; email: string; jobTitle: string; department: string; phone: string | null };
function validate(value: unknown): Input {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new SupervisorError("Check the submitted information.", 400);
  const fields = value as Record<string, unknown>;
  if (Object.keys(fields).some(key => !["name", "email", "jobTitle", "department", "phone"].includes(key))) throw new SupervisorError("Check the submitted information.", 400);
  const clean = (key: string, max: number) => {
    if (typeof fields[key] !== "string") throw new SupervisorError("Check the submitted information.", 400);
    const text = fields[key].trim();
    if (!text || text.length > max) throw new SupervisorError("Check the submitted information.", 400);
    return text;
  };
  const name = clean("name", 200), email = clean("email", 254).toLowerCase();
  const jobTitle = clean("jobTitle", 200), department = clean("department", 200);
  const phone = fields.phone == null || fields.phone === "" ? null : clean("phone", 30);
  if (!emailPattern.test(email) || (phone && !phonePattern.test(phone))) throw new SupervisorError("Enter a valid email and phone number.", 400);
  return { name, email, jobTitle, department, phone };
}
function map(row: Record<string, unknown>) {
  return { id: row.id, name: row.name, email: row.email, jobTitle: row.job_title, department: row.department, phone: row.phone, createdAt: row.created_at, updatedAt: row.updated_at };
}
async function owned<T>(work: (tx: TransactionSql<Record<string, unknown>>, companyId: string) => Promise<T>): Promise<T> {
  const actor = await session();
  if (actor?.role !== "sme" || actor.actor !== "sme") throw new SupervisorError("SME sign-in required.", 403);
  return database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${actor.space},true)`;
    const [company] = await tx`select id from ezra_profiles.companies where owner_account_id=${actor.space}`;
    if (!company) throw new SupervisorError("Company profile unavailable.", 403);
    return work(tx, String(company.id));
  }) as Promise<T>;
}
function validId(id: string) {
  if (!uuid.test(id)) throw new SupervisorError("Supervisor not found.", 404);
}
export function listSupervisors() {
  return owned(async (tx, companyId) => (await tx`select * from ezra_profiles.supervisors where company_id=${companyId} order by name,id`).map(map));
}
export function createSupervisor(payload: unknown) {
  return owned(async (tx, companyId) => {
    const value = validate(payload);
    const [row] = await tx`insert into ezra_profiles.supervisors(company_id,name,email,job_title,department,phone)
      values(${companyId},${value.name},${value.email},${value.jobTitle},${value.department},${value.phone}) returning *`;
    return map(row);
  });
}
export function getSupervisor(id: string) {
  return owned(async (tx, companyId) => {
    validId(id);
    const [row] = await tx`select * from ezra_profiles.supervisors where id=${id} and company_id=${companyId}`;
    if (!row) throw new SupervisorError("Supervisor not found.", 404);
    return map(row);
  });
}
export function updateSupervisor(id: string, payload: unknown) {
  return owned(async (tx, companyId) => {
    validId(id);
    const value = validate(payload);
    const [row] = await tx`update ezra_profiles.supervisors set name=${value.name},email=${value.email},job_title=${value.jobTitle},department=${value.department},phone=${value.phone},updated_at=now()
      where id=${id} and company_id=${companyId} returning *`;
    if (!row) throw new SupervisorError("Supervisor not found.", 404);
    return map(row);
  });
}
export function removeSupervisor(id: string) {
  return owned(async (tx, companyId) => {
    validId(id);
    const [row] = await tx`delete from ezra_profiles.supervisors where id=${id} and company_id=${companyId} returning id`;
    if (!row) throw new SupervisorError("Supervisor not found.", 404);
  });
}
export function supervisorFailure(cause: unknown) {
  if (cause instanceof SupervisorError) return cause;
  if (cause instanceof SyntaxError) return new SupervisorError("Check the submitted information.", 400);
  if (cause && typeof cause === "object" && "code" in cause) {
    if (cause.code === "23505") return new SupervisorError("A supervisor with this email already exists for this company.", 409);
    if (cause.code === "23503") return new SupervisorError("This supervisor is assigned to a project and cannot be removed.", 409);
    if (cause.code === "23514" || cause.code === "22001") return new SupervisorError("Check the submitted information.", 400);
  }
  return new SupervisorError("Supervisors are temporarily unavailable.", 503);
}
