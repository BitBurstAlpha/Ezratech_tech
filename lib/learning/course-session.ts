import { redirect } from "next/navigation";
import { session } from "@/lib/packages/session";

// Only course journeys can be resumed after signing in.
export function safeCourseReturn(value: unknown) {
  return typeof value === "string" && /^\/student\/(?:checkout\/[a-z0-9-]+|courses\/[a-z0-9-]+(?:\/lessons\/[a-z0-9-]+)?)$/.test(value)
    ? value : "/student/learning-plan";
}

export async function requireCourseStudent(path: string) {
  const student = await session();
  if (student?.role !== "student") redirect("/student/sign-in?returnTo=" + encodeURIComponent(safeCourseReturn(path)));
  return student;
}
