import "server-only";
import { database } from "@/lib/packages/store";
import { managementAdministrator, session } from "@/lib/packages/session";
import { createCategory, setCourseStatus, type CourseStatus } from "./course-authoring";
import { courseAuthoringDatabase } from "./course-authoring-connection";

export type AdminCourse = {id:string;title:string;description:string;category_id:string|null;category_name:string|null;level:string|null;minutes:number;module_count:number;lesson_count:number;publication_status:CourseStatus;student_ready:boolean;publication_issues:string[]};
export type AdminCategory = {id:string;name:string;description:string;archived:boolean;course_count:number};
const hiddenLegacyTestCourses = new Set([
  "exercise-1289f670-0aeb-4a82-bbe8-3c79c3e9e077",
  "exercise-68ed3714-d054-41b3-b74b-bb2c40d32186",
]);
async function admin() { const actor=await session(); if (!actor || actor.role!=="admin") throw Error("Administrator required."); return actor; }
export async function readAdminCatalogue() {
  await admin();
  return database().begin(async sql=>{
    await sql`select set_config('ezra.directory_actor','admin',true)`;
    const courses=await sql<AdminCourse[]>`select c.id,c.title,c.description,c.category_id,k.name as category_name,c.level,c.minutes,c.publication_status,ezra_demo.course_student_ready(c.id) as student_ready,ezra_demo.course_publication_issues(c.id) as publication_issues, count(distinct m.id)::int as module_count,count(distinct l.id)::int as lesson_count from ezra_demo.courses c left join ezra_demo.course_categories k on k.id=c.category_id left join ezra_demo.course_modules m on m.course_id=c.id left join ezra_demo.course_lessons l on l.course_id=c.id group by c.id,k.name order by c.title`;
    const categories=await sql<AdminCategory[]>`select k.id,k.name,k.description,k.archived,count(c.id)::int as course_count from ezra_demo.course_categories k left join ezra_demo.courses c on c.category_id=k.id group by k.id order by k.name`;
    return {courses:courses.filter(course=>!hiddenLegacyTestCourses.has(course.id)),categories};
  });
}
export async function changeCourseStatus(id:string,status:CourseStatus) { await setCourseStatus(id,status); }
export async function deleteCourse(id:string) {
  const actor=await admin(); if (!managementAdministrator(actor)) throw Error("Staff administrator required.");
  if (!/^[a-z][a-z0-9-]{0,79}$/.test(id)) throw Error("Invalid course.");
  await courseAuthoringDatabase().begin(async tx=>{
    const [course]=await tx<{id:string;package_id:string|null}[]>`select id,package_id from ezra_demo.courses where id=${id} for update`;
    if (!course) throw Error("Course not found.");
    if (["planning","communication","updates","preview-sql","preview-powerbi","preview-python"].includes(id)) throw Error("Demo courses cannot be deleted.");
    if ((await tx`select 1 from ezra_demo.course_assignments where course_id=${id} limit 1`).length ||
        (await tx`select 1 from ezra_demo.course_progress where activity_id=${id} limit 1`).length ||
        (await tx`select 1 from ezra_demo.optional_course_enrolments where course_id=${id} limit 1`).length ||
        (await tx`select 1 from ezra_profiles.student_practice where course_id=${id} limit 1`).length ||
        (await tx`select 1 from ezra_profiles.student_practice where record->'certificate'->>'courseId'=${id} limit 1`).length ||
        (await tx`select 1 from ezra_demo.course_lesson_progress where course_id=${id} limit 1`).length ||
        (await tx`select 1 from ezra_demo.course_assessment_attempts where course_id=${id} limit 1`).length ||
        (course.package_id!==null && ((await tx`select 1 from ezra_demo.orders where package_id=${course.package_id} limit 1`).length>0 ||
          (await tx`select 1 from ezra_demo.purchases where package_id=${course.package_id} limit 1`).length>0)))
      throw Error("This course cannot be deleted because it has existing student records. Archive the course instead.");
    await tx`update ezra_demo.courses set publication_status='draft' where id=${id}`;
    await tx`delete from ezra_demo.course_answer_options where course_id=${id}`;
    await tx`delete from ezra_demo.course_questions where course_id=${id}`;
    await tx`delete from ezra_demo.course_assessments where course_id=${id}`;
    await tx`delete from ezra_demo.course_lessons where course_id=${id}`;
    await tx`delete from ezra_demo.course_modules where course_id=${id}`;
    await tx`delete from ezra_demo.courses where id=${id}`;
  });
}
export async function saveCategory(input:{id:string;name:string;description:string}) {
  const actor=await admin(); if (!managementAdministrator(actor)) throw Error("Staff administrator required.");
  const id=input.id.trim(),name=input.name.trim(),description=input.description.trim();
  if (!name || name.length>120 || description.length>1000) throw Error("Enter a valid name and description.");
  if (!id) return createCategory({id:name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""),name,description});
  if (!/^[a-z][a-z0-9-]{0,79}$/.test(id)) throw Error("Invalid category.");
  const sql=courseAuthoringDatabase();
  await sql.begin(async tx=>{
    const [row]=await tx`update ezra_demo.course_categories set name=${name},description=${description} where id=${id} and archived=false returning id`;
    if (!row) throw Error("Active category not found.");
  });
}
export async function archiveCategory(id:string) {
  const actor=await admin(); if (!managementAdministrator(actor)) throw Error("Staff administrator required.");
  if (!/^[a-z][a-z0-9-]{0,79}$/.test(id)) throw Error("Invalid category.");
  await courseAuthoringDatabase().begin(async tx=>{
    const [category]=await tx`select id from ezra_demo.course_categories where id=${id} and archived=false for update`;
    if (!category) throw Error("Active category not found.");
    if ((await tx`select 1 from ezra_demo.courses where category_id=${id} limit 1`).length) throw Error("Reassign courses before archiving this category.");
    await tx`update ezra_demo.course_categories set archived=true where id=${id}`;
  });
}
