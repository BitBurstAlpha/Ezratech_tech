import "server-only";
import { database } from "@/lib/packages/store";
import { managementAdministrator, session } from "@/lib/packages/session";
import type { TransactionSql } from "postgres";

export type Skill = { id: string; name: string; category: string; description: string; is_active: boolean };

export async function withSkillActor<T>(role: "admin" | "student", work: (sql: TransactionSql, user: string) => Promise<T>) {
  const actor = await session();
  if (!actor || actor.role !== role || (role === "admin" && !managementAdministrator(actor))) throw Error("Unauthorized");
  return database().begin(async sql => {
    await sql`select set_config('ezra.directory_actor',${role},true),set_config('ezra.directory_user',${actor.user},true)`;
    return work(sql, actor.user);
  });
}

export async function syncStudentSkills(sql: TransactionSql, user: string, names: string[]) {
  const unique = [...new Set(names.map(name => name.trim()).filter(Boolean))];
  const selected = await sql<{id: string}[]>`select id from ezra_demo.skills where name in ${sql(unique.length ? unique : [""])} and is_active`;
  await sql`update ezra_demo.student_skills set selected=false,updated_at=now() where user_id=${user} and selected`;
  for (const skill of selected) {
    await sql`insert into ezra_demo.student_skills(user_id,skill_id,source_role_id) values(${user},${skill.id},(select role_id from ezra_demo.student_career_roles where user_id=${user})) on conflict(user_id,skill_id) do update set selected=true,updated_at=now()`;
  }
}
