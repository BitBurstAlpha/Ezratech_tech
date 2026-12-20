import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { database } from "@/lib/packages/store";
import { demoCatalogue } from "@/components/student/learning-plan/demo-catalogue";
import { curricula } from "@/components/student/learning-plan/curriculum";
import type { PracticeCourse, PracticeCourses } from "./types";

export type PracticeEvent = { type: "enrol" | "start" } | { type: "lesson"; lesson: string };

export async function practiceCourses(_generation: string, student: string): Promise<PracticeCourses> {
  const rows = await database()<{ course_id: string; record: PracticeCourse }[]>`
    select course_id,record from ezra_profiles.student_practice where student_id=${student}`;
  return Object.fromEntries(rows.map(row => [row.course_id, row.record]));
}

export async function studentPracticeSummary(student: string) {
  const records = Object.values(await practiceCourses("persistent", student));
  return { receipts: records.length, certificates: records.flatMap(record => record.certificate ? [record.certificate] : []) };
}

export async function recordPractice(_generation: string, student: string, name: string, courseId: string, event: PracticeEvent) {
  const course = demoCatalogue.find(item => item.key === courseId);
  if (!course) throw Error("Unknown course.");
  const lessons = curricula[course.key].flatMap(module => module.lessons);
  if (event.type === "lesson" && !lessons.some(item => item.id === event.lesson)) throw Error("Unknown lesson.");
  return database().begin(async tx => {
    // Existing receipts and lesson progress remain usable after an archive.
    // A new demo checkout must still be published and backed by working playback.
    if (event.type === "enrol") {
      const [availability] = await tx<{ ready: boolean }[]>`select ezra_demo.course_student_ready(${courseId}) as ready`;
      if (!availability?.ready) throw Error("Course is not available for new enrolments.");
    }
    // An enrolment inserts once. The unique key and row lock serialize duplicate checkouts and lesson writes.
    if (event.type === "enrol") {
      const now = new Date().toISOString();
      const initial: PracticeCourse = {
        receipt: { reference: "EZT-" + now.slice(0, 4) + "-" + String(randomInt(100_000_000)).padStart(8, "0"), completedAt: now, pricePence: course.pricePence },
        started: false, completed: [], certificate: null,
      };
      await tx`insert into ezra_profiles.student_practice(student_id,course_id,record)
        values(${student},${courseId},${tx.json(initial)}) on conflict do nothing`;
    }
    const [row] = await tx<{ record: PracticeCourse }[]>`
      select record from ezra_profiles.student_practice where student_id=${student} and course_id=${courseId} for update`;
    if (!row) throw Error("Complete demo checkout first.");
    const record = row.record;
    let issued = false;
    if (event.type === "start") record.started = true;
    if (event.type === "lesson") {
      record.started = true;
      if (!record.completed.includes(event.lesson)) record.completed.push(event.lesson);
      if (!record.certificate && lessons.every(item => record.completed.includes(item.id))) {
        const now = new Date().toISOString();
        record.certificate = {
          studentId: student, name, courseId, title: course.title, description: course.description,
          minutes: lessons.reduce((sum, item) => sum + item.minutes, 0),
          completedAt: now, issuedAt: now, reference: "EZT-CERT-" + now.slice(0, 4) + "-" + randomUUID().toUpperCase(),
        };
        issued = true;
      }
    }
    await tx`update ezra_profiles.student_practice set record=${tx.json(record)}
      where student_id=${student} and course_id=${courseId}`;
    return { record, issued };
  });
}
