import { redirect } from "next/navigation";
import { readLearning } from "./store";
import { session } from "@/lib/packages/session";

// Only known student journey routes can be resumed after signing in.
export function safeCourseReturn(value: unknown) {
  if (value === "/student/assessment") return value;
  return typeof value === "string" && /^\/student\/(?:checkout\/[a-z0-9-]+|courses(?:\/[a-z0-9-]+(?:\/(?:lessons\/[a-z0-9-]+|assessment))?)?)$/.test(value)
    ? value : "/student/learning-plan";
}

export async function requireCourseStudent(path: string) {
  const student = await session();
  if (student?.role !== "student") redirect("/student/sign-in?returnTo=" + encodeURIComponent(safeCourseReturn(path)));
  if (!(await readLearning(student.user)).assessmentComplete) redirect("/student/learning-plan");
  return student;
}
