import "server-only";
import { database } from "@/lib/packages/store";
import { session } from "@/lib/packages/session";
import { readLearning } from "./store";
import type { TransactionSql } from "postgres";

const slug=/^[a-z][a-z0-9-]{0,79}$/;
export type CourseOutline={id:string;title:string;description:string;position:number;lessons:{id:string;title:string;minutes:number;position:number}[]};
export type StudentCourse={id:string;title:string;description:string;category_id:string|null;category_name:string|null;level:string|null;thumbnail_url:string|null;minutes:number;assessment_required:boolean;passing_percent:number|null;package_id:string|null;student_delivery:string;assigned:boolean;enrolled:boolean;previously_enrolled:boolean;demo_receipt:boolean;entitled:boolean;module_count:number;lesson_count:number;completed_lessons:number;completed_lesson_ids:string[];assessment_passed:boolean;attempt_count:number;max_attempts:number|null;complete:boolean;outline:CourseOutline[]};
export type LessonContent={id:string;module_id:string;title:string;minutes:number;objective:string;teaching:string;example:string;practice_question:string;practice_answer:string;code:string|null;content_type:string;content_url:string|null};
export type AssessmentSheet={title:string;maxAttempts:number|null;questions:{id:string;prompt:string;options:{id:string;label:string}[]}[]};

async function student() {const actor=await session();if(actor?.role!=="student")throw Error("Student sign-in required.");return actor.user;}
async function studentTx<T>(user:string,work:(tx:TransactionSql)=>Promise<T>){return database().begin(async tx=>{await tx`select set_config('ezra.directory_actor','student',true),set_config('ezra.directory_user',${user},true)`;return work(tx);}) as Promise<T>;}
const valid=(value:string)=>{if(!slug.test(value))throw Error("Invalid course.");return value;};
export function filterStudentCourses<T extends Pick<StudentCourse,"title"|"description"|"category_id"|"level">>(courses:T[],filters:{q?:string;category?:string;level?:string}){const q=(filters.q??"").trim().toLowerCase();return courses.filter(c=>(!q||c.title.toLowerCase().includes(q)||c.description.toLowerCase().includes(q))&&(!filters.category||c.category_id===filters.category)&&(!filters.level||c.level===filters.level));}
export async function listStudentCourses(){const user=await student();return studentTx(user,async tx=>{
 const rows=await tx<Omit<StudentCourse,"module_count"|"lesson_count"|"completed_lessons"|"completed_lesson_ids"|"assessment_passed"|"attempt_count"|"max_attempts"|"complete"|"outline">[]>`
 select c.id,c.title,c.description,c.category_id,k.name as category_name,c.level,c.thumbnail_url,c.minutes,c.assessment_required,c.passing_percent,c.package_id,c.student_delivery,
 exists(select 1 from ezra_demo.course_assignments a where a.user_id=${user} and a.course_id=c.id) as assigned,
 exists(select 1 from ezra_demo.optional_course_enrolments e where e.user_id=${user} and e.course_id=c.id and e.active) as enrolled,
 exists(select 1 from ezra_demo.optional_course_enrolments e where e.user_id=${user} and e.course_id=c.id) as previously_enrolled,
 exists(select 1 from ezra_profiles.student_practice p where p.student_id=${user} and p.course_id=c.id) as demo_receipt,
 (c.package_id is null or exists(select 1 from ezra_demo.entitlements e where e.user_id=${user} and e.package_id=c.package_id and e.status='active')) as entitled
 from ezra_demo.courses c join ezra_demo.course_categories k on k.id=c.category_id and not k.archived
 where ezra_demo.course_student_ready(c.id) order by c.title`;
 return Promise.all(rows.map(async row=>{const [outlineRow]=await tx<{outline:CourseOutline[]|null}[]>`select ezra_demo.student_course_outline(${row.id}) as outline`;const outline=outlineRow?.outline??[];const lesson_count=outline.reduce((n,m)=>n+m.lessons.length,0);const [progress]=await tx<{completed:number;completed_ids:string[];passed:boolean;attempts:number;max_attempts:number|null}[]>`
 select (select count(*)::int from ezra_demo.course_lesson_progress p where p.user_id=${user} and p.course_id=${row.id}) as completed,
 (select coalesce(array_agg(p.lesson_id),array[]::text[]) from ezra_demo.course_lesson_progress p where p.user_id=${user} and p.course_id=${row.id}) as completed_ids,
 exists(select 1 from ezra_demo.course_assessment_attempts a where a.user_id=${user} and a.course_id=${row.id} and a.passed) as passed,
 (select count(*)::int from ezra_demo.course_assessment_attempts a where a.user_id=${user} and a.course_id=${row.id}) as attempts,
 (select max_attempts from ezra_demo.course_assessments where course_id=${row.id}) as max_attempts`;
 const completed_lessons=progress?.completed??0,assessment_passed=progress?.passed??false;
 return {...row,outline,module_count:outline.length,lesson_count,completed_lessons,completed_lesson_ids:progress?.completed_ids??[],assessment_passed,attempt_count:progress?.attempts??0,max_attempts:progress?.max_attempts??null,complete:row.student_delivery==="relational"&&lesson_count>0&&completed_lessons===lesson_count&&(!row.assessment_required||assessment_passed)};
 }));
 });}
