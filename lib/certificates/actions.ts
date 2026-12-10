"use server";
import { database } from "@/lib/packages/store";
import { session } from "@/lib/packages/session";
import { readLearning } from "@/lib/learning/store";
import { readProfile } from "@/lib/student-profile/store";
import { revalidatePath } from "next/cache";
import { recordPractice, type PracticeEvent } from "./store";
import { practiceGeneration } from "./session";

export async function savePractice(expectedStudent: string, course: string, event: PracticeEvent) {
  const student = await session();
  if (student?.role !== "student" || student.user !== expectedStudent ||
      !(await readLearning(student.user)).assessmentComplete)
    return { record: null, issued: false, error: "Sign in as the assessed student to continue." };
  const profile = event.type === "lesson" && process.env.DATABASE_URL ? await readProfile(student.user) : null;
  const name = profile?.profile.sections.Overview[0]?.["Full name"]?.trim() || student.name;
  // Reserve retention before creating a durable receipt. The foreign key
  // prevents concurrent account removal or a late enrolment after deletion.
  if (student.actor === "student" && event.type === "enrol") {
    const sql = database();
    const [schema] = await sql`select to_regclass('ezra_profiles.student_practice_holds') is not null as ready`;
    if (schema.ready) await sql`insert into ezra_profiles.student_practice_holds(student_id)
      values(${student.space}) on conflict do nothing`;
  }
  try {
    const result = await recordPractice(await practiceGeneration(), student.user, name, course, event);
    revalidatePath("/student", "layout");
    return { ...result, error: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Complete demo checkout first.")
      return { record: null, issued: false, error: "Complete demo checkout to save lesson progress." };
    console.error("Practice save failed", { event: event.type, cause: error instanceof Error ? error.name : "unknown" });
    throw Error("Your progress could not be saved. Please try again.");
  }
}
