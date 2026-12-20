import "server-only";
import type { TransactionSql } from "postgres";
import { courseAuthoringDatabase } from "./course-authoring-connection";
import { managementAdministrator, session } from "@/lib/packages/session";

export type CourseStatus = "draft" | "published" | "archived";
const slug = /^[a-z][a-z0-9-]{0,79}$/;
async function withAdmin<T>(work: (sql: TransactionSql) => Promise<T>): Promise<T> {
  if (!managementAdministrator(await session())) throw Error("Administrator required.");
  return courseAuthoringDatabase().begin(async sql => {
    return work(sql);
  }) as Promise<T>;
}
export async function createCourse(input: {id:string;title:string;description:string;scenario:string;question:string;minutes:number;categoryId:string;packageId?:string|null}) {
  if (!slug.test(input.id) || !slug.test(input.categoryId) || !input.title.trim() || !input.description.trim() || !input.scenario.trim() || !input.question.trim() || !Number.isInteger(input.minutes) || input.minutes<1 || input.minutes>1440) throw Error("Invalid course details.");
  return withAdmin(async sql => {
    const [row] = await sql`insert into ezra_demo.courses(id,title,description,scenario,question,minutes,package_id,category_id) values(${input.id},${input.title.trim()},${input.description.trim()},${input.scenario.trim()},${input.question.trim()},${input.minutes},${input.packageId??null},${input.categoryId}) returning id`;
    return row.id as string;
  });
}
export async function setCourseStatus(id:string, status:CourseStatus) {
  if (!slug.test(id) || !["draft","published","archived"].includes(status)) throw Error("Invalid course status.");
  return withAdmin(async sql => {
    const [row] = await sql`update ezra_demo.courses set publication_status=${status} where id=${id} returning id`;
    if (!row) throw Error("Unknown course.");
    return row.id as string;
  });
}
export async function addCourseModule(input:{courseId:string;id:string;title:string;position:number}) {
  if (![input.courseId,input.id].every(v=>slug.test(v)) || !input.title.trim() || !Number.isInteger(input.position) || input.position<0) throw Error("Invalid module.");
  return withAdmin(async sql => {
    await sql`insert into ezra_demo.course_modules(course_id,id,title,position) values(${input.courseId},${input.id},${input.title.trim()},${input.position})`;
  });
}
export async function addCourseLesson(input:{courseId:string;moduleId:string;id:string;title:string;position:number;minutes:number;teaching:string;objective?:string;example?:string;practiceQuestion?:string;practiceAnswer?:string}) {
  if (![input.courseId,input.moduleId,input.id].every(v=>slug.test(v)) || !input.title.trim() || !input.teaching.trim() || !Number.isInteger(input.position) || input.position<0 || !Number.isInteger(input.minutes) || input.minutes<1 || input.minutes>1440) throw Error("Invalid playable lesson.");
  return withAdmin(async sql => {
    await sql`insert into ezra_demo.course_lessons(course_id,module_id,id,title,position,minutes,teaching,objective,example,practice_question,practice_answer) values(${input.courseId},${input.moduleId},${input.id},${input.title.trim()},${input.position},${input.minutes},${input.teaching.trim()},${input.objective??""},${input.example??""},${input.practiceQuestion??""},${input.practiceAnswer??""})`;
  });
}
export async function configureCourseAssessment(input:{courseId:string;title:string;passingPercent:number;maxAttempts?:number|null}) {
  if (!slug.test(input.courseId) || !input.title.trim() || !Number.isInteger(input.passingPercent) || input.passingPercent<1 || input.passingPercent>100) throw Error("Invalid assessment configuration.");
  return withAdmin(async sql => {
    await sql`insert into ezra_demo.course_assessments(course_id,title,max_attempts) values(${input.courseId},${input.title.trim()},${input.maxAttempts??null}) on conflict(course_id) do update set title=excluded.title,max_attempts=excluded.max_attempts`;
    await sql`update ezra_demo.courses set assessment_required=true,passing_percent=${input.passingPercent} where id=${input.courseId}`;
  });
}
export async function addAssessmentQuestion(input:{courseId:string;id:string;prompt:string;position:number;options:{id:string;label:string;correct:boolean}[]}) {
  if (![input.courseId,input.id].every(v=>slug.test(v)) || !input.prompt.trim() || !Number.isInteger(input.position) || input.position<0 || input.options.length<2 || input.options.filter(o=>o.correct).length!==1 || input.options.some(o=>!slug.test(o.id)||!o.label.trim()) || new Set(input.options.map(o=>o.id)).size!==input.options.length) throw Error("Invalid assessment question.");
  return withAdmin(async sql => {
    await sql`insert into ezra_demo.course_questions(course_id,id,prompt,position) values(${input.courseId},${input.id},${input.prompt.trim()},${input.position})`;
    for (const [position,option] of input.options.entries()) await sql`insert into ezra_demo.course_answer_options(course_id,question_id,id,label,position,is_correct) values(${input.courseId},${input.id},${option.id},${option.label.trim()},${position},${option.correct})`;
  });
}
export async function createCategory(input:{id:string;name:string;description?:string}) {
  if (!slug.test(input.id)||!input.name.trim()) throw Error("Invalid category.");
  return withAdmin(async sql => {
    await sql`insert into ezra_demo.course_categories(id,name,description) values(${input.id},${input.name.trim()},${input.description??""})`;
  });
}
