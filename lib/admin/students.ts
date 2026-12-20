import "server-only";
import { database } from "@/lib/packages/store";
import { requireStudentAdministrator } from "./access";
import { fullDemoDeletionEnabled } from "./demo-deletion";
import type { Profile } from "@/lib/student-profile/model";

type Student = {
  id: string;
  email: string;
  name: string | null;
  registered_at: Date | null;
  onboarded: boolean;
  active: boolean;
  assessment_complete: boolean | null;
  readiness_complete: boolean | null;
};
const pageSize = 20;
export const validId = (value: string) =>
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

async function managementSchemaReady(sql: import("postgres").TransactionSql) {
  const [row] = await sql`select count(*) = 2 and
    to_regclass('ezra_profiles.student_deactivation_log') is not null as ready
    from pg_attribute where attrelid = 'ezra_profiles.student_accounts'::regclass
    and attname in ('registered_at','deactivated_at') and not attisdropped`;
  return row.ready === true;
}

export async function deletionSchemaReady(sql: import("postgres").TransactionSql) {
  const procedure = fullDemoDeletionEnabled()
    ? "ezra_profiles.delete_demo_student_account(uuid,text)"
    : "ezra_profiles.delete_student_account(uuid,text)";
  const [row] = await sql`select to_regprocedure(${procedure}) is not null as ready`;
  return row.ready === true;
}

function studentQuery(ready: boolean) {
  const sql = database();
  return sql`select a.id,a.email,${ready ? sql`a.registered_at` : sql`null::timestamptz`} as registered_at,a.onboarded,
    ${ready ? sql`a.deactivated_at is null` : sql`(to_jsonb(a)->>'deactivated_at') is null`} as active,
    p.profile #>> '{sections,Overview,0,Full name}' as name,l.assessment_complete,l.readiness_complete
    from ezra_profiles.student_accounts a
    left join ezra_profiles.student_profiles p on p.user_id=a.id::text || '/student'
    left join ezra_demo.learning_plans l on l.user_id=a.id::text || '/student'`;
}

export async function listStudents(
  search: string,
  status: string,
  requested: number,
) {
  await requireStudentAdministrator();
  return database().begin(
    "isolation level repeatable read read only",
    async (sql) => {
      const students = studentQuery(await managementSchemaReady(sql));
      const ready = await deletionSchemaReady(sql);
      const filter = sql`where (strpos(lower(coalesce(name,'')),lower(${search}::text))>0
      or strpos(email,lower(${search}::text))>0)
      ${
        status === "active"
          ? sql`and active`
          : status === "inactive"
            ? sql`and not active`
            : status === "incomplete"
              ? sql`and not onboarded`
              : sql``
      }`;
      const [summary] =
        await sql`select count(*)::int total,count(*) filter(where active)::int active,
      count(*) filter(where not onboarded)::int incomplete from (${students}) s`;
      const [count] =
        await sql`select count(*)::int n from (${students}) s ${filter}`;
      const pages = Math.max(1, Math.ceil(count.n / pageSize));
      const page = Math.min(
        pages,
        Math.max(1, Number.isSafeInteger(requested) ? requested : 1),
      );
      const rows = await sql<
        Student[]
      >`select * from (${students}) s ${filter}
      order by registered_at desc nulls last,id limit ${pageSize} offset ${(page - 1) * pageSize}`;
      return { ready, summary, rows, page, pages };
    },
  );
}

export async function studentDetails(id: string) {
  await requireStudentAdministrator();
  if (!validId(id)) return null;
  const user = id + "/student";
  return database().begin(
    "isolation level repeatable read read only",
    async (sql) => {
      const students = studentQuery(await managementSchemaReady(sql));
      const ready = await deletionSchemaReady(sql);
      const [student] = await sql<
        Student[]
      >`select * from (${students}) s where id=${id}`;
      if (!student) return null;
      const [profile] = await sql<
        { profile: Profile }[]
      >`select profile from ezra_profiles.student_profiles where user_id=${user}`;
      const courses = await sql<
        { id: string; title: string; status: string | null }[]
      >`select c.id,c.title,p.status from ezra_demo.course_assignments a
      join ezra_demo.courses c on c.id=a.course_id left join ezra_demo.course_progress p on
      p.user_id=a.user_id and p.activity_id=a.course_id where a.user_id=${user} order by c.title,c.id`;
      const [plan] =
        await sql`select interest_submitted, assessment->>'humanReviewStatus' as review,
      assessment #>> '{reassessment,status}' as reassessment from ezra_demo.learning_plans where user_id=${user}`;
      const [payments] = await sql`select
      (select count(*) from ezra_demo.orders where user_id=${user}) as orders,
      (select count(*) from ezra_demo.purchases where user_id=${user}) as purchases,
      (select count(*) from ezra_demo.entitlements where user_id=${user}) as entitlements`;
      return { ready, student, profile: profile?.profile, courses, plan, payments };
    },
  );
}