export async function getStudentCourse(courseId:string){const id=valid(courseId);return (await listStudentCourses()).find(c=>c.id===id)??null;}
export async function enrolInCourse(courseId:string){const id=valid(courseId),user=await student();return studentTx(user,async tx=>{
 const [plan]=await tx<{assessment_complete:boolean}[]>`select assessment_complete from ezra_demo.learning_plans where user_id=${user} for update`;
 if(!plan?.assessment_complete)throw Error("Complete your skills assessment before enrolling.");
 const [course]=await tx<{id:string;student_delivery:string;package_id:string|null}[]>`select id,student_delivery,package_id from ezra_demo.courses where id=${id} and ezra_demo.course_student_ready(id) for share`;
 if(!course)throw Error("Course unavailable.");
 if((await tx`select 1 from ezra_demo.course_assignments where user_id=${user} and course_id=${id}`).length)throw Error("This course is already assigned to your Learning Plan.");
 if(course.student_delivery==="legacy_demo"&&!(await tx`select 1 from ezra_profiles.student_practice where student_id=${user} and course_id=${id}`).length)throw Error("Complete demo checkout before adding this course.");
 if(course.student_delivery!=="relational"&&course.student_delivery!=="legacy_demo")throw Error("Course unavailable.");
 if(course.package_id && !(await tx`select 1 from ezra_demo.entitlements where user_id=${user} and package_id=${course.package_id} and status='active'`).length)throw Error("This course requires an active package.");
 await tx`insert into ezra_demo.optional_course_enrolments(user_id,course_id) values(${user},${id})
 on conflict(user_id,course_id) do update set active=true,removed_at=null`;
 });}
export async function removeOptionalCourse(courseId:string){const id=valid(courseId),user=await student();return studentTx(user,async tx=>{
 await tx`select 1 from ezra_demo.learning_plans where user_id=${user} for update`;
 if((await tx`select 1 from ezra_demo.course_assignments where user_id=${user} and course_id=${id}`).length)throw Error("Assigned courses cannot be removed.");
 const [row]=await tx`update ezra_demo.optional_course_enrolments set active=false,removed_at=now()
 where user_id=${user} and course_id=${id} and active returning course_id`;
 if(!row&&!(await tx`select 1 from ezra_demo.optional_course_enrolments where user_id=${user} and course_id=${id}`).length)throw Error("Optional enrolment not found.");
 });}
export function activeAdditionalCourses<T extends Pick<StudentCourse,"assigned"|"enrolled">>(courses:T[]){return courses.filter(course=>!course.assigned&&course.enrolled);}
export async function readStudentCourseGroups(){const user=await student();const [learning,courses]=await Promise.all([readLearning(user),listStudentCourses()]);return {assignedCourses:learning.assignedCourses??[],additionalCourses:activeAdditionalCourses(courses)};}
async function assertAccess(tx:TransactionSql,user:string,id:string){
 const [course]=await tx<{id:string;package_id:string|null;assessment_required:boolean}[]>`select id,package_id,assessment_required from ezra_demo.courses where id=${id} and student_delivery='relational' and ezra_demo.course_student_ready(id)`;
 if(!course)throw Error("Course unavailable.");
 if(!(await tx`select 1 from ezra_demo.optional_course_enrolments where user_id=${user} and course_id=${id} and active`).length&&
    !(await tx`select 1 from ezra_demo.course_assignments where user_id=${user} and course_id=${id}`).length)throw Error("Enrol in this course first.");
 if(course.package_id && !(await tx`select 1 from ezra_demo.entitlements where user_id=${user} and package_id=${course.package_id} and status='active'`).length)throw Error("Active package required.");
 return course;
}
export async function getRelationalLesson(courseId:string,lessonId:string){const id=valid(courseId),lesson=valid(lessonId),user=await student();return studentTx(user,async tx=>{
 await assertAccess(tx,user,id);
 const [row]=await tx<LessonContent[]>`select id,module_id,title,minutes,objective,teaching,example,practice_question,practice_answer,code,content_type,content_url from ezra_demo.course_lessons where course_id=${id} and id=${lesson}`;
 if(!row)throw Error("Lesson unavailable.");return row;
 });}
export async function completeRelationalLesson(courseId:string,lessonId:string){const id=valid(courseId),lesson=valid(lessonId),user=await student();return studentTx(user,async tx=>{
 await assertAccess(tx,user,id);
 if(!(await tx`select 1 from ezra_demo.course_lessons where course_id=${id} and id=${lesson}`).length)throw Error("Lesson unavailable.");
 await tx`insert into ezra_demo.course_lesson_progress(user_id,course_id,lesson_id) values(${user},${id},${lesson}) on conflict do nothing`;
 });}
export async function getRelationalAssessment(courseId:string){const id=valid(courseId),user=await student();return studentTx(user,async tx=>{
 const course=await assertAccess(tx,user,id);if(!course.assessment_required)return null;
 const [row]=await tx<{sheet:AssessmentSheet|null}[]>`select ezra_demo.student_assessment_sheet(${id}) as sheet`;
 return row?.sheet??null;
 });}
export async function submitRelationalAssessment(courseId:string,answers:Record<string,string>){const id=valid(courseId),user=await student();return studentTx(user,async tx=>{
 await assertAccess(tx,user,id);
 const [result]=await tx<{score_percent:number;passed:boolean}[]>`select * from ezra_demo.submit_course_assessment(${id},${tx.json(answers)})`;
 if(!result)throw Error("Assessment could not be submitted.");return result;
 });}
