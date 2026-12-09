"use server";
import {
  actors,
  session,
  managementAdministrator,
} from "@/lib/packages/session";
import { database } from "@/lib/packages/store";
import { randomUUID } from "node:crypto";
import type { TransactionSql } from "postgres";

type Audience = "admin" | "student" | "sme";
export type Department = {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
};
export type Role = {
  id: string;
  department_id: string;
  title: string;
  description: string;
  is_active: boolean;
};
export type RequestRow = {
  company_name: string;
  id: string;
  company_id: string;
  requested_department_id: string;
  proposed_role_title: string;
  reason: string;
  status: string;
  admin_notes: string | null;
};
async function authorized<T>(
  audience: Audience,
  work: (sql: TransactionSql, user: string) => Promise<T>,
) {
  const actor = await session();
  if (
    !actor ||
    actor.role !== audience ||
    (audience === "admin" && !managementAdministrator(actor))
  )
    throw Error("Sign in with an authorised account.");
  return database().begin(async (sql) => {
    await sql`select set_config('ezra.directory_actor',${audience},true),set_config('ezra.directory_user',${actor.user},true)`;
    return work(sql, actor.user);
  });
}
export async function readDirectory(audience: Audience) {
  return authorized(audience, async (sql, user) => ({
    departments: await sql<
      Department[]
    >`select id,name,description,is_active from ezra_demo.departments order by name`,
    roles: await sql<
      Role[]
    >`select id,department_id,title,description,is_active from ezra_demo.job_roles order by title`,
    requests:
      audience === "admin"
        ? (
            await sql<
              Omit<RequestRow, "company_name">[]
            >`select id,company_id,requested_department_id,proposed_role_title,reason,status,admin_notes from ezra_demo.job_role_requests order by (status='pending') desc,created_at desc`
          ).map((row) => {
            const actor = Object.entries(actors).find(
              ([key, value]) =>
                value.role === "sme" && row.company_id.endsWith("/" + key),
            );
            return { ...row, company_name: actor?.[1].name ?? row.company_id };
          })
        : [],
    selected:
      audience === "student"
        ? String(
            (
              await sql`select role_id from ezra_demo.student_career_roles where user_id=${user}`
            )[0]?.role_id ?? "",
          )
        : "",
  }));
}
function directorySlug(title: string) {
  const prefix = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return (prefix || "entry") + "-" + randomUUID();
}
export async function changeDirectory(action: string, form: FormData) {
  const value = (key: string) => String(form.get(key) ?? "").trim();
  const id = value("id"),
    department = value("department"),
    title = value("title"),
    description = value("description");
  const audience =
    action === "select" ? "student" : action === "request" ? "sme" : "admin";
  try {
    await authorized(audience, async (sql, user) => {
      if (
        description.length > 2000 ||
        (["department", "role", "request"].includes(action) &&
          (!title || title.length > 100))
      )
        throw Error("invalid");
      if (action === "select") {
        await sql`insert into ezra_demo.student_career_roles(user_id,role_id) values (${user},${id}) on conflict(user_id) do update set role_id=excluded.role_id`;
        await sql`update ezra_profiles.student_profiles set profile=jsonb_set(profile,'{sections,Career Goals,0,Target role}',to_jsonb((select title from ezra_demo.job_roles where id=${id}))),version=version+1 where user_id=${user}`;
      } else if (action === "request") {
        await sql`insert into ezra_demo.job_role_requests(company_id,requested_by,requested_department_id,proposed_role_title,reason) values(${user},${user},${department},${title},${description})`;
      } else if (action === "approve" || action === "reject") {
        const [row] =
          await sql`select * from ezra_demo.job_role_requests where id=${id} and status='pending' for update`;
        if (!row) throw Error("stale");
        if (action === "approve") {
          const [active] =
            await sql`select id from ezra_demo.departments where id=${row.requested_department_id} and is_active for share`;
          if (!active) throw Error("inactive");
          const proposed = String(row.proposed_role_title);
          await sql`insert into ezra_demo.job_roles(department_id,title,slug) values(${row.requested_department_id},${proposed},${directorySlug(proposed)}) on conflict(department_id,(lower(trim(title)))) do update set is_active=true,updated_at=now()`;
        }
        await sql`update ezra_demo.job_role_requests set status=${action === "approve" ? "approved" : "rejected"},admin_notes=${description},reviewed_by=${user},reviewed_at=now(),updated_at=now() where id=${id}`;
      } else {
        const active = form.has("active");
        if (action === "department") {
          if (id) {
            const updated =
              await sql`update ezra_demo.departments set name=${title},description=${description},is_active=${active},updated_at=now() where id=${id}`;
            if (!updated.count) throw Error("missing");
          } else
            await sql`insert into ezra_demo.departments(name,slug,description,is_active) values(${title},${directorySlug(title)},${description},${active})`;
        } else if (action === "role") {
          if (id) {
            const updated =
              await sql`update ezra_demo.job_roles set department_id=${department},title=${title},description=${description},is_active=${active},updated_at=now() where id=${id}`;
            if (!updated.count) throw Error("missing");
          } else
            await sql`insert into ezra_demo.job_roles(department_id,title,slug,description,is_active) values(${department},${title},${directorySlug(title)},${description},${active})`;
        } else throw Error("unknown");
      }
    });
    return {
      ok: true,
      message:
        action === "request"
          ? "Request submitted for review."
          : "Changes saved.",
    };
  } catch (error) {
    const code = (error as { code?: string }).code;
    return {
      ok: false,
      message:
        error instanceof Error && error.message === "missing"
          ? "This entry no longer exists. Reload the directory."
          : error instanceof Error && error.message === "invalid"
            ? "Enter a name of 1–100 characters and limit the description to 2,000 characters."
            : code === "23505"
              ? "A matching entry already exists."
              : error instanceof Error && error.message === "inactive"
                ? "Activate the department before approving."
                : error instanceof Error && error.message === "stale"
                  ? "This request has already been reviewed."
                  : "Unable to save. Check your access and the selected directory details.",
    };
  }
}
