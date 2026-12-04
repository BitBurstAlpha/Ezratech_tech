"use server";
import { session } from "@/lib/packages/session";
import { readLearning } from "@/lib/learning/store";
import { readProfile } from "@/lib/student-profile/store";
import { revalidatePath } from "next/cache";
import { recordPractice, type PracticeEvent } from "./store";
import { practiceGeneration } from "./session";

export async function savePractice(expectedStudent: string, course: string, event: PracticeEvent) {
  const student = await session();
  if (student?.role !== "student" || student.user !== expectedStudent ||
      !(await readLearning(student.user)).assessmentComplete) throw Error("An assessed student session is required.");
  const profile = event.type === "lesson" && process.env.DATABASE_URL ? await readProfile(student.user) : null;
  const name = profile?.profile.sections.Overview[0]?.["Full name"]?.trim() || student.name;
  const result = recordPractice(await practiceGeneration(), student.user, name, course, event);
  revalidatePath("/student", "layout");
  return result;
}
